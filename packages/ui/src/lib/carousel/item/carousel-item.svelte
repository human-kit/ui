<script lang="ts" module>
	// In the module script: the dependency scan of Vite finds no `serverDiv` for a script that uses it.
	import { serverDiv } from '../../primitives/server-element.svelte';
</script>

<script lang="ts">
	import { browser } from '../../internal/environment.js';
	import { writeBindable } from '../../primitives/bindable.js';
	import { hostContent } from '../../primitives/content-host.svelte.js';
	import { useCarouselState } from '../root/context.js';
	import { CarouselSlide } from '../root/slide.svelte.js';
	import type { CarouselItemProps } from '../types.js';

	/**
	 * Carousel.Item — one slide.
	 *
	 * It takes its size from `slidesPerView`, or from `--carousel-slide-size`. A slide out of the
	 * viewport is `inert`: the keyboard and a screen reader do not go into it.
	 */
	// `element` is named only to declare it bindable: `writeBindable` writes the binding.
	let { element = $bindable(), ...props }: CarouselItemProps = $props();

	// svelte-ignore state_referenced_locally
	const own = props.valueOf() as Record<string | symbol, unknown>;
	const slide = new CarouselSlide(own, useCarouselState('Carousel.Item'), (node) =>
		writeBindable(own, 'element', node)
	);

	// The client renders the element without a spread; the server renders the same attributes
	// with one. A client build drops the server copy.
	const render = browser ? clientSlide : serverDiv;
</script>

{#snippet clientSlide(slide: CarouselSlide)}
	<div data-carousel-item="true" data-sync={slide.sync}>{@render hostContent(slide)}</div>
{/snippet}

{@render render(slide)}
