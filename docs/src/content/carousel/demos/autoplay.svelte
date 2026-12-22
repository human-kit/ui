<script lang="ts">
	import Pause from '@lucide/svelte/icons/pause';
	import Play from '@lucide/svelte/icons/play';
	import { Carousel } from '@human-kit/ui';

	const quotes = [
		{
			text: 'We replaced three widgets with one, and the page got lighter.',
			name: 'Ines, designer'
		},
		{ text: 'The keyboard support was there on the first day.', name: 'Tomas, engineer' },
		{ text: 'Our editors add slides, and nothing jumps.', name: 'Amara, publisher' }
	];

	const button =
		'grid size-9 place-items-center rounded-full border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors hover:bg-neutral-100 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';

	const dot =
		'relative h-1.5 w-1.5 rounded-full bg-neutral-300 outline-none transition-[width,background-color] duration-200 ' +
		// The target is larger than the dot.
		'before:absolute before:-inset-x-1 before:-inset-y-3 data-current:w-8 ' +
		'data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:bg-neutral-700 dark:data-focus-visible:outline-white';
</script>

<Carousel.Root
	aria-label="Quotes"
	loop
	count={quotes.length}
	class="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-2 dark:border-neutral-800 dark:bg-neutral-900"
>
	<!-- The button is before the slides: a keyboard user finds it first. -->
	<div class="flex items-center justify-between px-3 pt-2">
		<Carousel.Autoplay interval={4000} class={button}>
			{#snippet children({ playing })}
				{#if playing}<Pause class="size-4" />{:else}<Play class="size-4" />{/if}
			{/snippet}
		</Carousel.Autoplay>
		<Carousel.Indicators class="flex items-center gap-2">
			{#snippet children({ index })}
				<Carousel.Indicator {index} class={dot}>
					<span class="fill"></span>
				</Carousel.Indicator>
			{/snippet}
		</Carousel.Indicators>
	</div>
	<Carousel.Viewport
		class="rounded-lg outline-none data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
	>
		{#each quotes as quote (quote.name)}
			<Carousel.Item class="space-y-3 p-5">
				<p class="text-lg leading-7 text-neutral-900 dark:text-neutral-100">{quote.text}</p>
				<p class="text-sm text-neutral-500 dark:text-neutral-400">{quote.name}</p>
			</Carousel.Item>
		{/each}
	</Carousel.Viewport>
</Carousel.Root>

<style>
	/* The current dot is full. While the slides change by themselves, it fills with the time. */
	.fill {
		display: none;
		height: 100%;
		border-radius: inherit;
		background: light-dark(#171717, #fff);
		transform-origin: left;
	}
	:global([data-current]) > .fill {
		display: block;
	}
	:global([data-rotating] [data-current]) > .fill {
		animation: fill var(--carousel-autoplay-interval) linear;
	}
	@keyframes fill {
		from {
			transform: scaleX(0);
		}
	}
</style>
