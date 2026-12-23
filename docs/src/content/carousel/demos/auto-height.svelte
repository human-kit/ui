<script lang="ts">
	import { Carousel } from '@human-kit/ui';

	const steps = [
		{ title: 'Install', text: 'Add the package to your project.' },
		{
			title: 'Compose',
			text: 'Put the parts in the order that you want. Each part is one element, and it takes your classes. A part that you do not use is not in your bundle.'
		},
		{
			title: 'Style',
			text: 'Use the data attributes and the CSS variables. The parts have no look of their own.'
		}
	];
</script>

<Carousel.Root
	aria-label="First steps"
	autoHeight
	class="w-full max-w-sm overflow-hidden rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
>
	<Carousel.SlideTriggers
		tabs
		class="flex gap-1 border-b border-neutral-200 p-2 dark:border-neutral-800"
	>
		{#snippet children({ index })}
			<Carousel.SlideTrigger
				{index}
				aria-label={undefined}
				class="h-8 flex-1 px-3 pointer-coarse:h-10 text-sm font-medium text-neutral-500 outline-none transition-colors duration-100 data-pressed:duration-0 hover:text-neutral-900 data-current:bg-neutral-100 data-current:text-neutral-900 data-pressed:bg-neutral-200 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white dark:text-neutral-400 dark:hover:text-white dark:data-current:bg-neutral-800 dark:data-current:text-white dark:data-pressed:bg-neutral-700"
			>
				{steps[index].title}
			</Carousel.SlideTrigger>
		{/snippet}
	</Carousel.SlideTriggers>
	<Carousel.Viewport
		class="transition-[height] duration-200 motion-reduce:transition-none outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each steps as step (step.title)}
			<Carousel.Item class="p-5 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
				{step.text}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
</Carousel.Root>
