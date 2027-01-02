<script>
	import { Carousel } from '@human-kit/ui/carousel';
	import { fruits } from './data.js';

	let { tick = 0 } = $props();
</script>

<Carousel.Root aria-label="Fruits {tick}" style="width: 320px">
	<Carousel.Viewport>
		{#each fruits as fruit (fruit.id)}
			<Carousel.Item>{fruit.label} {tick}</Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<Carousel.Previous>Previous</Carousel.Previous>
	<Carousel.Next>Next</Carousel.Next>
	<Carousel.Status />
</Carousel.Root>
