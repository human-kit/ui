<script lang="ts">
	import { Carousel } from '../index.js';

	let { slidesPerView, gap }: { slidesPerView?: number; gap?: number } = $props();
</script>

<div style="width:300px">
	<Carousel.Root aria-label="Outer" {slidesPerView} {gap}>
		<Carousel.Viewport data-testid="outer">
			<Carousel.Item>
				<Carousel.Root aria-label="Inner">
					<Carousel.Viewport data-testid="inner" style="width:200px;height:100px">
						<Carousel.Item>Inner 1</Carousel.Item>
						<Carousel.Item>Inner 2</Carousel.Item>
					</Carousel.Viewport>
				</Carousel.Root>
			</Carousel.Item>
			<Carousel.Item>Outer 2</Carousel.Item>
			<Carousel.Item>Outer 3</Carousel.Item>
		</Carousel.Viewport>
	</Carousel.Root>
</div>
