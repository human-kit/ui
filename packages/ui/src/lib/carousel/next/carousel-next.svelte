<script lang="ts">
	import { Button } from '../../button/index.js';
	import { CAROUSEL_NEXT, localize } from '../../internal/localized-strings.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselNextProps } from '../types.js';

	/**
	 * Carousel.Next — the button that goes to the next slide, or to the next page.
	 *
	 * It has no effect at the last slide without a loop. It keeps the focus there, thus a
	 * keyboard user does not lose the place in the page.
	 */
	let {
		element = $bindable<HTMLButtonElement | null>(null),
		onclick,
		...restProps
	}: CarouselNextProps = $props();

	const carousel = useCarouselState('Carousel.Next');

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLButtonElement }) {
		onclick?.(event);
		if (!event.defaultPrevented) carousel.step(1, { reason: 'next', event });
	}
</script>

<Button.Root
	aria-label={localize(carousel.locale, CAROUSEL_NEXT)}
	{...restProps}
	bind:element
	aria-controls={carousel.viewportId}
	disabled={carousel.disabled || !carousel.canNext}
	focusableWhenDisabled={!carousel.disabled}
	data-carousel-next="true"
	onclick={handleClick}
/>
