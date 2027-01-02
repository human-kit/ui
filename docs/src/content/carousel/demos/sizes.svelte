<script lang="ts">
	import { Carousel } from '@human-kit/ui';

	const topics = [
		'Design',
		'Accessibility',
		'CSS',
		'Performance and memory',
		'Forms',
		'Server rendering',
		'Motion',
		'Right-to-left pages',
		'Tests',
		'Documentation'
	];
</script>

<Carousel.Root aria-label="Topics" snap={false} gap={8} class="w-full max-w-md">
	<Carousel.Viewport
		class="[--carousel-slide-size:auto] outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each topics as topic (topic)}
			<Carousel.Item
				class="flex h-8 items-center border border-neutral-200 bg-white px-3 text-sm pointer-coarse:h-10 whitespace-nowrap text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100"
			>
				{topic}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
</Carousel.Root>
