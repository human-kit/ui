<script lang="ts">
	import { Carousel } from '@human-kit/ui';

	const slides = [
		{ title: 'Dunes', hue: 60 },
		{ title: 'Glacier', hue: 230 },
		{ title: 'Forest', hue: 150 },
		{ title: 'Canyon', hue: 30 },
		{ title: 'Lagoon', hue: 190 },
		{ title: 'Heather', hue: 310 }
	];
</script>

<Carousel.Root
	aria-label="Albums"
	loop
	count={slides.length}
	align="center"
	slideProgress
	slidesPerView={2.6}
	class="w-full max-w-lg"
>
	<Carousel.Viewport
		class="py-6 perspective-[700px] outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each slides as slide (slide.title)}
			<!-- The slide keeps its place, and the card in it turns. -->
			<Carousel.Item class="transform-3d">
				<div
					class="cover flex aspect-square items-end rounded-xl p-4 font-semibold text-white"
					style="background: linear-gradient(140deg, oklch(0.8 0.1 {slide.hue}), oklch(0.5 0.13 {slide.hue +
						40}))"
				>
					{slide.title}
				</div>
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
</Carousel.Root>

<style>
	.cover {
		--side: clamp(-1, var(--carousel-slide-progress, 0), 1);
		--away: max(var(--side), -1 * var(--side));
		transform: rotateY(calc(var(--side) * -40deg)) scale(calc(1 - var(--away) * 0.18));
		opacity: calc(1 - var(--away) * 0.35);
	}
</style>
