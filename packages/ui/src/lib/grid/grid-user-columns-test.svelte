<script lang="ts">
	import { calculatedColumnsFor, calculating } from './calculated/index.js';
	import { duplicating } from './duplicate/index.js';
	import { editing } from './edit/index.js';
	import { exporting } from './export/index.js';
	import { filtering } from './filter/index.js';
	import { finding } from './find/index.js';
	import { groupEditing } from './group-edit/index.js';
	import { grouping } from './group/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { menus } from './menu/index.js';
	import { pagination } from './pagination/index.js';
	import { renaming } from './rename/index.js';
	import { showingValues } from './show-as/index.js';
	import { multiSort as sorting } from './sort/index.js';
	import { GridToolbar } from './toolbar/index.js';
	import { columnGroupsFor, defineColumns, Grid, gridFor, type Edit } from './index.js';

	type Order = { id: number; client: string; country: string; price: number; units: number };
	let {
		locale = 'en-US',
		paged = false,
		grouped = false,
		bar = false,
		display = 'column'
	}: {
		locale?: string;
		paged?: boolean;
		grouped?: boolean;
		bar?: boolean;
		display?: 'column' | 'rows';
	} = $props();

	let orders: Order[] = $state.raw([
		{ id: 1, client: 'Ada', country: 'Chile', price: 10, units: 3 },
		{ id: 2, client: 'Grace', country: 'Peru', price: 20, units: 1 },
		{ id: 3, client: 'Linus', country: 'Chile', price: 30, units: 2 },
		{ id: 4, client: 'Alan', country: 'Peru', price: 40, units: 4 }
	]);
	const columns = defineColumns(
		() => orders,
		[
			{ accessorKey: 'client', header: 'Client', width: 130, rename: true, sortable: true },
			{
				accessorKey: 'country',
				header: 'Country',
				width: 120,
				groupable: true,
				edit: true,
				groupEdit: 'rename'
			},
			{
				accessorKey: 'price',
				header: 'Price',
				width: 130,
				aggregate: 'sum',
				rename: true,
				sortable: true,
				edit: true,
				groupEdit: 'proportional'
			},
			{
				accessorKey: 'units',
				header: 'Units',
				width: 120,
				aggregate: 'sum',
				edit: true,
				groupEdit: 'equal'
			}
		]
	);
	const groups = columnGroupsFor(() => orders, columns, [
		{ id: 'amounts', header: 'Amounts', rename: true, columns: ['price', 'units'] }
	]);
	const modules = {
		menus,
		renaming,
		duplicating,
		calculating,
		showingValues,
		groupEditing,
		finding,
		filtering,
		sorting,
		editing,
		exporting,
		grouping,
		headerGroups
	};
	const grid = gridFor(() => orders, modules, columns);
	const pages = gridFor(() => orders, { ...modules, pagination }, columns);
	let names = $state.raw({});
	let copies = $state.raw([]);
	let calculated = $state.raw(calculatedColumnsFor(columns, []));
	let shown = $state.raw({});
	let found = $state('');
	const log: string[] = [];
	Object.assign(globalThis, {
		userColumnsTest: {
			get grid() {
				return paged ? pages : grid;
			},
			get names() {
				return names;
			},
			set names(next) {
				names = next;
			},
			get copies() {
				return copies;
			},
			get calculated() {
				return calculated;
			},
			get shown() {
				return shown;
			},
			get found() {
				return found;
			},
			get orders() {
				return orders;
			},
			log
		}
	});
	const edited = (edits: Edit<Order>[]) => {
		log.push(edits.map((e) => `${String(e.key)}:${JSON.stringify(e.changes)}`).join(' '));
		orders = orders.map((order) => {
			const mine = edits.filter((e) => e.key === order.id);
			return Object.assign({ ...order }, ...mine.map((e) => e.changes));
		});
	};
</script>

{#if paged}
	<Grid
		grid={pages}
		aria-label="Pages"
		style="width:700px;height:300px"
		getKey={(order) => order.id}
		defaultPageSize={2}
		{locale}
	/>
{:else}
	{#if bar}
		<GridToolbar {grid} {locale}>
			<button type="button" onclick={() => log.push('mine')}>Mine</button>
		</GridToolbar>
	{/if}
	<Grid
		{grid}
		aria-label="Orders"
		style="width:760px;height:320px"
		columnGroups={groups}
		getKey={(order) => order.id}
		defaultGroupBy={grouped ? ['country'] : []}
		groupDisplay={display}
		{locale}
		bind:columnNames={names}
		bind:columnCopies={copies}
		bind:calculatedColumns={calculated}
		bind:shownValues={shown}
		bind:findText={found}
		onEdit={edited}
	/>
{/if}
