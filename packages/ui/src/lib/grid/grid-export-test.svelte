<script lang="ts">
	import { exporting, type GridExportDefaults } from './export/index.js';
	import { grouping } from './group/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { menus } from './menu/index.js';
	import { rowPinning } from './pin-rows/index.js';
	import { ranges } from './range/index.js';
	import { rowSpanning } from './row-span/index.js';
	import { defineColumns, Grid, gridFor, groupsFor } from './index.js';

	type Order = {
		id: number;
		country: string;
		client: string;
		total: number;
		share: number;
		date: string;
		paid: boolean;
	};
	let {
		count = 8,
		by = [],
		full = false,
		locale = 'en-US',
		dir,
		exportOptions
	}: {
		count?: number;
		by?: 'country'[];
		/** Header groups, pinned rows, a footer and merged cells. */
		full?: boolean;
		locale?: string;
		dir?: 'rtl';
		exportOptions?: Pick<GridExportDefaults<Order>, 'header'>;
	} = $props();

	const countries = ['Argentina', 'Brazil'];
	const clients = ['Ada', '=1+1', 'Ñandú & <Co>', 'Stark "SA"'];
	const make = (n: number): Order[] =>
		Array.from({ length: n }, (_, i) => ({
			id: i + 1,
			country: countries[Math.floor((i * countries.length) / n)],
			client: clients[i % clients.length],
			total: 1000.5 + i * 10,
			share: i / 100,
			date: `2024-03-${String((i % 28) + 1).padStart(2, '0')}`,
			paid: i % 2 === 0
		}));
	// svelte-ignore state_referenced_locally
	const items = make(count);
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
	const columns = defineColumns(items, [
		{ id: 'pick', kind: 'selection' },
		{ accessorKey: 'country', header: 'Country', sortable: true, rowSpan: true },
		{ accessorKey: 'client', header: 'Client', rowHeader: true, sortable: true },
		{
			accessorKey: 'total',
			header: 'Total',
			align: 'right',
			sortable: true,
			aggregate: 'sum',
			format: (value) => money.format(value)
		},
		{
			accessorKey: 'share',
			header: 'Share',
			format: (value) => `${Math.round(value * 100)}%`
		},
		{
			accessorKey: 'date',
			header: 'Date',
			format: (value) => value.split('-').reverse().join('/')
		},
		{ accessorKey: 'paid', header: 'Paid' },
		{ id: 'actions', header: '' }
	]);
	const grid = gridFor(
		() => items,
		{
			menus,
			exporting,
			ranges,
			grouping,
			headerGroups: (() => full)() ? headerGroups : undefined,
			rowPinning: (() => full)() ? rowPinning : undefined,
			rowSpanning: (() => full)() ? rowSpanning : undefined
		},
		columns
	);
	// svelte-ignore state_referenced_locally
	let groupBy = $state.raw(groupsFor(() => items, by));
	Object.assign(globalThis, {
		exportTest: {
			items,
			grid
		}
	});
</script>

<div style="width: 900px" {dir}>
	<Grid
		style="height: 400px"
		{grid}
		{locale}
		{exportOptions}
		bind:groupBy
		grandTotal="bottom"
		columnGroups={full
			? [{ id: 'money', header: 'Money', columns: ['total', 'share'] }]
			: undefined}
		pinnedTopRows={full
			? [
					{
						id: 0,
						country: 'Goal',
						client: 'Goal',
						total: 5,
						share: 0.5,
						date: '2024-01-31',
						paid: true
					}
				]
			: undefined}
		footer={full ? [{ client: 'Footer', total: 'end' }] : undefined}
		selectionMode="multiple"
		aria-label="Orders"
	/>
</div>
