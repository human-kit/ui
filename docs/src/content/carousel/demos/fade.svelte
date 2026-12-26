<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Carousel } from '@human-kit/ui';

	const slides = [
		{ title: 'Dunes', hue: 60 },
		{ title: 'Glacier', hue: 230 },
		{ title: 'Forest', hue: 150 },
		{ title: 'Canyon', hue: 30 },
		{ title: 'Lagoon', hue: 190 },
		{ title: 'Heather', hue: 310 }
	];

	const button =
		'grid size-8 pointer-coarse:size-10 place-items-center border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';
</script>

<Carousel.Root
	aria-label="Landscapes"
	stacked
	loop
	count={slides.length}
	class="w-full max-w-md space-y-4"
>
	<Carousel.Viewport
		class="rounded-xl outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each slides as slide (slide.title)}
			<!-- The next slide comes in above the current one. -->
			<Carousel.Item
				class="flex aspect-16/10 items-end rounded-xl p-5 text-xl font-semibold text-white opacity-[calc(1-max(0,var(--carousel-slide-progress,0)))]"
				style="background: linear-gradient(140deg, oklch(0.8 0.1 {slide.hue}), oklch(0.5 0.13 {slide.hue +
					40}))"
			>
				{slide.title}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<div class="flex justify-center gap-2">
		<Carousel.Previous class={button}
			><ChevronLeft class="size-4 rtl:-scale-x-100" /></Carousel.Previous
		>
		<Carousel.Next class={button}><ChevronRight class="size-4 rtl:-scale-x-100" /></Carousel.Next>
	</div>
</Carousel.Root>
