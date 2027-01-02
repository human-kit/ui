<script lang="ts" module>
	// The attributes that the thumb renders itself: a prop of the same name does not replace them.
	const OWN_PROPS: ReadonlySet<string | symbol> = new Set([
		'data-slider-thumb',
		'data-index',
		'data-orientation',
		'data-disabled',
		'data-readonly',
		'data-invalid',
		'data-dragging',
		'data-focused',
		'data-focus-visible'
	]);
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { ElementPart } from '../../primitives/element-part.js';
	import { untrack, type Snippet } from 'svelte';
	import { fromStore } from 'svelte/store';
	import { SLIDER_MAXIMUM, SLIDER_MINIMUM, localize } from '../../internal/localized-strings.js';
	import { isRtl } from '../../internal/rtl.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { useSliderContext, type SliderChangeDetails } from '../root/context.js';
	import type { SliderThumbProps, SliderThumbRenderState } from '../types.js';

	/**
	 * Slider.Thumb — the handle of one value.
	 *
	 * The element the user sees is a `<div>` positioned along the track. Inside it, a native
	 * `<input type="range">` fills the thumb, invisible, and it is what has the focus and the ARIA
	 * state. The native input gives the role and the value to a screen reader, and it receives
	 * the swipe of a mobile screen reader as an `input` event. The keyboard is handled here and
	 * not by the input, so that the steps, the large steps and the text direction are the same in
	 * every browser.
	 */
	let {
		index: indexProp,
		name,
		'aria-label': ariaLabel,
		'aria-labelledby': ariaLabelledBy,
		children,
		class: className,
		element = $bindable(),
		style,
		onpointerdown,
		...restProps
	}: SliderThumbProps = $props();

	const ctx = useSliderContext('Slider.Thumb');
	// Read through `fromStore` rather than `$store`, which costs every instance an effect.
	const localeStore = getLocaleContext()?.locale;
	const locale = localeStore ? fromStore(localeStore) : undefined;

	// Not reactive: only the handlers read them. The input is the first child of the thumb,
	// found when it is needed rather than bound.
	let thumbRef: HTMLDivElement | null = null;
	const getInput = () => (thumbRef?.firstElementChild as HTMLInputElement | null) ?? null;

	const registration = ctx.registerThumb({
		index: untrack(() => indexProp),
		inputRef: getInput
	});
	const index = registration.index;
	const inputId = ctx.getThumbInputId(index);

	$effect(() => registration.unregister);

	const value = $derived(ctx.values[index] ?? ctx.min);
	// Computed when an attribute reads them, not kept per thumb.
	const percent = () => ctx.getPercent(value);
	const text = () => ctx.formatValue(value);
	const valueText = () => ctx.getValueText(value, index);
	const dragging = () => ctx.draggingIndex === index;
	const focused = () => ctx.focusedIndex === index;
	const focusVisible = () => focused() && ctx.isFocusVisible;
	const active = () => ctx.activeIndex === index;

	// Two thumbs with the same name are two sliders the screen reader cannot tell apart. A range
	// of two gets "Minimum" and "Maximum" when the consumer gives no name of its own.
	const defaultLabel = () => {
		if (ctx.values.length !== 2) return undefined;
		return localize(locale?.current, index === 0 ? SLIDER_MINIMUM : SLIDER_MAXIMUM);
	};
	const ownLabel = () => ariaLabel ?? (ariaLabelledBy ? undefined : defaultLabel());
	const ownLabelSource = () => ariaLabelledBy ?? (ownLabel() ? inputId : null);
	// The name of the group: the label, the ids the consumer gave, or the root element itself
	// when it carries an `aria-label`.
	const groupLabelSource = () =>
		ctx.ariaLabelledBy ?? ctx.labelId ?? (ctx.ariaLabel ? ctx.rootId : null);
	const inputAriaLabel = () =>
		ownLabel() ?? (groupLabelSource() === ctx.rootId ? ctx.ariaLabel : undefined);
	const inputLabelledBy = () => {
		if (!ownLabelSource()) {
			return groupLabelSource() && groupLabelSource() !== ctx.rootId
				? groupLabelSource()
				: undefined;
		}
		return groupLabelSource() ? `${ownLabelSource()} ${groupLabelSource()}` : ownLabelSource();
	};

	// The focus ring must appear when a pointer press is followed by a key press, and the
	// modality alone changes there: no focus event fires to re-read it. Followed from the focus
	// to the blur, without an effect per thumb.
	let stopFocusVisible: (() => void) | null = null;

	const positionStyle = () => {
		if (ctx.orientation === 'vertical') {
			return `position: absolute; bottom: ${percent()}%; left: 50%; translate: -50% 50%;`;
		}
		// The place follows the direction on its own, as the fill does. The `translate` that centers
		// the thumb is physical, thus its sign does not.
		return `position: absolute; inset-inline-start: ${percent()}%; top: 50%; translate: ${ctx.isRtl ? '' : '-'}50% -50%;`;
	};
	// The thumb the user touched last draws above the others: two thumbs at the same value
	// would hide the one that just moved.
	const resolvedStyle = () =>
		`${positionStyle()} touch-action: ${ctx.orientation === 'vertical' ? 'pan-x' : 'pan-y'};${active() ? ' z-index: 1;' : ''}${style ? ` ${style}` : ''}`;

	// The keyboard reports `onChange` on each key press, and `onChangeEnd` one time at the
	// release, thus a held key does not report an end on each repeat.
	let keyboardChanged = false;

	function commitKeyboard(event: Event) {
		if (!keyboardChanged) return;
		keyboardChanged = false;
		ctx.commitValue({ reason: 'keyboard', index, event });
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (event.defaultPrevented) return;
		if (event.ctrlKey || event.metaKey || event.altKey) return;

		const horizontal = ctx.orientation === 'horizontal';
		const rtl = horizontal && isRtl(thumbRef);
		let direction: -1 | 1 | null = null;
		let large = event.shiftKey;
		let absolute: number | null = null;

		switch (event.key) {
			case 'ArrowRight':
				direction = rtl ? -1 : 1;
				break;
			case 'ArrowLeft':
				direction = rtl ? 1 : -1;
				break;
			case 'ArrowUp':
				direction = 1;
				break;
			case 'ArrowDown':
				direction = -1;
				break;
			case 'PageUp':
				direction = 1;
				large = true;
				break;
			case 'PageDown':
				direction = -1;
				large = true;
				break;
			case 'Home':
				absolute = ctx.min;
				break;
			case 'End':
				absolute = ctx.max;
				break;
			default:
				return;
		}

		// The native input would step on its own, in its own amounts.
		event.preventDefault();
		trackInteractionModality(event, getInput());
		if (focused()) ctx.setFocusVisible(true);
		if (ctx.isReadOnly) return;

		if (absolute !== null) {
			if (ctx.setValueAt(index, absolute, { reason: 'keyboard', index, event })) {
				keyboardChanged = true;
			}
			return;
		}
		if (direction !== null && ctx.stepValueAt(index, direction, { large, event })) {
			keyboardChanged = true;
		}
	}

	function handleKeyUp(event: KeyboardEvent) {
		commitKeyboard(event);
	}

	// A change that did not come through the keyboard handler: a mobile screen reader swipe, or
	// a browser feature that writes the native input.
	function handleInput(event: Event) {
		const inputRef = event.currentTarget as HTMLInputElement;
		const nextValue = Number(inputRef.value);
		if (Number.isFinite(nextValue) && nextValue !== value && !ctx.isReadOnly) {
			const details: SliderChangeDetails = { reason: 'input', index, event };
			if (ctx.setValueAt(index, nextValue, details)) ctx.commitValue(details);
		}
		// Re-sync when the change was refused, or clamped by a neighbor.
		inputRef.value = String(ctx.values[index] ?? ctx.min);
	}

	// Bound to `focusin` and `focusout`: the input has no descendants, so they are its focus and
	// blur, and Svelte delegates them instead of adding two listeners per thumb.
	function handleFocus(event: FocusEvent) {
		const inputRef = event.currentTarget as HTMLInputElement;
		ctx.setThumbFocus(index, true);
		ctx.setFocusVisible(shouldShowFocusVisible(inputRef));
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(inputRef, (visible) => ctx.setFocusVisible(visible));
	}

	function handleBlur(event: FocusEvent) {
		// A key still held when the focus leaves has no release to wait for.
		commitKeyboard(event);
		stopFocusVisible?.();
		stopFocusVisible = null;
		ctx.setThumbFocus(index, false);
	}

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented) return;
		// The thumb keeps its value at the press; only a move changes it.
		ctx.startDrag(event, index);
	}

	const renderState = $derived<SliderThumbRenderState>({
		value,
		text: text(),
		index,
		dragging: dragging(),
		focused: focused()
	});

	// A native range rounds its value to `step` and keeps it under `max`, and a form sends what the
	// native input has. Getters, for the reason of `host.sync` below.
	const native = {
		/** `any` for a value between two steps: one of the consumer, or a `max` that is not a step. */
		get step() {
			const steps = (value - ctx.min) / ctx.step;
			return Math.abs(steps - Math.round(steps)) < 1e-6 ? ctx.step : 'any';
		},
		/** Writes the value again after a new `min` or `max`, which can have changed it. */
		get sync(): undefined {
			void ctx.min;
			void ctx.max;
			const input = getInput();
			if (input && Number(input.value) !== value) input.value = `${value}`;
			return undefined;
		}
	};

	// The client renders the thumb without a spread or a binding (see `ElementPart`); the server
	// renders a spread. `browser` is a constant of the build, read here so that a bundler drops
	// the server copy.
	// svelte-ignore state_referenced_locally
	const host = new ElementPart(
		restProps,
		OWN_PROPS,
		undefined,
		(node) => {
			thumbRef = node as HTMLDivElement | null;
			element = thumbRef;
		},
		// Two snippets rather than an `{#if children}`, a block per thumb: `hostContent` renders the
		// other one if `children` comes or goes.
		() => (children ? inputAndChildren : input)
	);
	// The template reads `sync` as a property (`sync ?? value`), not through a method call: Svelte
	// memoizes a call in an attribute with a derived of its own, one more per instance.
	const render = browser ? thumbClient : thumbServer;
