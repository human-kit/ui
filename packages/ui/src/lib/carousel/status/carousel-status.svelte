<script lang="ts">
	import { CAROUSEL_SLIDE_LABEL, localize } from '../../internal/localized-strings.js';
	import { useCarouselState } from '../root/context.js';
	import type { CarouselStatusProps } from '../types.js';

	/**
	 * Carousel.Status — the position of the current slide as text, such as "3 of 10".
	 *
	 * It is not a live region: the viewport is one, and the text would be read two times.
	 */
	let {
		children,
		class: className,
		element = $bindable<HTMLSpanElement | null>(null),
		...restProps
	}: CarouselStatusProps = $props();

	const carousel = useCarouselState('Carousel.Status');
	const count = $derived(carousel.knownCount ?? carousel.count);
	const position = $derived(count ? carousel.index + 1 : 0);
</script>

<span {...restProps} bind:this={element} class={className} data-carousel-status="true"
	>{#if children}{@render children({ position, count })}{:else}{localize(
			carousel.locale,
			CAROUSEL_SLIDE_LABEL,
			{ position, count }
		)}{/if}</span
>
