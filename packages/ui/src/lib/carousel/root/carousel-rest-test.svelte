<script lang="ts">
	import { Carousel } from '../index.js';

	let { version }: { version: number } = $props();

	// What a component of a consumer spreads: each part reads its props again when it changes.
	const rest = $derived({ 'data-version': version });
</script>

<Carousel.Root {...rest} aria-label="Test" style="width: 200px">
	<Carousel.Autoplay {...rest} defaultPlaying={false} />
	<Carousel.Viewport {...rest}>
		{#each { length: 8 }, index (index)}
			<Carousel.Item {...rest}>Slide {index + 1}</Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<Carousel.Next {...rest}>Next</Carousel.Next>
	<Carousel.SlideTriggers {...rest} style="display: flex; width: 100px; overflow: hidden">
		{#each { length: 8 }, index (index)}
			<Carousel.SlideTrigger {index} style="flex: 0 0 50px" />
		{/each}
	</Carousel.SlideTriggers>
</Carousel.Root>
