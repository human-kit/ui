<script lang="ts" module>
	import { ElementPart } from '../../primitives/element-part.js';
	import { syncedContent } from '../../primitives/synced-content.svelte.js';
	import { serverDiv } from '../../primitives/server-element.svelte';
	import { handleItemEnter } from '../item/rating-item.svelte';

	type Attributes = Record<string, unknown>;

	// The props that the root handles itself, beyond the ones it names (see `restProps`): `onfocus`
	// and `onblur`, which the handlers of the root replaced. The first root adds the names of its
	// attributes, which it renders over a prop of the same name, as its spread did.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a constant once the first root filled it.
	const OWN_PROPS = new Set<string | symbol>(['onfocus', 'onblur']);
	let ownAttributes = false;

	/**
	 * The root element, with no spread, no binding and no block on the client (see
	 * `ElementPart`). Its attributes come from the component, which holds the state.
	 */
	class RootPart extends ElementPart {
		readonly #attributes: () => Attributes;
		readonly #inlineStyle: () => string;
		#style: string | undefined;

		constructor(
			props: Record<string | symbol, unknown>,
			attributes: () => Attributes,
			style: () => string,
			bind: (element: HTMLElement | null) => void,
			content: () => unknown
		) {
			super(props, OWN_PROPS, undefined, bind, content);
			this.#attributes = attributes;
			this.#inlineStyle = style;
			if (!ownAttributes) {
				ownAttributes = true;
				for (const name in attributes()) OWN_PROPS.add(name);
			}
		}

		override get attributes() {
			return this.#attributes();
		}

		/**
		 * Sets the style through `cssText`, as Svelte does: the browser writes the attribute back
		 * in its own form.
		 */
		override get sync(): undefined {
			void super.sync;
			const element = this.element;
			const style = this.#inlineStyle();
			if (element && style !== this.#style) {
				this.#style = style;
				element.style.cssText = style;
			}
			return undefined;
		}
	}
</script>

