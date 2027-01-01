<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Carousel } from '@human-kit/ui';

	const slides = [
		{ title: 'Dunes', hue: 60 },
		{ title: 'Glacier', hue: 230 },
		{ title: 'Forest', hue: 150 },
		{ title: 'Canyon', hue: 30 }
	];

	const button =
		'grid size-8 pointer-coarse:size-10 place-items-center border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';

	// The button is the target. The dot in it has the size of the current one, and a scale makes it small.
	const dot =
		'grid size-6 place-items-center outline-none pointer-coarse:size-10 ' +
		'before:h-1.5 before:w-5 before:scale-x-30 before:bg-neutral-300 before:transition-[scale,background-color] before:duration-200 data-pressed:before:duration-0 motion-reduce:before:transition-none ' +
		'data-current:before:scale-x-100 data-current:before:bg-neutral-900 data-pressed:before:bg-neutral-500 ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:before:bg-neutral-700 dark:data-current:before:bg-white dark:data-pressed:before:bg-neutral-400 dark:data-focus-visible:outline-white';
</script>

<Carousel.Root
	aria-label="Landscapes"
	class="w-full max-w-md space-y-4"
	slidesPerView={1.15}
	gap={12}
>
	<Carousel.Viewport
		class="rounded-xl outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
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

	<div class="flex flex-wrap items-center justify-between gap-2">
		<Carousel.SlideTriggers class="-ml-0.5 flex pointer-coarse:-ml-2.5">
			{#snippet children({ index })}
				<Carousel.SlideTrigger {index} class={dot} />
			{/snippet}
		</Carousel.SlideTriggers>
		<div class="flex gap-2">
			<Carousel.Previous class={button}>
				<ChevronLeft class="size-4 rtl:-scale-x-100" />
			</Carousel.Previous>
			<Carousel.Next class={button}><ChevronRight class="size-4 rtl:-scale-x-100" /></Carousel.Next>
		</div>
	</div>
</Carousel.Root>
