<script lang="ts">
	import { editing } from './edit/index.js';
	import { exporting } from './export/index.js';
	import { filtering } from './filter/index.js';
	import { GroupPanel } from './group/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { GridPagination, pagination } from './pagination/index.js';
	import { multiSort } from './sort/index.js';
	import { GridStatusBar } from './status-bar/index.js';
	import { fakeServer, orders, parseOrder, type FakeOptions } from './grid-server-fake.js';
	import { serverRows, type ServerSelection } from './server/index.js';
	import { defineColumns, Grid, gridFor } from './index.js';

	let {
		count = 1000,
		groupBy: start = [],
		paged = false,
		locale = 'en-US',
		options = {},
		source = {},
		exports = false,
		pivot,
		headers = false
	}: {
		count?: number;
		groupBy?: ('country' | 'year')[];
		paged?: boolean;
		locale?: string;
		options?: FakeOptions;
		source?: { blockSize?: number; retries?: number; maxBlocks?: number };
		exports?: boolean;
		pivot?: ('country' | 'year')[];
		headers?: boolean;
	} = $props();

	// svelte-ignore state_referenced_locally
	const server = fakeServer(orders(count), options);
	const selections: ServerSelection<number>[] = [];
	// svelte-ignore state_referenced_locally
	const items = serverRows({
		row: parseOrder,
		load: server.load,
		retryDelay: () => 5,
		onSelectionChange: (selection) => selections.push(selection),
		pivot,
		...source
	});
	const columns = defineColumns(items as never as ReturnType<typeof orders>, [
		{ id: 'pick', kind: 'selection' },
		{ accessorKey: 'name', header: 'Name', rowHeader: true, sortable: true, edit: true },
		{
			accessorKey: 'country',
			header: 'Country',
			sortable: true,
			filter: { type: 'set', values: ['Argentina', 'Brazil', 'Chile', 'Peru'] }
		},
		{ accessorKey: 'year', header: 'Year', sortable: true },
		{ accessorKey: 'amount', header: 'Amount', sortable: true, aggregate: 'sum' }
	]);
	const grid = gridFor(
		items,
		{
			filtering,
			headerGroups: (() => headers)() ? headerGroups : undefined,
			sorting: multiSort,
			editing,
			exporting: (() => exports)() ? exporting : undefined,
			pagination: (() => paged)() ? pagination : undefined
		},
		columns
	);
	// svelte-ignore state_referenced_locally
	let groupBy = $state<('country' | 'year')[]>(start);
	let quick = $state('');
	let page = $state(1);
	Object.assign(globalThis, {
		serverTest: {
			server,
			items,
			selections,
			grid,
			get groupBy() {
				return groupBy;
			},
			set groupBy(next) {
				groupBy = next;
			},
			set quick(next: string) {
				quick = next;
			},
			get page() {
				return page;
			}
		}
	});
</script>

{#if groupBy.length}<GroupPanel {grid} />{/if}
<div style="width: 800px">
	<Grid
		style={paged ? 'height: 1700px' : 'height: 400px'}
		{grid}
		{locale}
		selectionMode="multiple"
		quickFilter={quick}
		bind:page
		pageSize={50}
		bind:groupBy
		aria-label="Orders"
		onEdit={(edits) => {
			items.apply({ update: edits.map((e) => ({ ...e.row, ...e.changes })) });
		}}
	/>
</div>
{#if paged}<GridPagination {grid} />{/if}
<GridStatusBar {grid} />
<p data-total>{items.total ?? 'unknown'} {items.selection.mode} {items.selection.keys.length}</p>
