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
		'grid size-8 pointer-coarse:size-10 place-items-center border border-neutral-200 bg-white text-neutral-800 outline-none ' +
		'transition-colors duration-100 data-pressed:duration-0 hover:bg-neutral-100 data-pressed:bg-neutral-200 aria-disabled:opacity-40 aria-disabled:hover:bg-white ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:aria-disabled:hover:bg-neutral-900 dark:data-focus-visible:outline-white';

	const dot =
		'group grid size-6 place-items-center outline-none pointer-coarse:size-10 ' +
		'data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'dark:data-focus-visible:outline-white';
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
		<Carousel.SlideTriggers class="-mr-0.5 flex pointer-coarse:-mr-2.5">
			{#snippet children({ index })}
				<Carousel.SlideTrigger {index} class={dot}>
					<!-- The dot has the size of the current one, and a scale makes it small. -->
					<span
						class="h-1.5 w-5 scale-x-30 bg-neutral-300 transition-[scale,background-color] duration-200 group-data-pressed:duration-0 group-data-current:scale-x-100 group-data-pressed:bg-neutral-500 motion-reduce:transition-none dark:bg-neutral-700 dark:group-data-pressed:bg-neutral-400"
					>
						<span
							class="hidden h-full origin-left bg-neutral-900 rtl:origin-right group-data-current:block group-data-pressed:bg-neutral-600 in-data-rotating:animate-[autoplay-fill_var(--carousel-autoplay-interval)_linear] in-data-waiting:animate-[autoplay-fill_var(--carousel-autoplay-interval)_linear_paused] dark:bg-white dark:group-data-pressed:bg-neutral-300"
						></span>
					</span>
				</Carousel.SlideTrigger>
			{/snippet}
		</Carousel.SlideTriggers>
	</div>
	<Carousel.Viewport
		class="rounded-lg outline-none data-focus-visible:outline-solid data-focus-visible:outline-2 data-focus-visible:outline-offset-2 data-focus-visible:outline-neutral-900 dark:data-focus-visible:outline-white"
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
	@keyframes -global-autoplay-fill {
		from {
			transform: scaleX(0);
		}
	}
</style>