<script lang="ts">
	import { takeField } from '../../primitives/field-context.js';
	import { IdRegistry } from '../../primitives/register-at-setup.svelte.js';
	import { untrack } from 'svelte';
	import { onFormReset } from '../../primitives/form-reset.js';
	import RequiredSelect from '../../primitives/required-select.svelte';
	import { browser, dev } from '../../internal/environment.js';
	import {
		RATING_EMPTY,
		RATING_LABEL,
		RATING_VALUE_TEXT,
		localize
	} from '../../internal/localized-strings.js';
	import { isRtl } from '../../internal/rtl.js';
	import { getLocaleContext } from '../../locale-provider/context.js';
	import { storeReader } from '../../internal/store-reader.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		focusWithModality,
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import type { RatingRootProps } from '../types.js';
	import { setRatingContext, type RatingChangeDetails, type RatingContext } from './context.js';
	import {
		getRatingItemFill,
		getRatingItemProximities,
		getRatingValueFromItems,
		getRatingValueFromPointer,
		normalizeRatingCount,
		normalizeRatingPrecision,
		snapRatingValue
	} from './rating-utils.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Rating.Root — the scale, the value and the keyboard.
	 *
	 * With a precision of 1 the root is a radio group, and each item is a radio: each value is
	 * one item, and that is what a screen reader reads best. With a smaller precision the root is
	 * a slider, because a radio group cannot say 3.5. The root is the one tab stop then, and the
	 * items are decoration.
	 */
	const generatedId = $props.id();

	let {
		id: idProp,
		value: valueProp = $bindable(),
		defaultValue,
		controlledValue = false,
		onChange,
		onChangeEnd,
		count = 5,
		precision = 1,
		allowClear = true,
		disabled: disabledProp = false,
		readonly = false,
		required: requiredProp = false,
		invalid: invalidProp = false,
		name: nameProp,
		form,
		getItemLabel,
		getValueText,
		'aria-label': ariaLabel,
		'aria-labelledby': labelledByProp,
		'aria-describedby': describedByProp,
		children,
		class: className = '',
		element = $bindable(),
		context = $bindable(),
		onkeydown,
		onkeyup,
		onpointerleave,
		style,
		...restProps
	}: RatingRootProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	// Read through a subscriber, not `$store`: no effect per rating without a provider.
	const readLocale = storeReader(getLocaleContext()?.locale);

	const instanceId = untrack(() => idProp) ?? generatedId;
	const field = takeField();
	const rootId = field?.id ?? `rating-${instanceId}`;
	const disabled = $derived(disabledProp || !!field?.disabled);
	const required = $derived(requiredProp || !!field?.required);
	const invalid = $derived(invalidProp || !!field?.invalid);
	const name = $derived(nameProp ?? field?.name);
	const ariaLabelledBy = $derived(labelledByProp ?? (ariaLabel ? undefined : field?.labelledBy));
	const ariaDescribedBy = $derived(field ? field.describe(describedByProp) : describedByProp);

	let rootRef: HTMLDivElement | null = $state(null);
	// The label parts register their ids here (see `registerAtSetup`).
	const labels = new IdRegistry();
	let hoverValue: number | null = $state(null);
	let focusedIndex: number | null = $state(null);
	let focusVisible = $state(false);
	// Read at the press, for the drag.
	let rtl = false;

	type ItemRegistration = { elementRef: () => HTMLElement | null };
	// Read by the handlers only, thus a plain map: nothing renders from it.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	const items = new Map<number, ItemRegistration>();

	const resolvedCount = $derived(normalizeRatingCount(count));
	const resolvedPrecision = $derived(normalizeRatingPrecision(precision));
	const isRadioGroup = $derived(resolvedPrecision === 1);
	const resolvedLocale = $derived(readLocale());

	// Read one time: the component writes the value back, thus a check that follows the value
	// would report the echo of its own write.
	if (dev && untrack(() => keptValue.value !== undefined && defaultValue !== undefined)) {
		console.warn(
			'[Rating]: Both "value" and "defaultValue" are provided. ' +
				'Use "value" for controlled mode or "defaultValue" for uncontrolled mode, not both.'
		);
	}

	// --- Value --------------------------------------------------------------------------------

	const initialValue = untrack(() => keptValue.value) ?? untrack(() => defaultValue) ?? 0;
	let valueInternal = $state(initialValue);

	// Controlled-ness is opt-in, not inferred: `bind:value` and `value={...}` are the same thing
	// at runtime. The prop wins whenever the consumer supplies it.
	const currentValue = $derived(
		controlledValue || keptValue.value !== undefined
			? (keptValue.value ?? valueInternal)
			: valueInternal
	);
	const displayValue = $derived(hoverValue ?? currentValue);

	// A `bind:value` that starts undefined gets the value at mount, thus the parent reads the
	// default without a first change.
	$effect(() => {
		if (controlledValue) return;
		untrack(() => {
			if (keptValue.value === undefined) keptValue.value = valueInternal;
		});
	});

	/** Whether the user cannot change the value. An item is no native control for a fieldset. */
	function isLocked() {
		return disabled || readonly || !!rootRef?.closest('fieldset:disabled');
	}

	function setValue(nextRaw: number, details: RatingChangeDetails): boolean {
		if (isLocked()) return false;
		const next = snapRatingValue(nextRaw, resolvedCount, resolvedPrecision);
		if (next === currentValue) return false;
		if (!controlledValue) {
			valueInternal = next;
			keptValue.value = next;
		}
		onChange?.(next, details);
		return true;
	}

	function commitValue(details: RatingChangeDetails) {
		onChangeEnd?.(currentValue, details);
	}

	function stepValue(direction: -1 | 1, event?: Event): boolean {
		const lowest = allowClear ? 0 : resolvedPrecision;
		const next = currentValue + direction * resolvedPrecision;
		if (next < lowest) return false;
		return setValue(next, { reason: 'keyboard', event });
	}

	// --- Text ---------------------------------------------------------------------------------

	function defaultValueText(val: number): string {
		if (val === 0) return localize(resolvedLocale, RATING_EMPTY);
		return localize(resolvedLocale, RATING_VALUE_TEXT, {
			value: val,
			count: resolvedCount
		});
	}

	function valueTextOf(val: number): string {
		return getValueText ? getValueText(val, resolvedCount) : defaultValueText(val);
	}

	function itemLabelOf(val: number): string {
		if (getItemLabel) return getItemLabel(val, resolvedCount);
		return localize(resolvedLocale, RATING_VALUE_TEXT, {
			value: val,
			count: resolvedCount
		});
	}

	// --- Pointer ------------------------------------------------------------------------------

	/** The value of a press inside one item: the whole item, or the part the pointer is on. */
	function valueFromPointer(itemValue: number, event: PointerEvent, target: HTMLElement): number {
		if (isRadioGroup) return itemValue;
		const rect = target.getBoundingClientRect();
		const inside = getRatingValueFromPointer(event.clientX, rect, {
			count: 1,
			precision: resolvedPrecision,
			rtl
		});
		return snapRatingValue(itemValue - 1 + inside, resolvedCount, resolvedPrecision);
	}

	// A press starts a drag: the value follows the pointer across the items until the release.
	// Like a slider drag, each change reports `onChange`, and the release reports `onChangeEnd`
	// one time. The listeners sit on the root for the drag alone, not on each item.
	let dragPointerId: number | null = null;
	let dragChanged = false;
	let dragReason: RatingChangeDetails['reason'] = 'pointer';
	// The value of the position of the press. The moves of a tap stay on it: the drag starts at
	// the first move to another value.
	let dragStartValue = 0;
	// The value before the press. A cancelled touch goes back to it.
	let valueBeforePress = 0;
	let dragMoved = false;
	// A press on the current value is a tap or a drag, and only the release tells which. A tap
	// clears the value at the release; a drag never passes through 0 on its way.
	let pendingClear = false;
	// From the press to the release, for `data-dragging`. A tap is a short drag.
	let dragging = $state(false);
	// How near the pointer is to each item during a drag, for `--rating-item-proximity`. Empty
	// when there is no drag. The moves write it at most one time per frame: a finger sends more
	// moves than the screen shows frames.
	let proximities: number[] = $state([]);
	let proximityFrame = 0;
	let pendingProximity: { clientX: number; rects: DOMRect[] } | null = null;

	function flushProximity() {
		proximityFrame = 0;
		if (!pendingProximity) return;
		proximities = getRatingItemProximities(pendingProximity.clientX, pendingProximity.rects);
		pendingProximity = null;
	}

	// The rects come from the move that reads them for the value, thus the magnification adds no
	// layout read. A scale on an element inside the item does not change these rects.
	function scheduleProximity(clientX: number, rects: DOMRect[]) {
		pendingProximity = { clientX, rects };
		if (proximityFrame === 0) proximityFrame = requestAnimationFrame(flushProximity);
	}

	function clearProximity() {
		if (proximityFrame !== 0) cancelAnimationFrame(proximityFrame);
		proximityFrame = 0;
		pendingProximity = null;
		if (proximities.length > 0) proximities = [];
	}
	// The item rects are read at each move, not one time at the press: a value text beside the
	// items, like `Rating.Output`, changes its width with the value and moves them.
	function readItemRects(): DOMRect[] {
		const rects: DOMRect[] = [];
		for (let index = 0; index < resolvedCount; index += 1) {
			const node = items.get(index)?.elementRef();
			if (!node) break;
			rects.push(node.getBoundingClientRect());
		}
		return rects;
	}

	function dragValueAt(clientX: number, rects: DOMRect[] = readItemRects()): number {
		return getRatingValueFromItems(clientX, rects, {
			precision: resolvedPrecision,
			rtl,
			// Past the start of the row the value is the lowest one the arrows reach.
			lowest: allowClear ? 0 : resolvedPrecision
		});
	}

	function pressItem(itemValue: number, event: PointerEvent) {
		if (isLocked() || event.button !== 0) return;
		const target = event.currentTarget;
		if (!(target instanceof HTMLElement)) return;
		// A press while a drag is open means its release never came.
		stopDrag();

		// The press must not select the text beside the items, and the focus below must carry the
		// pointer modality: a press shows no focus ring.
		event.preventDefault();
		trackInteractionModality(event, target);
		rtl = isRtl(rootRef);

		valueBeforePress = currentValue;
		const next = valueFromPointer(itemValue, event, target);
		const clearOnRelease = allowClear && next === currentValue;
		const changed = clearOnRelease ? false : setValue(next, { reason: 'pointer', event });
		hoverValue = next;
		focusValue(next, 'pointer');

		dragPointerId = event.pointerId;
		dragChanged = changed;
		dragReason = 'pointer';
		dragMoved = false;
		pendingClear = clearOnRelease;
		const rects = readItemRects();
		dragStartValue = dragValueAt(event.clientX, rects);
		// The press shows the magnification at once, not one frame later.
		proximities = getRatingItemProximities(event.clientX, rects);
		dragging = true;
		// A long press must not select the text near the items or open the menu of the page.
		// The selection starts on the text, outside the root, thus the listeners are on the
		// document.
		document.addEventListener('selectstart', preventDuringDrag, true);
		document.addEventListener('contextmenu', preventDuringDrag, true);
		// A finger sends its moves to the item it pressed; the capture on the root does the same
		// for a mouse that leaves the items. Synthetic events cannot be captured.
		try {
			rootRef?.setPointerCapture(event.pointerId);
		} catch {
			// The moves still bubble to the root.
		}
		dragListeners(true);
	}

	// Puts the listeners of a drag on the root, or takes them away.
	function dragListeners(add: boolean) {
		const listeners = {
			pointermove: handleDragMove,
			pointerup: handleDragEnd,
			pointercancel: handleDragEnd,
			lostpointercapture: handleLostCapture
		};
		for (const [type, listener] of Object.entries(listeners))
			rootRef?.[add ? 'addEventListener' : 'removeEventListener'](
				type,
				listener as (event: Event) => void
			);
	}

	// The item that a finger pressed loses its implicit capture to the root, and that loss
	// bubbles here too: only the loss of the root ends the drag.
	function handleLostCapture(event: PointerEvent) {
		if (event.target === rootRef) handleDragEnd(event);
	}

	function handleDragMove(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		const rects = readItemRects();
		const next = dragValueAt(event.clientX, rects);
		// The magnification follows each move, also the moves of a tap inside one item.
		scheduleProximity(event.clientX, rects);
		if (!dragMoved) {
			if (next === dragStartValue) return;
			dragMoved = true;
			pendingClear = false;
		}
		hoverValue = next;
		if (setValue(next, { reason: next === 0 ? 'clear' : 'pointer', event })) {
			dragChanged = true;
			dragReason = next === 0 ? 'clear' : 'pointer';
		}
	}

	function handleDragEnd(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		// A cancel, as when the browser takes the touch, aborts the press: the value goes back to
		// what it was, and nothing is reported as done.
		if (event.type === 'pointercancel') {
			const changed = dragChanged;
			stopDrag();
			hoverValue = null;
			if (changed) setValue(valueBeforePress, { reason: 'pointer', event });
			if (isRadioGroup) focusValue(currentValue, 'pointer');
			return;
		}
		// Only a release completes a tap: a capture lost without a release keeps the value.
		const clear = pendingClear && event.type === 'pointerup';
		const changed = clear ? setValue(0, { reason: 'clear', event }) : dragChanged;
		const reason = clear ? 'clear' : dragReason;
		stopDrag();
		if (clear) hoverValue = 0;
		// The preview follows a pointer that can rest on the items. A finger cannot, and the leave
		// that would end the preview does not come from each browser. A cancel ends it for all.
		if (event.type === 'pointercancel' || event.pointerType === 'touch') hoverValue = null;
		// In a radio group the focus follows the value.
		if (isRadioGroup) focusValue(currentValue, 'pointer');
		if (changed) commitValue({ reason, event });
	}

	function preventDuringDrag(event: Event) {
		event.preventDefault();
	}

	function stopDrag() {
		if (dragPointerId === null) return;
		document.removeEventListener('selectstart', preventDuringDrag, true);
		document.removeEventListener('contextmenu', preventDuringDrag, true);
		if (rootRef) {
			dragListeners(false);
			if (rootRef.hasPointerCapture?.(dragPointerId)) {
				try {
					rootRef.releasePointerCapture(dragPointerId);
				} catch {
					// The capture is gone already.
				}
			}
		}
		dragPointerId = null;
		dragChanged = false;
		pendingClear = false;
		dragging = false;
		clearProximity();
	}

	// The browser decides at the touchstart whether a touch is a gesture of its own, before a
	// listener added at the press can run. Thus this listener stays on the root while the rating
	// is interactive. It cancels the moves of a drag, for a browser that does not apply
	// `touch-action` to a swipe between pages.
	$effect(() => {
		const node = rootRef;
		if (!node || disabled || readonly) return;
		const handleTouchMove = (event: TouchEvent) => {
			if (dragPointerId !== null && event.cancelable) event.preventDefault();
		};
		node.addEventListener('touchmove', handleTouchMove, { passive: false });
		return () => node.removeEventListener('touchmove', handleTouchMove);
	});

	function setHoverValue(next: number | null) {
		if (isLocked()) return;
		hoverValue = next;
	}

	function handlePointerLeave(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerleave?.(event);
		hoverValue = null;
	}

	// A disabled or read-only rating ends its drag and its preview; an unmount ends the drag.
	$effect(() => {
		if (disabled || readonly) {
			untrack(stopDrag);
			hoverValue = null;
			if (disabled) {
				focusedIndex = null;
				focusVisible = false;
			}
		}
		return () => untrack(stopDrag);
	});

	// --- Focus --------------------------------------------------------------------------------

	/** The item the tab order lands on: the value, or the first item when there is no value. */
	const tabIndexValue = $derived(
		currentValue >= 1 ? Math.min(Math.ceil(currentValue), resolvedCount) : 1
	);

	function getItemTabIndex(itemValue: number): number | null {
		if (!isRadioGroup || disabled) return null;
		return itemValue === tabIndexValue ? 0 : -1;
	}

	function focusValue(val: number, modality: 'keyboard' | 'pointer' = 'keyboard') {
		if (disabled) return;
		// A slider has one tab stop, and it is the root. Without this the arrows after a press
		// went to the body, and the rating did not answer them until the reader pressed Tab.
		if (!isRadioGroup) {
			if (!rootRef || document.activeElement === rootRef) return;
			focusWithModality(rootRef, modality);
			return;
		}
		const index = Math.min(Math.max(Math.ceil(val), 1), resolvedCount) - 1;
		const node = items.get(index)?.elementRef();
		if (!node || document.activeElement === node) return;
		focusWithModality(node, modality);
	}

	/** The element with the tab stop. */
	function tabStop() {
		return isRadioGroup ? items.get(tabIndexValue - 1)?.elementRef() : rootRef;
	}

	// The focus ring must appear when a pointer press is followed by a key press, and the
	// modality alone changes there: no focus event fires to re-read it. In a radio group the
	// focus is on an item, and the item watches its own.
	let stopFocusVisible: (() => void) | null = null;
	function followRootFocusVisible(follow: boolean) {
		stopFocusVisible?.();
		stopFocusVisible = null;
		if (follow && rootRef) {
			stopFocusVisible = followFocusVisible(rootRef, (visible) => {
				if (!isRadioGroup && focusedIndex !== null) focusVisible = visible;
			});
		}
	}

	// --- Keyboard -----------------------------------------------------------------------------

	// The keyboard reports `onChange` on each key press, and `onChangeEnd` one time at the
	// release, thus a held key does not report an end on each repeat.
	let keyboardChanged = false;

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		if (event.defaultPrevented || disabled || readonly) return;
		if (event.ctrlKey || event.metaKey || event.altKey) return;

		const forward = isRtl(rootRef) ? 'ArrowLeft' : 'ArrowRight';
		const backward = isRtl(rootRef) ? 'ArrowRight' : 'ArrowLeft';
		let changed = false;

		switch (event.key) {
			case forward:
			case 'ArrowUp':
				changed = stepValue(1, event);
				break;
			case backward:
			case 'ArrowDown':
				changed = stepValue(-1, event);
				break;
			case 'Home':
				changed = setValue(resolvedPrecision, { reason: 'keyboard', event });
				break;
			case 'End':
				changed = setValue(resolvedCount, { reason: 'keyboard', event });
				break;
			case 'Delete':
			case 'Backspace':
				if (!allowClear) return;
				changed = setValue(0, { reason: 'clear', event });
				break;
			default:
				return;
		}

		event.preventDefault();
		if (changed) keyboardChanged = true;
		// In a radio group the focus follows the value, which is the rule of a radio group: the
		// arrows do not only move, they answer the question.
		focusValue(currentValue);
	}

	function handleKeyUp(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeyup?.(event);
		if (!keyboardChanged) return;
		keyboardChanged = false;
		commitValue({ reason: 'keyboard', event });
	}

	function reset() {
		if (currentValue === initialValue) return;
		if (!controlledValue) {
			valueInternal = initialValue;
			keptValue.value = initialValue;
		}
		onChange?.(initialValue, { reason: 'form-reset' });
	}

	// --- Context ------------------------------------------------------------------------------

	const ratingContext: RatingContext = {
		instanceId,
		rootId,
		get labelId() {
			return labels.last ?? null;
		},
		get value() {
			return currentValue;
		},
		get displayValue() {
			return displayValue;
		},
		get count() {
			return resolvedCount;
		},
		get precision() {
			return resolvedPrecision;
		},
		get allowClear() {
			return allowClear;
		},
		get isDisabled() {
			return disabled;
		},
		get isReadOnly() {
			return readonly;
		},
		get isRequired() {
			return required;
		},
		get isInvalid() {
			return invalid;
		},
		get isHovering() {
			return hoverValue !== null;
		},
		get isFocusVisible() {
			return focusVisible;
		},
		get isDragging() {
			return dragging;
		},
		get isRtl() {
			return isRtl(rootRef);
		},
		get isRadioGroup() {
			return isRadioGroup;
		},
		get ariaLabel() {
			return ariaLabel;
		},
		get ariaLabelledBy() {
			return ariaLabelledBy;
		},
		get ariaDescribedBy() {
			return ariaDescribedBy;
		},
		get focusedIndex() {
			return focusedIndex;
		},
		registerLabel: labels.register,
		registerItem(options) {
			let index = options.index;
			if (index === undefined) {
				index = 0;
				while (items.has(index)) index += 1;
			}
			items.set(index, { elementRef: options.elementRef });
			const registeredIndex = index;
			return {
				index: registeredIndex,
				unregister: () => {
					if (items.get(registeredIndex)?.elementRef === options.elementRef) {
						items.delete(registeredIndex);
					}
				}
			};
		},
		getItemId(index) {
			return `${rootId}-item-${index}`;
		},
		getItemFill(itemValue) {
			return getRatingItemFill(itemValue, displayValue);
		},
		getItemProximity(index) {
			if (!dragging) return null;
			return proximities[index] ?? 0;
		},
		getItemLabel: itemLabelOf,
		getValueText: valueTextOf,
		getItemTabIndex,
		setValue,
		stepValue,
		commitValue,
		pressItem,
		setHoverValue,
		focusValue: (val) => focusValue(val),
		setItemFocus(index, focused) {
			if (focused) {
				focusedIndex = index;
			} else if (focusedIndex === index) {
				focusedIndex = null;
				focusVisible = false;
			}
		},
		setFocusVisible(visible) {
			focusVisible = visible;
		}
	};

	setRatingContext(ratingContext);
	field?.track(() => currentValue || null);
	context = ratingContext;

	const defaultLabel = $derived(localize(resolvedLocale, RATING_LABEL));
	const labelledBy = $derived(ariaLabelledBy ?? labels.last);
	const sliderTabIndex = $derived(isRadioGroup || disabled ? undefined : 0);
	// `none` and not `pan-y`: the press writes the value before the browser knows the direction
	// of the swipe. With `pan-y` a swipe up or down over the items would change the score and
	// scroll the page away from it, and a drag that starts a little diagonal would become a
	// scroll and cancel the drag. The slider tracks of this library use `none` for that reason.
	// The text rules stop the selection and the callout of a long press. A disabled or read-only
	// rating takes no press, thus it gives the page its scroll and its text back.
	const interactionStyle = $derived(
		disabled || readonly
			? ''
			: ' touch-action: none; user-select: none; -webkit-user-select: none;' +
					' -webkit-touch-callout: none;'
	);
	const inlineStyle = $derived(
		`--rating-value: ${currentValue}; --rating-display-value: ${displayValue};` +
			` --rating-count: ${resolvedCount};${interactionStyle}${style ? ` ${style}` : ''}`
	);

	// `focusin` and `focusout` on the root itself stand for `focus` and `blur`, which Svelte
	// cannot delegate.
	function handleRootFocus(event: FocusEvent) {
		if (event.target !== rootRef || isRadioGroup || disabled) return;
		trackInteractionModality(event, rootRef);
		focusedIndex = 0;
		focusVisible = shouldShowFocusVisible(rootRef);
		followRootFocusVisible(true);
	}

	function handleRootBlur(event: FocusEvent) {
		if (event.target !== rootRef || isRadioGroup) return;
		followRootFocusVisible(false);
		focusedIndex = null;
		focusVisible = false;
	}

	// The rest of the props: the ones named above are not in it.
	// svelte-ignore state_referenced_locally
	const part = new RootPart(
		restProps as Record<string | symbol, unknown>,
		rootAttributes,
		() => inlineStyle,
		(node) => {
			if (node) {
				rootRef = element = node as HTMLDivElement;
				onFormReset(node, reset);
				// The server gives the two names, because it does not know if there is a label. The
				// first sync writes the right one.
				node.removeAttribute('aria-label');
				node.removeAttribute('aria-labelledby');
				return;
			}
			followRootFocusVisible(false);
			// After the teardown of the rating, which still ends a drag on the element.
			queueMicrotask(() => {
				if (!part.element) rootRef = element = null;
			});
		},
		() => rootContent
	);

	function rootAttributes(): Attributes {
		return {
			id: rootId,
			role: isRadioGroup ? 'radiogroup' : 'slider',
			tabindex: sliderTabIndex,
			// The server writes the root before its label: it gives the id that the label takes.
			'aria-labelledby': labelledBy ?? (browser || ariaLabel ? undefined : `${rootId}-label`),
			'aria-label': labelledBy ? undefined : (ariaLabel ?? defaultLabel),
			'aria-describedby': ariaDescribedBy,
			'aria-required': required || undefined,
			'aria-invalid': invalid || undefined,
			'aria-disabled': disabled || undefined,
			'aria-readonly': readonly || undefined,
			'aria-valuemin': isRadioGroup ? undefined : 0,
			'aria-valuemax': isRadioGroup ? undefined : resolvedCount,
			'aria-valuenow': isRadioGroup ? undefined : currentValue,
			'aria-valuetext': isRadioGroup ? undefined : valueTextOf(currentValue),
			'aria-orientation': isRadioGroup ? undefined : 'horizontal',
			// As Svelte renders a `class`: no attribute on the client for an empty class, and an
			// empty one on the server. The client sets the style itself (see `sync`).
			class: className || (browser ? undefined : ''),
			style: browser ? undefined : inlineStyle,
			'data-rating-root': 'true',
			'data-disabled': disabled || undefined,
			'data-readonly': readonly || undefined,
			'data-required': required || undefined,
			'data-invalid': invalid || undefined,
			'data-hovering': hoverValue !== null || undefined,
			'data-dragging': dragging || undefined,
			'data-focus-within': focusedIndex !== null || undefined,
			'data-focus-visible': (focusedIndex !== null && focusVisible) || undefined
		};
	}

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = browser ? clientRoot : serverDiv;
</script>

<!-- The role is a radio group, or a slider at a precision below 1. The slider is the one tab
stop of the rating. -->
{#snippet clientRoot(part: RootPart)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		data-rating-root="true"
		onkeydown={handleKeyDown}
		onkeyup={handleKeyUp}
		onpointerleave={handlePointerLeave}
		onpointerentercapture={handleItemEnter}
		onfocusin={handleRootFocus}
		onfocusout={handleRootBlur}
	>
		{@render syncedContent(part)}
	</div>
{/snippet}

{#snippet rootContent()}
	{#if name}
		<input type="hidden" {name} {form} {disabled} value={currentValue} data-rating-input="true" />
	{/if}
	{@render children?.()}
{/snippet}

{#if required && !readonly}
	<RequiredSelect
		missing={!currentValue}
		{form}
		{disabled}
		control={() => rootRef}
		target={tabStop}
	/>
{/if}
{@render render(part)}
