<script lang="ts">
	import { Carousel } from '@human-kit/ui';

	const steps = ['Choose a plan', 'Add your team', 'Import the data', 'Go live'];
</script>

<!-- Drag the slides: the dots follow, also from the last slide to the first one. -->
<Carousel.Root
	aria-label="Setup guide"
	loop
	progress
	count={steps.length}
	gap={12}
	class="w-full max-w-md space-y-3"
>
	<Carousel.Viewport
		class="rounded-xl outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each steps as step, index (step)}
			<Carousel.Item
				class="flex h-40 flex-col justify-end rounded-xl border border-neutral-200 bg-white p-5 dark:border-neutral-800 dark:bg-neutral-900"
			>
				<span class="text-sm text-neutral-500 dark:text-neutral-400">Step {index + 1}</span>
				<span class="text-lg font-medium text-neutral-900 dark:text-neutral-100">{step}</span>
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<Carousel.SlideTriggers class="flex justify-center">
		{#snippet children({ index })}
			<Carousel.SlideTrigger
				{index}
				class="grid size-6 place-items-center outline-none pointer-coarse:size-10 before:h-1.5 before:w-5 before:scale-x-[calc(0.3+0.7*var(--carousel-current))] before:bg-neutral-900 before:opacity-[calc(0.3+0.7*var(--carousel-current))] data-pressed:before:opacity-60 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 dark:before:bg-white dark:data-focus-visible:outline-white"
			/>
		{/snippet}
	</Carousel.SlideTriggers>
</Carousel.Root>
