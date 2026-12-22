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
		'grid size-9 pointer-coarse:size-10 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';

	const dot =
		'relative h-1.5 w-1.5 rounded-full bg-neutral-300 outline-none transition-[width,background-color] duration-200 ' +
		// The target is larger than the dot.
		'before:absolute before:-inset-x-1 before:-inset-y-3 pointer-coarse:before:-inset-x-2.5 pointer-coarse:before:-inset-y-[17px] data-current:w-5 data-current:bg-neutral-900 ' +
		'data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:bg-neutral-700 dark:data-current:bg-white dark:data-focus-visible:outline-white';
</script>

<Carousel.Root
	aria-label="Landscapes"
	class="w-full max-w-md space-y-4"
	slidesPerView={1.15}
	gap={12}
>
	<Carousel.Viewport
		class="rounded-xl outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each slides as slide (slide.title)}
			<Carousel.Item
				class="flex aspect-16/10 items-end rounded-xl p-5 text-xl font-semibold text-white"
				style="background: linear-gradient(140deg, oklch(0.8 0.1 {slide.hue}), oklch(0.5 0.13 {slide.hue +
					40}))"
			>
				{slide.title}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>

	<div class="flex items-center justify-between">
		<Carousel.SlideTriggers class="flex items-center gap-2 pointer-coarse:gap-5">
			{#snippet children({ index })}
				<Carousel.SlideTrigger {index} class={dot} />
			{/snippet}
		</Carousel.SlideTriggers>
		<div class="flex gap-2">
			<Carousel.Previous class={button}><ChevronLeft class="size-4" /></Carousel.Previous>
			<Carousel.Next class={button}><ChevronRight class="size-4" /></Carousel.Next>
		</div>
	</div>
</Carousel.Root>
