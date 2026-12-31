<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Button, Carousel } from '@human-kit/ui';
	import type { CarouselContext } from '@human-kit/ui/carousel';

	const days = Array.from({ length: 10_000 }, (_, index) => ({
		id: index,
		hue: (index * 7) % 360
	}));

	let carousel = $state<CarouselContext>();

	const button =
		'grid size-8 pointer-coarse:size-10 place-items-center border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';
</script>

<Carousel.Root
	bind:context={carousel}
	aria-label="Days"
	slidesPerView={3}
	gap={12}
	class="w-full max-w-lg space-y-4"
>
	<Carousel.Viewport
		class="rounded-lg outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		<Carousel.VirtualItems items={days}>
			{#snippet children(day, index)}
				<Carousel.Item
					{index}
					class="grid h-28 place-items-center rounded-lg text-lg font-semibold text-white tabular-nums"
					style="background: linear-gradient(140deg, oklch(0.8 0.1 {day.hue}), oklch(0.5 0.13 {day.hue +
						40}))"
				>
					{day.id + 1}
				</Carousel.Item>
			{/snippet}
		</Carousel.VirtualItems>
	</Carousel.Viewport>

	<div class="flex items-center gap-3 text-sm text-neutral-600 dark:text-neutral-400">
		<Carousel.Previous class={button}
			><ChevronLeft class="size-4 rtl:-scale-x-100" /></Carousel.Previous
		>
		<Carousel.Next class={button}><ChevronRight class="size-4 rtl:-scale-x-100" /></Carousel.Next>
		<Carousel.Status class="tabular-nums" />
		<Button.Root
			class="ml-auto h-8 border border-neutral-200 bg-white px-3 text-neutral-800 outline-none transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 pointer-coarse:h-10 data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:outline-white"
			onclick={() => carousel?.scrollTo(7499)}
		>
			Go to 7500
		</Button.Root>
	</div>
</Carousel.Root>
