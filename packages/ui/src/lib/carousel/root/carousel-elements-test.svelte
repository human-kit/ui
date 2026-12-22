<script lang="ts">
	import type { Component } from 'svelte';
	import { Carousel } from '../index.js';
	import Wrapper from './carousel-part-wrapper.svelte';

	type Elements = Record<string, HTMLElement | null | undefined>;

	let { elements = $bindable() }: { elements: Elements } = $props();

	const part = (component: unknown) =>
		component as Component<Record<string, unknown>, object, 'element'>;
</script>

<Wrapper part={part(Carousel.Root)} aria-label="Test" bind:element={elements.root}>
	<Wrapper part={part(Carousel.Autoplay)} defaultPlaying={false} bind:element={elements.autoplay} />
	<Wrapper part={part(Carousel.Viewport)} bind:element={elements.viewport}>
		<Wrapper part={part(Carousel.Item)} bind:element={elements.item}>One</Wrapper>
		<Carousel.Item>Two</Carousel.Item>
	</Wrapper>
	<Wrapper part={part(Carousel.Previous)} bind:element={elements.previous} />
	<Wrapper part={part(Carousel.Next)} bind:element={elements.next} />
	<Wrapper part={part(Carousel.SlideTriggers)} bind:element={elements['slide-triggers']}>
		<Wrapper
			part={part(Carousel.SlideTrigger)}
			index={0}
			bind:element={elements['slide-trigger']}
		/>
	</Wrapper>
	<Wrapper part={part(Carousel.Status)} bind:element={elements.status} />
</Wrapper>
