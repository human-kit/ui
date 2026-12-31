<script lang="ts">
	import { TransferList } from '@human-kit/ui';
	import Check from '@lucide/svelte/icons/check';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronsLeft from '@lucide/svelte/icons/chevrons-left';
	import ChevronsRight from '@lucide/svelte/icons/chevrons-right';
	import { listRow } from '../../demo-classes.js';

	type Permission = { id: string; name: string };

	const permissions: Permission[] = [
		{ id: 'read', name: 'Read' },
		{ id: 'comment', name: 'Comment' },
		{ id: 'write', name: 'Write' },
		{ id: 'publish', name: 'Publish' },
		{ id: 'admin', name: 'Administer' }
	];

	// Read is granted to everyone and cannot be taken away.
	const disabledKeys = ['read'];

	let value = $state<(string | number)[]>(['read']);

	// See the hero demo: after `outline-none`, a focus ring needs `outline-solid` too.
	const listClass =
		'flex h-44 flex-col gap-0.5 overflow-y-auto border border-neutral-200 p-1 outline-none ' +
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
</script>

<TransferList.Root
	items={permissions}
	bind:value
	{disabledKeys}
	class="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4"
>
	<TransferList.Source label="Available permissions" class={listClass}>
		{#snippet children(permission: Permission)}
			<TransferList.Item item={permission} class={itemClass}>
				{permission.name}
				<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
			</TransferList.Item>
		{/snippet}
	</TransferList.Source>

	<div class="flex flex-col gap-2">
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

	<TransferList.Target label="Granted permissions" class={listClass}>
		{#snippet children(permission: Permission)}
			<TransferList.Item item={permission} class={itemClass}>
				{permission.name}
				<Check class="invisible size-4 shrink-0 group-data-selected:visible" />
			</TransferList.Item>
		{/snippet}
	</TransferList.Target>

	<TransferList.Status />
</TransferList.Root>

<style>
	/* The rows that just arrived: a quiet background that goes away. */
	@keyframes -global-moved {
		from,
		30% {
			background-color: var(--moved);
		}
	}
</style>
