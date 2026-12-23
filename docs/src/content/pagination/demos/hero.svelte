<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { LocaleProvider, Pagination } from '@human-kit/ui';

	let page = $state(1);

	// Five places on a phone, seven on a wide screen.
	const wide = new MediaQuery('min-width: 40rem', false);

	const stepClass =
		'inline-flex h-8 min-w-8 pointer-coarse:h-10 pointer-coarse:min-w-10 items-center justify-center text-sm tabular-nums text-neutral-900 outline-none transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-neutral-900 data-disabled:opacity-40 data-gap:hover:bg-transparent data-current:bg-neutral-900 data-current:text-white data-current:data-pressed:bg-neutral-700 dark:text-white dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:focus-visible:outline-white dark:data-current:bg-white dark:data-current:text-neutral-900 dark:data-current:data-pressed:bg-neutral-300';
</script>

<LocaleProvider locale="en-US">
	<Pagination.Root bind:page count={20} siblings={wide.current ? 1 : 0} class="flex items-center">
		<Pagination.Previous class={stepClass}>
			<svg viewBox="0 0 16 16" class="size-4 rtl:-scale-x-100" aria-hidden="true">
				<path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.5" />
			</svg>
		</Pagination.Previous>
		<Pagination.List class="flex">
			{#snippet children(place)}
				<Pagination.Item {place} class={stepClass} />
			{/snippet}
		</Pagination.List>
		<Pagination.Next class={stepClass}>
			<svg viewBox="0 0 16 16" class="size-4 rtl:-scale-x-100" aria-hidden="true">
				<path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.5" />
			</svg>
		</Pagination.Next>
	</Pagination.Root>
</LocaleProvider>
