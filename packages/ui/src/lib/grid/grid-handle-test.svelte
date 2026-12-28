<script lang="ts">
	import { editing } from './edit/index.js';
	import { exporting } from './export/index.js';
	import { grouping } from './group/index.js';
	import { pagination } from './pagination/index.js';
	import { ranges } from './range/index.js';
	import { rowDragging, rowDragHandle } from './row-drag/index.js';
	import { serverRows } from './server/index.js';
	import { multiSort } from './sort/index.js';
	import { transactions } from './transactions/index.js';
	import { Grid, gridFor } from './index.js';

	type Order = { id: number; client: string; total: number };
	let { setup = 'one' }: { setup?: 'one' | 'drag' | 'server' | 'twice' | 'ssr' } = $props();

	const make = (n: number): Order[] =>
		Array.from({ length: n }, (_, i) => ({ id: i, client: `Client ${i}`, total: i }));
	// svelte-ignore state_referenced_locally
	let orders = $state.raw(make(setup === 'drag' ? 3 : 120));
	const grid = gridFor(() => orders, {
		editing,
		pagination,
		sorting: multiSort,
		ranges,
		transactions,
		exporting,
		grouping
	});
	const dragged = gridFor(() => orders, { rowDragging });
	const remote = gridFor(
		serverRows({
			load: async () => ({ rows: make(3), total: 3 })
		})
	);
	const summary = $derived(
		[
			grid.mounted,
			grid.count,
			grid.sort?.column ?? '-',
			grid.selection.size,
			`${grid.pagination.page}/${grid.pagination.pageCount}/${grid.pagination.total}`,
			grid.edit.canUndo,
			grid.hiddenColumns.join() || '-',
			grid.active.key ?? '-',
			grid.expansion.groupBy.join() || '-'
		].join(' ')
	);
	let shown = $state(true);
	let round = $state(0);
	let branch = $state(false);
	// The server has no `window`.
	Object.assign(globalThis, {
		handleTest: {
			grid,
			dragged,
			remote,
			summary: () => summary,
			get orders() {
				return orders;
			},
			set: (count: number) => (orders = make(count)),
			show: (next: boolean) => (shown = next),
			remount: () => round++,
			other: () => (branch = !branch)
		}
	});
</script>

<output data-testid="summary">{summary}</output>
<output data-testid="range">{grid.range.join('-')}</output>
{#if setup === 'one'}
	{#if shown}
		{#key round}
			{#if branch}
				<section>{@render table('Other')}</section>
			{:else}
				{@render table('Orders')}
			{/if}
		{/key}
	{/if}
{:else if setup === 'drag'}
	<Grid
		grid={dragged}
		aria-label="Tasks"
		style="height:200px;width:400px"
		columns={[rowDragHandle(), { accessorKey: 'client', width: 150 }]}
	/>
{:else if setup === 'server'}
	<Grid
		grid={remote}
		aria-label="Remote"
		style="height:200px;width:400px"
		columns={[{ accessorKey: 'client', width: 150 }]}
	/>
{:else if setup === 'twice'}
	{@render table('First')}
	{@render table('Second')}
{:else}
	<Grid {grid} aria-label="Server render" style="height:200px;width:400px" />
{/if}

{#snippet table(label: string)}
	<Grid
		{grid}
		aria-label={label}
		style="height:300px;width:500px"
		selectionMode="multiple"
		rowHeight={30}
		pageSize={50}
		columns={[
			{ accessorKey: 'client', width: 200, sortable: true, edit: true },
			{ accessorKey: 'total', width: 100, sortable: true }
		]}
		onEdit={(edits) => {
			const next = new Map(edits.map((e) => [e.key, { ...e.row, ...e.changes }]));
			orders = orders.map((order) => next.get(order.id) ?? order);
		}}
	/>
{/snippet}
