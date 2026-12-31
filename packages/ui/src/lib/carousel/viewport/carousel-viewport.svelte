<script lang="ts">
	import { untrack } from 'svelte';
	import { followRtl } from '../../internal/rtl.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselViewportProps } from '../types.js';
	import { mouseDrag } from './drag.js';

	/**
	 * Carousel.Viewport — the scroll container of the slides.
	 *
	 * The browser scrolls it, thus it works before the script runs and without it. It is a tab
	 * stop: the arrow keys go to the next and to the previous slide.
	 */
	let {
		children,
		class: className,
		style,
		tabindex = 0,
		element: elementProp = $bindable(),
		onkeydown,
		onfocusin,
		onfocusout,
		...restProps
	}: CarouselViewportProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLDivElement | null>(null);

	const carousel = useCarouselState('Carousel.Viewport');
	const options = carousel.options.props;

	let focused = $state(false);
	let focusVisible = $state(false);
	let stopFocusVisible: (() => void) | null = null;

	const vertical = $derived(carousel.vertical);
	// A `dir` that changes later moves no element, thus no observer of sizes tells about it. It is a
	// derived, not a call in the effect of the layout: Svelte writes a `dir` again when the text of
	// its element changes, and the layout can change text. The two would not stop.
	const rtl = $derived(followRtl(element));
	const viewportStyle = $derived.by(() => {
		const overflow = carousel.disabled ? 'hidden' : vertical ? 'hidden auto' : 'auto hidden';
		return (
			carousel.viewportVariables +
			`position:relative;display:flex;flex-direction:${vertical ? 'column' : 'row'};` +
			`gap:var(--carousel-space);overflow:${overflow};scroll-snap-type:${carousel.snapType};` +
			// A swipe past the last slide must not go to the page behind the carousel on the same axis
			// (the back gesture of a browser). A vertical carousel in a page does not keep it: the page
			// scrolls when the finger starts on the carousel at its first or last slide.
			`${vertical ? '' : 'overscroll-behavior-x:contain;'}overflow-anchor:none;` +
			`scrollbar-width:none${options.autoHeight && !vertical ? ';align-items:flex-start' : ''}` +
			// A loop puts the slides in a different order from the one of the page. Where the browser
			// knows this property, the keyboard and a screen reader follow what the user sees.
			(carousel.loops && !carousel.virtual ? ';reading-flow:flex-visual' : '') +
			(style ? `;${style}` : '')
		);
	});

	$effect(() => {
		const node = element;
		if (node) return untrack(() => carousel.attach(node));
	});
	$effect(() => {
		if (element && !carousel.disabled && (options.mouseDrag ?? true)) {
			return untrack(() => mouseDrag(element!, carousel));
		}
	});
	$effect(() => {
		// A new attribute takes the live styles away.
		void viewportStyle;
		untrack(() => carousel.restyle());
	});
	$effect(() => {
		// The options that the layout depends on, and the variables that the root sets for them.
		void [
			options.align,
			options.loop,
			options.moveBy,
			options.snap,
			options.slidesPerView,
			options.gap
		];
		void [options.stacked, options.progress, options.slideProgress, options.autoHeight, vertical];
		void rtl;
		untrack(() => carousel.refresh());
	});
	$effect(() => () => stopFocusVisible?.());

	// These use the arrow keys, or the text cursor.
	const WIDGETS =
		'input,textarea,select,audio,video,[contenteditable=""],[contenteditable="true"],[role="slider"],' +
		'[role="textbox"],[role="combobox"],[role="listbox"],[role="grid"],[role="tablist"],[role="menu"]';

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		trackInteractionModality(event, event.currentTarget);
		if (event.defaultPrevented || carousel.disabled) return;
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		if ((event.target as Element).closest(WIDGETS)) return;
		const details = { reason: 'keyboard', event } as const;
		const [back, forward] = vertical
			? ['ArrowUp', 'ArrowDown']
			: carousel.rtl
				? ['ArrowRight', 'ArrowLeft']
				: ['ArrowLeft', 'ArrowRight'];
		if (event.key === back || event.key === forward) {
			carousel.step(event.key === back ? -1 : 1, details);
		} else if (event.key === 'Home' || event.key === 'End') {
			carousel.select(event.key === 'Home' ? 0 : carousel.count - 1, details);
		} else {
			return;
		}
		// Also at an edge: the browser must not scroll the viewport or the page a little.
		event.preventDefault();
	}

	function handleFocusIn(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onfocusin?.(event);
		carousel.hold(event.target);
		if (event.target !== event.currentTarget) return;
		focused = true;
		focusVisible = shouldShowFocusVisible(event.currentTarget);
		stopFocusVisible?.();
		stopFocusVisible = followFocusVisible(event.currentTarget, (visible) => {
			focusVisible = visible;
		});
	}

	function handleFocusOut(event: FocusEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onfocusout?.(event);
		carousel.hold(event.relatedTarget);
		if (event.target !== event.currentTarget) return;
		stopFocusVisible?.();
		stopFocusVisible = null;
		focused = focusVisible = false;
	}
</script>

<!-- A scroll container with no control in it must be a tab stop, and its slides can have none. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
	id={carousel.viewportId}
	role="group"
	aria-label={carousel.slidesLabel}
	{...restProps}
	bind:this={() => element, (node) => (elementProp = element = node)}
	tabindex={carousel.disabled ? -1 : tabindex}
	aria-live={carousel.autoplaying ? 'off' : 'polite'}
	class={className}
	style={viewportStyle}
	data-carousel-viewport="true"
	data-hk-swipe-ignore={!carousel.disabled && (options.mouseDrag ?? true) ? 'mouse' : undefined}
	data-orientation={vertical ? 'vertical' : 'horizontal'}
	{...carousel.overflow}
	data-dragging={carousel.dragging || undefined}
	data-disabled={carousel.disabled || undefined}
	data-focused={focused || undefined}
	data-focus-visible={focusVisible || undefined}
	onkeydown={handleKeyDown}
	onfocusin={handleFocusIn}
	onfocusout={handleFocusOut}
>
	{@render children?.()}
	{#if options.autoHeight && !vertical}
		<!-- Without a script, no part can change the height of the viewport: each slide shows whole. -->
		<noscript>
			<style>
				[data-carousel-item][style*='max-height'] {
					max-height: none !important;
				}
			</style>
		</noscript>
	{/if}
</div>