</script>

{#snippet input()}
	<input
		type="range"
		id={inputId}
		name={name ?? ctx.name}
		form={ctx.form}
		min={ctx.min}
		max={ctx.max}
		step={native.step}
		value={`${value}`}
		disabled={ctx.isDisabled}
		aria-orientation={native.sync ?? ctx.orientation}
		aria-valuenow={value}
		aria-valuetext={valueText()}
		aria-label={inputAriaLabel()}
		aria-labelledby={inputLabelledBy()}
		aria-describedby={ctx.ariaDescribedBy}
		aria-readonly={ctx.isReadOnly || undefined}
		aria-invalid={ctx.isInvalid || undefined}
		data-slider-input="true"
		data-index={index}
		style="position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;opacity:0;cursor:inherit;pointer-events:none;"
		onkeydown={handleKeyDown}
		onkeyup={handleKeyUp}
		oninput={handleInput}
		onfocusin={handleFocus}
		onfocusout={handleBlur}
	/>
{/snippet}

{#snippet inputAndChildren()}
	{@render input()}
	{@render (children as Snippet<[SliderThumbRenderState]>)(renderState)}
{/snippet}

{#snippet thumbClient()}
	<!-- The native input inside is the control; the element only starts a drag. -->
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class={host.sync ?? className ?? ''}
		style={resolvedStyle()}
		data-slider-thumb="true"
		data-index={index}
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-dragging={ctx.draggingIndex === index || undefined}
		data-focused={ctx.focusedIndex === index || undefined}
		data-focus-visible={(ctx.focusedIndex === index && ctx.isFocusVisible) || undefined}
		onpointerdown={handlePointerDown}
	>
		{@render hostContent(host)}
	</div>
{/snippet}

{#snippet thumbServer()}
	<div
		{...restProps}
		class={className ?? ''}
		style={resolvedStyle()}
		data-slider-thumb="true"
		data-index={index}
		data-orientation={ctx.orientation}
		data-disabled={ctx.isDisabled || undefined}
		data-readonly={ctx.isReadOnly || undefined}
		data-invalid={ctx.isInvalid || undefined}
		data-dragging={dragging() || undefined}
		data-focused={focused() || undefined}
		data-focus-visible={focusVisible() || undefined}
		onpointerdown={handlePointerDown}
	>
		{@render (children ? inputAndChildren : input)()}
	</div>
{/snippet}

{@render render()}
