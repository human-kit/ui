<script lang="ts" module>
	// The attributes that the part renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'id',
		'role',
		'aria-labelledby',
		'aria-label',
		'data-slider-root',
		'data-orientation',
		'data-disabled',
		'data-readonly',
		'data-invalid',
		'data-dragging',
		'data-focus-within',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { IdRegistry } from '../../primitives/register-at-setup.svelte.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { onFormReset } from '../../primitives/form-reset.js';
	import { untrack } from 'svelte';
	import { fromStore } from 'svelte/store';
	import { browser, dev } from '../../internal/environment.js';
	import { getNumberFormat } from '../../internal/intl-cache.js';
	import { formatPlainInteger } from '../../internal/plain-integer-format.js';
	import { VersionedMap } from '../../primitives/versioned-collections.svelte.js';
	import { takeField } from '../../primitives/field-context.js';
	import { followRtl, isRtl } from '../../internal/rtl.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { focusWithModality } from '../../primitives/input-modality.js';
	import type { SliderRootProps, SliderValue } from '../types.js';
	import { setSliderContext, type SliderChangeDetails, type SliderContext } from './context.js';
	import {
		clampSliderValue,
		getDefaultLargeStep,
		getNearestThumbIndex,
		getSliderPercent,
		getSliderValueFromPointer,
		getThumbBounds,
		normalizeSliderStep,
		snapSliderValue
	} from './slider-utils.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';
	import { sameContent } from '../../primitives/same-content.js';

	const generatedId = $props.id();

	let {
		id: idProp,
		value: valueProp = $bindable(),
		defaultValue,
		controlledValue,
		onChange,
		onChangeEnd,
		min: minProp,
		max: maxProp,
		step,
		largeStep,
		minStepsBetweenThumbs: minStepsProp,
		orientation: orientationProp,
		disabled,
		readonly,
		invalid,
		name,
		form,
		formatOptions,
		getValueText,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		'aria-describedby': ariaDescribedBy,
		children,
		class: className,
		element = $bindable(),
		context = $bindable(),
		...restProps
	}: SliderRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next),
		sameContent
	);

	// No defaults in the destructuring: a default wraps the prop in closures of its own, per
	// instance. The defaults live where the value is read.
	const getMin = () => minProp ?? 0;
	const getMax = () => maxProp ?? 100;
	const getOrientation = () => orientationProp ?? 'horizontal';

	const localeContext = getLocaleContext();
	const localeStore = localeContext?.locale;

	const instanceId = untrack(() => idProp) ?? generatedId;
	const field = takeField();
	const rootId = field?.id ?? `slider-${instanceId}`;

	let rootRef: HTMLDivElement | null = $state(null);
	let trackRef: HTMLElement | null = $state(null);
	const labels = new IdRegistry();
	let draggingIndex: number | null = $state(null);
	let focusedIndex: number | null = $state(null);
	// The thumb the user touched last. It draws above the others, thus two thumbs at the same
	// value do not hide the one that just moved.
	let activeIndex: number | null = $state(null);
	let focusVisible = $state(false);
	// Read in an effect, thus when the root is in the page: its element comes before that, and a
	// `$derived` would read it then. Read again at each pointer press, for a direction that comes
	// from the CSS and not from `dir`.
	// eslint-disable-next-line svelte/prefer-writable-derived
	let rtl = $state(false);
	$effect(() => {
		rtl = followRtl(rootRef);
	});

	type ThumbRegistration = { inputRef: () => HTMLInputElement | null };
	const thumbs = new VersionedMap<number, ThumbRegistration>();

	const resolvedStep = $derived(normalizeSliderStep(step ?? 1));
	const resolvedLargeStep = $derived(
		largeStep !== undefined && Number.isFinite(largeStep) && largeStep > 0
			? largeStep
			: getDefaultLargeStep(getMin(), getMax(), resolvedStep)
	);
	// Read through `fromStore` rather than `$localeStore`: the `$` syntax costs every instance
	// an effect, also without a `LocaleProvider`, where there is no store at all.
	const localeFromContext = localeStore ? fromStore(localeStore) : undefined;
	const readLocale = () => localeFromContext?.current;

	// --- Value ------------------------------------------------------------------------------

	function toValues(val: SliderValue | undefined): number[] | undefined {
		if (val === undefined) return undefined;
		return Array.isArray(val) ? val.slice() : [val];
	}

	// The shape of the value is the consumer's: one thumb reports a number, and a range reports
	// an array, also when the array has one element.
	const initialProp = untrack(() => keptValue.value);
	const initialDefault = untrack(() => defaultValue);
	const initialSource: SliderValue = initialProp ?? initialDefault ?? untrack(getMin);
	const initialValues = toValues(initialSource) as number[];

	// Checked against what the consumer gave, at setup: the `value` that the slider writes back
	// for a `bind:value` is not the consumer's.
	if (dev && initialProp !== undefined && initialDefault !== undefined) {
		console.warn(
			'[Slider]: Both "value" and "defaultValue" are provided. ' +
				'Use "value" for controlled mode or "defaultValue" for uncontrolled mode, not both.'
		);
	}

	let valuesInternal = $state<number[]>(initialValues);

	// Controlled-ness is opt-in, not inferred: `bind:value` and `value={...}` are the same thing
	// at runtime. The prop wins whenever it is supplied, and the internal state carries only the
	// fully uncontrolled case.
	const currentValues = $derived(
		controlledValue || keptValue.value !== undefined
			? (toValues(keptValue.value) ?? valuesInternal)
			: valuesInternal
	);
	const isRange = $derived(
		Array.isArray(
			controlledValue || keptValue.value !== undefined
				? keptValue.value
				: (defaultValue ?? initialSource)
		)
	);

	function toExternal(values: number[]): SliderValue {
		return isRange ? values.slice() : values[0];
	}

	// A `bind:value` that starts undefined gets the value at setup, thus the parent reads the
	// default without a first change.
	if (!untrack(() => controlledValue) && initialProp === undefined) {
		keptValue.value = toExternal(initialValues.slice());
	}

	function publish(nextValues: number[], details: SliderChangeDetails) {
		if (!controlledValue) {
			valuesInternal = nextValues;
			keptValue.value = toExternal(nextValues);
		}
		onChange?.(toExternal(nextValues), details);
	}

	/** Returns whether the value changed. */
	function setValueAt(index: number, rawValue: number, details: SliderChangeDetails): boolean {
		if (disabled || field?.disabled || readonly) return false;
		if (index < 0 || index >= currentValues.length) return false;

		const bounds = getThumbBounds(currentValues, index, {
			min: getMin(),
			max: getMax(),
			step: resolvedStep,
			minStepsBetweenThumbs: minStepsProp ?? 0
		});
		const snapped = snapSliderValue(rawValue, getMin(), getMax(), resolvedStep);
		const nextValue = clampSliderValue(snapped, bounds.min, bounds.max);
		if (nextValue === currentValues[index]) return false;

		const nextValues = currentValues.slice();
		nextValues[index] = nextValue;
		publish(nextValues, details);
		return true;
	}

	function commitValue(details: SliderChangeDetails) {
		onChangeEnd?.(toExternal(currentValues), details);
	}

	function stepValueAt(
		index: number,
		direction: -1 | 1,
		options: { large?: boolean; event?: Event }
	): boolean {
		const current = currentValues[index];
		if (current === undefined) return false;
		const delta = options.large ? resolvedLargeStep : resolvedStep;
		return setValueAt(index, current + direction * delta, {
			reason: 'keyboard',
			index,
			event: options.event
		});
	}

	// --- Pointer drag -----------------------------------------------------------------------

	let dragPointerId: number | null = null;
	let dragTarget: HTMLElement | null = null;
	let dragChanged = false;
	// The track rect is read one time at the press, and again only when the page scrolls: a
	// layout read on each move is what a drag does most.
	let dragRect: DOMRect | null = null;
	// A press on two or more thumbs at the same value does not say which one the user wants.
	// The first move says it: up takes the highest of them, down takes the lowest.
	let dragStack: number[] | null = null;
	// How far the thumb sits from the pointer, in value units, at the press. A finger takes the
	// thumb at its edge as often as at its center. Without this the thumb jumps to center itself
	// under the finger at the first move.
	let dragOffset = 0;
	// The values before the press. A touch that the browser takes for a scroll ends in
	// `pointercancel`, and the slider goes back to them.
	let dragSnapshot: number[] | null = null;
	// A finger that presses the track does not say yet if it wants the slider or the page. The
	// track waits for the first move: along the slider it is a drag, across the slider it is a
	// scroll and nothing changes, and a release without a move is a tap.
	let dragPending: {
		x: number;
		y: number;
		rawValue: number;
		event: PointerEvent;
		/** A press on a thumb: it waits too, but it has no value of its own to set at the tap. */
		thumb: boolean;
	} | null = null;
	const INTENT_PX = 4;

	function valueFromPointer(event: PointerEvent): number | null {
		if (!trackRef) return null;
		dragRect ??= trackRef.getBoundingClientRect();
		return getSliderValueFromPointer(event, dragRect, {
			min: getMin(),
			max: getMax(),
			orientation: getOrientation(),
			rtl
		});
	}

	function getStackAt(index: number): number[] {
		const value = currentValues[index];
		const stack: number[] = [];
		currentValues.forEach((other, otherIndex) => {
			if (other === value) stack.push(otherIndex);
		});
		return stack;
	}

	function startDrag(event: PointerEvent, index?: number) {
		if (sliderContext.isDisabled || readonly || event.button !== 0 || !trackRef) return;
		if (dragPointerId !== null) return;
		// The browser disables the native inputs in this fieldset, and the track is not one of them.
		if (trackRef.closest('fieldset:disabled')) return;

		// The press must not move the focus to the track or select text on the page; the thumb
		// takes the focus below, with the pointer modality.
		event.preventDefault();
		rtl = isRtl(rootRef);
		dragRect = trackRef.getBoundingClientRect();

		let targetIndex = index;
		let changed = false;
		dragOffset = 0;
		dragSnapshot = currentValues.slice();
		dragPending = null;
		if (targetIndex === undefined) {
			const rawValue = valueFromPointer(event);
			if (rawValue === null) return;
			if (event.pointerType === 'touch') {
				dragPending = { x: event.clientX, y: event.clientY, rawValue, event, thumb: false };
			} else {
				targetIndex = getNearestThumbIndex(currentValues, rawValue);
				changed = setValueAt(targetIndex, rawValue, {
					reason: 'pointer',
					index: targetIndex,
					event
				});
			}
		} else {
			const stack = getStackAt(targetIndex);
			dragStack = stack.length > 1 ? stack : null;
			const pressed = valueFromPointer(event);
			if (pressed !== null) dragOffset = (currentValues[targetIndex] ?? pressed) - pressed;
			// A finger on a thumb waits for its intent too: a pan across the slider scrolls the
			// page, and the first pixels of it must not move the value before the browser takes
			// the touch.
			if (event.pointerType === 'touch') {
				dragPending = { x: event.clientX, y: event.clientY, rawValue: 0, event, thumb: true };
			}
		}

		const target = event.currentTarget instanceof HTMLElement ? event.currentTarget : trackRef;
		dragPointerId = event.pointerId;
		dragTarget = target;
		dragChanged = changed;
		draggingIndex = targetIndex ?? null;
		activeIndex = targetIndex ?? null;

		try {
			target.setPointerCapture(event.pointerId);
		} catch {
			// Synthetic test events and older browsers can fail pointer capture.
		}
		target.addEventListener('pointermove', handleDragMove);
		target.addEventListener('pointerup', handleDragEnd);
		target.addEventListener('pointercancel', handleDragCancel);
		target.addEventListener('lostpointercapture', handleDragEnd);
		window.addEventListener('scroll', handleDragScroll, true);

		if (targetIndex !== undefined) focusThumb(targetIndex, 'pointer');
	}

	/** Takes the thumb for a press on the track that waited for the intent of the finger. */
	function beginPending(event: PointerEvent) {
		const pending = dragPending;
		if (!pending) return;
		dragPending = null;
		const index = getNearestThumbIndex(currentValues, pending.rawValue);
		dragChanged = setValueAt(index, pending.rawValue, { reason: 'pointer', index, event });
		draggingIndex = index;
		activeIndex = index;
		focusThumb(index, 'pointer');
	}

	function handleDragScroll() {
		dragRect = null;
	}

	function handleDragMove(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		if (dragPending) {
			const along = getOrientation() === 'vertical' ? 'y' : 'x';
			const dx = event.clientX - dragPending.x;
			const dy = event.clientY - dragPending.y;
			const main = Math.abs(along === 'x' ? dx : dy);
			const cross = Math.abs(along === 'x' ? dy : dx);
			if (main < INTENT_PX && cross < INTENT_PX) return;
			// Across the slider: the page scrolls, and the slider keeps its value.
			if (cross > main) {
				stopDrag();
				return;
			}
			if (dragPending.thumb) dragPending = null;
			else beginPending(event);
		}
		if (draggingIndex === null) return;
		const pointerValue = valueFromPointer(event);
		if (pointerValue === null) return;
		const rawValue = pointerValue + dragOffset;

		if (dragStack) {
			const stackValue = currentValues[draggingIndex];
			if (rawValue === stackValue) return;
			const resolved = rawValue > stackValue ? Math.max(...dragStack) : Math.min(...dragStack);
			dragStack = null;
			if (resolved !== draggingIndex) {
				draggingIndex = resolved;
				activeIndex = resolved;
				focusThumb(resolved, 'pointer');
			}
		}

		if (setValueAt(draggingIndex, rawValue, { reason: 'pointer', index: draggingIndex, event })) {
			dragChanged = true;
		}
	}

	function handleDragEnd(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		// A tap: the finger lifted without a move.
		if (dragPending && event.type === 'pointerup' && !dragPending.thumb) beginPending(event);
		const index = draggingIndex;
		const changed = dragChanged;
		stopDrag();
		if (changed && index !== null) {
			commitValue({ reason: 'pointer', index, event });
		}
	}

	/** The touch was taken from the slider, for a scroll: the value goes back to the press. */
	function handleDragCancel(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		const snapshot = dragSnapshot;
		const index = draggingIndex;
		const changed = dragChanged;
		stopDrag();
		if (changed && snapshot) {
			publish(snapshot, { reason: 'pointer', index: index ?? 0, event });
		}
	}

	function stopDrag() {
		const target = dragTarget;
		if (target) {
			target.removeEventListener('pointermove', handleDragMove);
			target.removeEventListener('pointerup', handleDragEnd);
			target.removeEventListener('pointercancel', handleDragCancel);
			target.removeEventListener('lostpointercapture', handleDragEnd);
			window.removeEventListener('scroll', handleDragScroll, true);
			if (dragPointerId !== null && target.hasPointerCapture?.(dragPointerId)) {
				try {
					target.releasePointerCapture(dragPointerId);
				} catch {
					// The capture is gone already.
				}
			}
		}
		dragPointerId = null;
		dragTarget = null;
		dragChanged = false;
		dragRect = null;
		dragStack = null;
		dragOffset = 0;
		dragSnapshot = null;
		dragPending = null;
		draggingIndex = null;
	}

	function reset() {
		if (initialValues.every((initial, index) => initial === currentValues[index])) return;
		publish(initialValues.slice(), { reason: 'form-reset', index: 0 });
	}

	// One effect per slider: a disabled or read-only slider ends its drag, and a disabled one
	// drops its focus; an unmount ends the drag.
	$effect(() => {
		if (sliderContext.isDisabled || readonly) {
			untrack(stopDrag);
			if (sliderContext.isDisabled) {
				focusedIndex = null;
				focusVisible = false;
			}
		}
		return stopDrag;
	});

	// --- Thumbs and focus -------------------------------------------------------------------

	function focusThumb(index: number, modality: 'keyboard' | 'pointer') {
		const input = thumbs.get(index)?.inputRef();
		if (!input || document.activeElement === input) return;
		focusWithModality(input, modality);
	}

	function getThumbInputId(index: number): string {
		return `${rootId}-thumb-${index}`;
	}

	function listThumbInputIds() {
		return Array.from(thumbs.keys())
			.sort((a, b) => a - b)
			.map(getThumbInputId);
	}

	const thumbInputIds = $derived(listThumbInputIds());

	const formatter = $derived.by(() => {
		try {
			return getNumberFormat(readLocale(), formatOptions);
		} catch {
			// A locale the runtime does not know, or format options it refuses.
			return getNumberFormat(undefined, formatOptions);
		}
	});

	function formatValue(val: number): string {
		// A whole number that needs no formatter does not build one (see `formatPlainInteger`).
		const plain = formatOptions ? undefined : formatPlainInteger(val, readLocale());
		return plain ?? formatter.format(val);
	}

	// `formatRange` puts the dash of the locale between the two numbers, and it writes a shared
	// unit or currency one time. A runtime without it gets the two texts with an en dash.
	function formatRange(start: number, end: number): string {
		if (typeof formatter.formatRange === 'function') {
			try {
				return formatter.formatRange(start, end);
			} catch {
				// A range the runtime refuses, for example a start after the end.
			}
		}
		return `${formatValue(start)}–${formatValue(end)}`;
	}

	const sliderContext: SliderContext = {
		instanceId,
		rootId,
		get labelId() {
			return labels.last ?? null;
		},
		get values() {
			return currentValues;
		},
		get isRange() {
			return isRange;
		},
		get min() {
			return getMin();
		},
		get max() {
			return getMax();
		},
		get step() {
			return resolvedStep;
		},
		get largeStep() {
			return resolvedLargeStep;
		},
		get minStepsBetweenThumbs() {
			return minStepsProp ?? 0;
		},
		get orientation() {
			return getOrientation();
		},
		get isDisabled() {
			return disabled || !!field?.disabled;
		},
		get isReadOnly() {
			return readonly ?? false;
		},
		get isInvalid() {
			return invalid || !!field?.invalid;
		},
		get name() {
			return name ?? field?.name;
		},
		get form() {
			return form;
		},
		get ariaLabel() {
			return ariaLabel;
		},
		get ariaLabelledBy() {
			return ariaLabelledBy ?? (ariaLabel ? undefined : field?.labelledBy);
		},
		get ariaDescribedBy() {
			return field ? field.describe(ariaDescribedBy) : ariaDescribedBy;
		},
		get draggingIndex() {
			return draggingIndex;
		},
		get focusedIndex() {
			return focusedIndex;
		},
		get activeIndex() {
			return activeIndex;
		},
		get isFocusVisible() {
			return focusVisible;
		},
		get isRtl() {
			return rtl;
		},
		get trackRef() {
			return trackRef;
		},
		setTrackRef(el) {
			trackRef = el;
		},
		registerLabel: labels.register,
		registerThumb(options) {
			let index = options.index;
			if (index === undefined) {
				index = 0;
				while (thumbs.has(index)) index += 1;
			}
			thumbs.set(index, { inputRef: options.inputRef });
			const registeredIndex = index;
			return {
				index: registeredIndex,
				unregister: () => {
					if (thumbs.get(registeredIndex)?.inputRef === options.inputRef) {
						thumbs.delete(registeredIndex);
					}
				}
			};
		},
		getThumbInputId,
		get thumbInputIds() {
			// A server of Svelte before 5.52 computes the `$derived` before the thumbs register.
			return browser ? thumbInputIds : listThumbInputIds();
		},
		getPercent(val) {
			return getSliderPercent(val, getMin(), getMax()) * 100;
		},
		formatValue,
		formatRange,
		getValueText(val, index) {
			return getValueText ? getValueText(val, index) : formatValue(val);
		},
		setValueAt,
		stepValueAt,
		commitValue,
		startDrag,
		focusThumb,
		setThumbFocus(index, focused) {
			if (focused) {
				focusedIndex = index;
				activeIndex = index;
			} else if (focusedIndex === index) {
				focusedIndex = null;
				focusVisible = false;
			}
		},
		setFocusVisible(visible) {
			focusVisible = visible;
		}
	};

	setSliderContext(sliderContext);
	field?.track(() => toExternal(currentValues));
	context = sliderContext;

	// The group takes its name from the label, or from the ids the consumer gave, or from the
	// `aria-label`. A thumb with a name of its own points at the group too, thus the screen
	// reader reads "Minimum, Price".
	//
	// The client renders the element without a spread, a binding or a block for the children
	// (see `ElementPart`); the server renders a spread. `browser` is a constant of the build,
	// read here so that a bundler drops the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => {
			rootRef = node as HTMLDivElement | null;
			element = rootRef;
			if (node) onFormReset(node, reset);
		},
		() => children
	);
	// The template reads `sync` as a property (`sync ?? value`), not through a method call: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = browser ? partClient : partServer;
