<script lang="ts">
	import { isRtl } from '../../internal/rtl.js';
	import type { Color } from '../root/color.js';
	import { focusWithModality } from '../../primitives/input-modality.js';
	import { setColorPickerSliderContext, useColorPickerContext } from '../root/context.js';
	import type { ColorPickerSliderProps } from '../types.js';

	/**
	 * ColorPicker.Slider — the track of one channel.
	 *
	 * A press anywhere on the track moves the thumb there. The track paints nothing of its own:
	 * your CSS draws the gradient of the channel, and `--color-picker-slider-start` and
	 * `--color-picker-slider-end` give it the two ends of that channel in the color of now.
	 */
	let {
		channel,
		orientation = 'horizontal',
		children,
		class: className = '',
		element = $bindable(),
		style,
		onpointerdown,
		...restProps
	}: ColorPickerSliderProps = $props();

	const ctx = useColorPickerContext('ColorPicker.Slider');

	let trackRef: HTMLDivElement | null = $state(null);
	let dragging = $state(false);
	let rtl = $state(false);

	const sliderId = $derived(ctx.getPartId(`slider-${channel}`));
	const range = $derived(ctx.getChannelRange(channel));
	const percent = $derived(ctx.getChannelPercent(channel));

	$effect(() => {
		element = trackRef;
	});

	// The rect is read one time at the press, and again only when the page scrolls: a layout read
	// on each move is what a drag does most.
	let dragRect: DOMRect | null = null;
	let dragPointerId: number | null = null;
	let dragTarget: HTMLElement | null = null;
	let dragChanged = false;
	// The color before the press. A touch that the browser takes for a scroll ends in
	// `pointercancel`, and the picker goes back to this color.
	let dragSnapshot: Color | null = null;
	// A finger on the track does not say yet if it wants the slider or the page. The track waits
	// for the first move: along the slider it is a drag, across the slider it is a scroll and
	// nothing changes, and a release without a move is a tap.
	let dragPending: { x: number; y: number; event: PointerEvent; thumb: boolean } | null = null;
	const INTENT_PX = 4;

	function applyPointer(event: PointerEvent) {
		if (!trackRef) return;
		dragRect ??= trackRef.getBoundingClientRect();
		const rect = dragRect;

		let fraction: number;
		if (orientation === 'vertical') {
			if (rect.height <= 0) return;
			fraction = (rect.bottom - event.clientY) / rect.height;
		} else {
			if (rect.width <= 0) return;
			const raw = (event.clientX - rect.left) / rect.width;
			fraction = rtl ? 1 - raw : raw;
		}

		const next = range.min + Math.min(Math.max(fraction, 0), 1) * (range.max - range.min);
		if (ctx.setChannel(channel, next, { reason: 'pointer', event })) dragChanged = true;
	}

	function beginDrag(event: PointerEvent, target: HTMLElement) {
		if (ctx.isDisabled || ctx.isReadOnly || event.button !== 0 || dragPointerId !== null) return;
		// The press must not select the page, and the thumb takes the focus below.
		event.preventDefault();
		rtl = isRtl(trackRef);
		dragRect = trackRef?.getBoundingClientRect() ?? null;
		dragPointerId = event.pointerId;
		dragTarget = target;
		dragChanged = false;
		dragSnapshot = ctx.color;
		dragging = true;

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
	}

	function handleDragScroll() {
		dragRect = null;
	}

	function handleDragMove(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		if (dragPending) {
			const dx = event.clientX - dragPending.x;
			const dy = event.clientY - dragPending.y;
			const main = Math.abs(orientation === 'vertical' ? dy : dx);
			const cross = Math.abs(orientation === 'vertical' ? dx : dy);
			if (main < INTENT_PX && cross < INTENT_PX) return;
			// Across the slider: the page scrolls, and the color stays.
			if (cross > main) {
				stopDrag();
				return;
			}
			const pending = dragPending;
			dragPending = null;
			if (!pending.thumb) applyPointer(pending.event);
		}
		applyPointer(event);
	}

	function handleDragEnd(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		// A tap: the finger lifted without a move.
		if (dragPending && event.type === 'pointerup') {
			const pending = dragPending;
			dragPending = null;
			if (!pending.thumb) applyPointer(pending.event);
		}
		const changed = dragChanged;
		stopDrag();
		if (changed) ctx.commit({ reason: 'pointer', channel, event });
	}

	/** The touch was taken from the slider, for a scroll: the color goes back to the press. */
	function handleDragCancel(event: PointerEvent) {
		if (event.pointerId !== dragPointerId) return;
		const snapshot = dragSnapshot;
		const changed = dragChanged;
		stopDrag();
		if (changed && snapshot) ctx.setColor(snapshot, { reason: 'pointer', channel, event });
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
		dragSnapshot = null;
		dragPending = null;
		dragRect = null;
		dragging = false;
	}

	$effect(() => () => stopDrag());

	function handlePointerDown(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		onpointerdown?.(event);
		if (event.defaultPrevented) return;
		beginDrag(event, event.currentTarget);
		if (!dragging) return;
		// A finger waits for its intent before it sets the color; the press itself changes nothing.
		if (event.pointerType === 'touch') {
			dragPending = { x: event.clientX, y: event.clientY, event, thumb: false };
		} else {
			applyPointer(event);
		}
		// The press does not give the focus by itself (`beginDrag` stops it): the thumb takes it, with
		// no focus ring, and the arrow keys then work.
		const input = trackRef?.querySelector<HTMLInputElement>('[data-color-picker-slider-input]');
		if (input && document.activeElement !== input) focusWithModality(input, 'pointer');
	}

	setColorPickerSliderContext({
		get channel() {
			return channel;
		},
		get orientation() {
			return orientation;
		},
		get percent() {
			return percent;
		},
		get isDragging() {
			return dragging;
		},
		get isRtl() {
			return rtl;
		},
		get sliderId() {
			return sliderId;
		},
		startDrag(event) {
			const target = event.currentTarget;
			if (!(target instanceof HTMLElement)) return;
			// The thumb keeps its value at the press; only a move changes it, and a finger waits for
			// its intent first, so that the first pixels of a page scroll do not change the color.
			beginDrag(event, target);
			if (dragging && event.pointerType === 'touch') {
				dragPending = { x: event.clientX, y: event.clientY, event, thumb: true };
			}
		}
	});

	const inlineStyle = $derived(
		`position: relative; touch-action: ${orientation === 'vertical' ? 'pan-x' : 'pan-y'};` +
			` --color-picker-slider-percent: ${percent}%;` +
			` --color-picker-slider-start: ${ctx.getChannelColor(channel, range.min)};` +
			` --color-picker-slider-end: ${ctx.getChannelColor(channel, range.max)};` +
			`${style ? ` ${style}` : ''}`
	);
</script>

<div
	{...restProps}
	bind:this={trackRef}
	id={sliderId}
	class={className}
	style={inlineStyle}
	data-color-picker-slider="true"
	data-channel={channel}
	data-orientation={orientation}
	data-dragging={dragging || undefined}
	data-disabled={ctx.isDisabled || undefined}
	data-readonly={ctx.isReadOnly || undefined}
	onpointerdown={handlePointerDown}
>
	{@render children?.()}
</div>
