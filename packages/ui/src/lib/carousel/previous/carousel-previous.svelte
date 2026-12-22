<script lang="ts">
	import { Button } from '../../button/index.js';
	import { CAROUSEL_PREVIOUS, localize } from '../../internal/localized-strings.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselPreviousProps } from '../types.js';

	/**
	 * Carousel.Previous — the button that goes to the previous slide, or to the previous page.
	 *
	 * It has no effect at the first slide without a loop. It keeps the focus there, thus a
	 * keyboard user does not lose the place in the page.
	 */
	let {
		element = $bindable<HTMLButtonElement | null>(null),
		onclick,
		...restProps
	}: CarouselPreviousProps = $props();

	const carousel = useCarouselState('Carousel.Previous');

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) carousel.step(-1, { reason: 'previous', event });
	}
</script>

<Button.Root
	aria-label={localize(carousel.locale, CAROUSEL_PREVIOUS)}
	{...restProps}
	bind:element
	aria-controls={carousel.viewportId}
	disabled={carousel.disabled || !carousel.canPrevious}
	focusableWhenDisabled={!carousel.disabled}
	data-carousel-previous="true"
	onclick={handleClick}
/>
