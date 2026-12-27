<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import { Carousel } from '@human-kit/ui';

	const news = [
		'The build is two times faster',
		'A new page for the release notes',
		'Dark mode follows the system',
		'Search works without a network',
		'Tables print on one page'
	];

	const button =
		'grid size-8 pointer-coarse:size-10 place-items-center border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';
</script>

<Carousel.Root
	aria-label="News"
	orientation="vertical"
	slidesPerView={2}
	gap={8}
	class="flex w-full max-w-md items-center gap-3"
>
	<Carousel.Viewport
		class="h-40 flex-1 rounded-lg outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each news as item (item)}
			<Carousel.Item
				class="flex items-center rounded-lg border border-neutral-200 bg-white px-4 text-sm font-medium text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
			>
				{item}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
	<div class="flex flex-col gap-2">
		<Carousel.Previous class={button}><ChevronUp class="size-4" /></Carousel.Previous>
		<Carousel.Next class={button}><ChevronDown class="size-4" /></Carousel.Next>
	</div>
</Carousel.Root>
