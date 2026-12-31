<script lang="ts">
	import { Carousel } from '@human-kit/ui';

	const photos = Array.from({ length: 14 }, (_, index) => ({ id: index + 1, hue: index * 26 }));
</script>

<Carousel.Root aria-label="Photos" class="w-full max-w-md space-y-3">
	<Carousel.Viewport
		class="rounded-xl outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each photos as photo (photo.id)}
			<Carousel.Item
				class="grid aspect-16/10 place-items-center rounded-xl text-4xl font-semibold text-white"
				style="background: linear-gradient(140deg, oklch(0.8 0.1 {photo.hue}), oklch(0.5 0.13 {photo.hue +
					40}))"
			>
				{photo.id}
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>

	<!-- The strip scrolls by itself, and it keeps the current photo in view. -->
	<Carousel.SlideTriggers
		aria-label="Choose a photo"
		class="flex [scrollbar-width:none] gap-2 overflow-x-auto p-1"
	>
		{#snippet children({ index })}
			<Carousel.SlideTrigger
				{index}
				class="h-12 w-16 shrink-0 rounded-md opacity-50 outline-none transition-opacity duration-100 data-pressed:duration-0 hover:opacity-80 data-current:opacity-100 data-pressed:opacity-65 data-current:ring-2 data-current:ring-neutral-900 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white dark:data-current:ring-white"
				style="background: linear-gradient(140deg, oklch(0.8 0.1 {photos[index]
					.hue}), oklch(0.5 0.13 {photos[index].hue + 40}))"
			/>
		{/snippet}
	</Carousel.SlideTriggers>
</Carousel.Root>
