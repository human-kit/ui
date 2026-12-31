<script lang="ts">
	import { TransferList } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	type Row = { id: number; name: string };

	const rows: Row[] = Array.from({ length: 2000 }, (_, index) => ({
		id: index,
		name: `Record ${String(index).padStart(4, '0')}`
	}));

	let value = $state<(string | number)[]>([]);

	// Rows must all be the same height: the virtualizer measures the first one to size the
	// scrollbar. A touch screen has taller rows.
	const virtualizer = { overscan: 8 };

	const listClass =
		'flex h-56 flex-col overflow-y-auto border border-neutral-200 outline-none ' +
		'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:border-neutral-800 dark:focus-visible:outline-white';

	const itemClass =
		// The rows mount again as the list scrolls, and a fade would run again: the mark is still.
		'group flex h-8 pointer-coarse:h-10 cursor-default items-center justify-between gap-2 px-2 text-sm text-neutral-900 outline-none select-none ' +
		'data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:bg-neutral-100 data-focus-visible:outline-solid ' +
		'data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'data-moved:bg-neutral-100 dark:data-moved:bg-neutral-800 ' +
		'dark:text-white dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:bg-neutral-800 ' +
		'dark:data-focus-visible:outline-white';

	const buttonClass =
		'inline-flex size-8 items-center justify-center border border-neutral-200 text-sm ' +
		'text-neutral-700 transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 aria-disabled:cursor-not-allowed ' +
		'aria-disabled:opacity-40 aria-disabled:hover:bg-transparent outline-none focus-visible:outline-solid ' +
		'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:focus-visible:outline-white pointer-coarse:size-10';
</script>

<div class="w-full">
	<TransferList.Root
		items={rows}
		bind:value
		class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4"
	>
		<TransferList.Source label="All records" {virtualizer} class={listClass}>
			{#snippet children(row: Row)}
				<TransferList.Item item={row} class={itemClass}>
					{row.name}
					<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
				</TransferList.Item>
			{/snippet}
		</TransferList.Source>

		<div class="flex flex-col gap-2">
			<TransferList.MoveSelected to="target" class={buttonClass}>
				<ChevronRight class="size-4 rtl:-scale-x-100" />
			</TransferList.MoveSelected>
			<TransferList.MoveSelected to="source" class={buttonClass}>
				<ChevronLeft class="size-4 rtl:-scale-x-100" />
			</TransferList.MoveSelected>
		</div>

		<TransferList.Target label="Picked records" {virtualizer} class={listClass}>
			{#snippet children(row: Row)}
				<TransferList.Item item={row} class={itemClass}>
					{row.name}
					<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
				</TransferList.Item>
			{/snippet}
		</TransferList.Target>

		<TransferList.Status />
	</TransferList.Root>

	<p class="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
		2000 records, a handful of rows in the DOM. Click one, scroll a long way down, then Shift-click
		another — the range covers everything between, including the rows that were never rendered. {value.length}
		picked.
	</p>
</div>
