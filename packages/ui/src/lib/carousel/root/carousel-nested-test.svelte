<script lang="ts">
	import { Carousel } from '../index.js';

	type Props = { slidesPerView?: number; gap?: number; outerStyle?: string; innerStyle?: string };

	let { slidesPerView, gap, outerStyle, innerStyle }: Props = $props();
</script>

<div style="width:300px">
	<Carousel.Root aria-label="Outer" {slidesPerView} {gap}>
		<Carousel.Viewport data-testid="outer" style={outerStyle}>
			<Carousel.Item>
				<Carousel.Root aria-label="Inner" style={innerStyle}>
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
