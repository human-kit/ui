<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { Carousel } from '@human-kit/ui';
	import type { CarouselContext } from '@human-kit/ui/carousel';

	const days = Array.from({ length: 10_000 }, (_, index) => ({
		id: index,
		hue: (index * 7) % 360
	}));

	let carousel = $state<CarouselContext>();

	const button =
		'grid size-9 pointer-coarse:size-10 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 ' +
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
		class="rounded-lg outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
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
		<Carousel.Previous class={button}><ChevronLeft class="size-4" /></Carousel.Previous>
		<Carousel.Next class={button}><ChevronRight class="size-4" /></Carousel.Next>
		<Carousel.Status class="tabular-nums" />
		<button
			type="button"
			class="ml-auto rounded-md pointer-coarse:min-h-10 border border-neutral-200 px-3 py-1.5 text-neutral-800 outline-none hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 dark:border-neutral-800 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:focus-visible:outline-white"
			onclick={() => carousel?.scrollTo(7499)}
		>
			Go to 7500
		</button>
	</div>
</Carousel.Root>
