<script lang="ts">
	import { untrack } from 'svelte';
	import { CAROUSEL_INDICATORS, localize } from '../../internal/localized-strings.js';
	import { isRtl } from '../../internal/rtl.js';
	import { focusWithModality } from '../../primitives/input-modality.js';
	import CarouselIndicator from '../indicator/carousel-indicator.svelte';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselIndicatorsProps } from '../types.js';
	import { setIndicatorsContext } from './context.js';

	/**
	 * Carousel.Indicators — one button for each stop of the carousel, such as dots or thumbnails.
	 *
	 * With `tabs`, it is a `tablist`: it is one tab stop, and the arrow keys change the slide.
	 * When it scrolls, it keeps the current indicator in view.
	 */
	let {
		tabs = false,
		children,
		class: className,
		element = $bindable<HTMLDivElement | null>(null),
		onkeydown,
		...restProps
	}: CarouselIndicatorsProps = $props();

	const carousel = useCarouselState('Carousel.Indicators');

	setIndicatorsContext({
		get tabs() {
			return tabs;
		}
	});
	untrack(() => (carousel.tabs = tabs));
	$effect.pre(() => {
		carousel.tabs = tabs;
		return () => (carousel.tabs = false);
	});

	// A strip of thumbnails scrolls by itself, never the page: `scrollIntoView` moves both.
	$effect(() => {
		const { stop } = carousel;
		if (!element) return;
		const strip = element;
		const current = strip.querySelector<HTMLElement>(`[data-carousel-indicator="${stop}"]`);
		if (!current) return;
		const box = strip.getBoundingClientRect();
		const item = current.getBoundingClientRect();
		const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
		if (strip.scrollWidth > strip.clientWidth) {
			const left = item.left + item.width / 2 - (box.left + box.width / 2);
			strip.scrollBy({ left, behavior });
		}
		if (strip.scrollHeight > strip.clientHeight) {
			const top = item.top + item.height / 2 - (box.top + box.height / 2);
			strip.scrollBy({ top, behavior });
		}
	});

	function handleKeyDown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		onkeydown?.(event);
		if (!tabs || event.defaultPrevented || carousel.disabled) return;
		const { stops, stop } = carousel;
		const rtl = isRtl(event.currentTarget);
		const position = stops.indexOf(stop);
		let next: number;
		switch (event.key) {
			case 'ArrowDown':
			case 'ArrowRight':
			case 'ArrowUp':
			case 'ArrowLeft': {
				const forward = event.key === 'ArrowDown' || event.key === `Arrow${rtl ? 'Left' : 'Right'}`;
				next = (position + (forward ? 1 : -1) + stops.length) % stops.length;
				break;
			}
			case 'Home':
				next = 0;
				break;
			case 'End':
				next = stops.length - 1;
				break;
			default:
				return;
		}
		event.preventDefault();
		carousel.select(stops[next], { reason: 'keyboard', event });
		const tab = event.currentTarget.querySelector<HTMLElement>(
			`[data-carousel-indicator="${stops[next]}"]`
		);
		if (tab) focusWithModality(tab, 'keyboard');
	}
</script>

<!-- The tabs inside take the focus, not the list. -->
<div
	aria-label={localize(carousel.locale, CAROUSEL_INDICATORS)}
	{...restProps}
	bind:this={element}
	role={tabs ? 'tablist' : 'group'}
	aria-orientation={tabs && carousel.vertical ? 'vertical' : undefined}
	class={className}
	data-carousel-indicators="true"
	data-orientation={carousel.vertical ? 'vertical' : 'horizontal'}
	onkeydown={handleKeyDown}
>
	{#each carousel.stops as index, position (index)}
		{#if children}
			{@render children({ index, position, current: index === carousel.stop })}
		{:else}
			<CarouselIndicator {index} />
		{/if}
	{/each}
</div>
