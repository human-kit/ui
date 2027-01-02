<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Carousel } from '@human-kit/ui';

	const plans = Array.from({ length: 9 }, (_, index) => `Template ${index + 1}`);

	const button =
		'grid size-8 pointer-coarse:size-10 place-items-center border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';
</script>

<!-- The number of slides comes from CSS, thus the server renders the right one for each screen. -->
<Carousel.Root aria-label="Templates" moveBy="page" gap={12} class="w-full space-y-4">
	<Carousel.Viewport
		class="rounded-lg [--carousel-slides-per-view:1.2] sm:[--carousel-slides-per-view:2] lg:[--carousel-slides-per-view:3] outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each plans as plan (plan)}
			<Carousel.Item
				class="grid h-32 place-items-center rounded-lg border border-neutral-200 bg-white text-sm font-medium text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200"
			>
				{plan}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>

	<div
		class="flex items-center justify-center gap-4 text-sm text-neutral-600 dark:text-neutral-400"
	>
		<Carousel.Previous class={button}>
			<ChevronLeft class="size-4 rtl:-scale-x-100" />
		</Carousel.Previous>
		<Carousel.Status class="tabular-nums" />
		<Carousel.Next class={button}><ChevronRight class="size-4 rtl:-scale-x-100" /></Carousel.Next>
	</div>
</Carousel.Root>