</script>

{#snippet partClient()}
	<div
		id={host.sync ?? rootId}
		role="group"
		aria-labelledby={sliderContext.ariaLabelledBy ?? labels.last}
		aria-label={(sliderContext.ariaLabelledBy ?? labels.last) ? undefined : ariaLabel}
		class={className ?? ''}
		data-slider-root="true"
		data-orientation={orientationProp ?? 'horizontal'}
		data-disabled={sliderContext.isDisabled || undefined}
		data-readonly={readonly || undefined}
		data-invalid={sliderContext.isInvalid || undefined}
		data-dragging={draggingIndex !== null || undefined}
		data-focus-within={focusedIndex !== null || undefined}
		data-focus-visible={(focusedIndex !== null && focusVisible) || undefined}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet partServer()}
	<!-- The label comes after the root: the root gives the id that the label takes. -->
	<div
		{...restProps}
		id={rootId}
		role="group"
		aria-labelledby={sliderContext.ariaLabelledBy ?? (ariaLabel ? undefined : `${rootId}-label`)}
		aria-label={sliderContext.ariaLabelledBy ? undefined : ariaLabel}
		class={className ?? ''}
		data-slider-root="true"
		data-orientation={orientationProp ?? 'horizontal'}
		data-disabled={sliderContext.isDisabled || undefined}
		data-readonly={readonly || undefined}
		data-invalid={sliderContext.isInvalid || undefined}
		data-dragging={draggingIndex !== null || undefined}
		data-focus-within={focusedIndex !== null || undefined}
		data-focus-visible={(focusedIndex !== null && focusVisible) || undefined}
	>
		{@render children?.()}
	</div>
{/snippet}

{@render render()}
