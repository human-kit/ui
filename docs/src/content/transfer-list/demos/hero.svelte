<script lang="ts">
	import { TransferList } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronsLeft from '@lucide/svelte/icons/chevrons-left';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import { listRow } from '../../demo-classes.js';

	type Column = { id: string; name: string };

	const columns: Column[] = [
		{ id: 'name', name: 'Name' },
		{ id: 'email', name: 'Email' },
		{ id: 'role', name: 'Role' },
		{ id: 'team', name: 'Team' },
		{ id: 'status', name: 'Status' },
		{ id: 'created', name: 'Created at' },
		{ id: 'updated', name: 'Updated at' }
	];

	let value = $state<(string | number)[]>(['name', 'email']);

	// `outline-none` sets `--tw-outline-style: none` on the element, and the width utilities
	// read the style back out of that variable — so a focus ring has to say `outline-solid`
	// as well, or it is applied with no style and never paints.
	const listClass =
		'flex h-56 flex-col gap-0.5 overflow-y-auto border border-neutral-200 p-1 outline-none ' +
		'focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 ' +
		'focus-visible:outline-neutral-900 dark:border-neutral-800 dark:focus-visible:outline-white';

	const itemClass =
		`group flex cursor-default items-center justify-between gap-2 px-2 py-1 ${listRow.touch} text-sm text-neutral-900 outline-none select-none ` +
		'data-hovered:bg-neutral-100 data-pressed:bg-neutral-200 data-focus-visible:bg-neutral-100 data-focus-visible:outline-solid ' +
		'data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-neutral-900 ' +
		'data-disabled:cursor-not-allowed data-disabled:opacity-40 ' +
		'[--moved:var(--color-neutral-200)] data-moved:animate-[moved_600ms_ease-out] dark:[--moved:var(--color-neutral-700)] ' +
		'dark:text-white dark:data-hovered:bg-neutral-800 dark:data-pressed:bg-neutral-700 dark:data-focus-visible:bg-neutral-800 ' +
		'dark:data-focus-visible:outline-white';

	const buttonClass =
		'inline-flex size-8 items-center justify-center border border-neutral-200 text-sm ' +
		'text-neutral-700 transition-colors duration-100 hover:bg-neutral-100 data-pressed:bg-neutral-200 data-pressed:duration-0 aria-disabled:cursor-not-allowed ' +
		'aria-disabled:opacity-40 aria-disabled:hover:bg-transparent outline-none focus-visible:outline-solid ' +
		'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-900 ' +
		'dark:border-neutral-800 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:data-pressed:bg-neutral-700 ' +
		'dark:focus-visible:outline-white pointer-coarse:size-10';

	const headingClass =
		'mb-2 text-xs font-medium tracking-wide text-neutral-500 uppercase dark:text-neutral-400';
</script>

<div class="w-full">
	<TransferList.Root
		items={columns}
		bind:value
		class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-4"
	>
		<div>
			<p id="tl-available" class={headingClass}>Available</p>
			<TransferList.Source label="Available" aria-labelledby="tl-available" class={listClass}>
				{#snippet children(column: Column)}
					<TransferList.Item item={column} class={itemClass}>
						{column.name}
						<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
					</TransferList.Item>
				{/snippet}
			</TransferList.Source>
		</div>

		<div class="flex flex-col gap-2 pt-7">
			<TransferList.MoveSelected to="target" class={buttonClass}>
				<ChevronRight class="size-4 rtl:-scale-x-100" />
			</TransferList.MoveSelected>
			<TransferList.MoveAll to="target" class={buttonClass}>
				<ChevronsRight class="size-4 rtl:-scale-x-100" />
			</TransferList.MoveAll>
			<TransferList.MoveAll to="source" class={buttonClass}>
				<ChevronsLeft class="size-4 rtl:-scale-x-100" />
			</TransferList.MoveAll>
			<TransferList.MoveSelected to="source" class={buttonClass}>
				<ChevronLeft class="size-4 rtl:-scale-x-100" />
			</TransferList.MoveSelected>
		</div>

		<div>
			<p id="tl-selected" class={headingClass}>Selected</p>
			<TransferList.Target label="Selected" aria-labelledby="tl-selected" class={listClass}>
				{#snippet children(column: Column)}
					<TransferList.Item item={column} class={itemClass}>
						{column.name}
						<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
					</TransferList.Item>
				{/snippet}
			</TransferList.Target>
		</div>

		<TransferList.Status />
	</TransferList.Root>

	<p class="mt-3 text-sm text-neutral-500 dark:text-neutral-400">
		Tab into a list, then <kbd>↑</kbd> <kbd>↓</kbd> to move the focus ring,
		<kbd>Space</kbd> to select, <kbd>Shift</kbd>+<kbd>↑</kbd> <kbd>↓</kbd> for a range.
	</p>
	<p class="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
		value: [{value.map((key) => `'${key}'`).join(', ')}]
	</p>
</div>

<style>
	/* The rows that just arrived: a quiet background that goes away. */
	@keyframes -global-moved {
		from,
		30% {
			background-color: var(--moved);
		}
	}
</style>
