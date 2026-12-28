<script lang="ts">
	import { editing } from './edit/index.js';
	import { filtering } from './filter/index.js';
	import { grouping } from './group/index.js';
	import { menus } from './menu/index.js';
	import { ranges } from './range/index.js';
	import { multiSort as sorting } from './sort/index.js';
	import { columnOrderFor, columnPinsFor, Grid, gridFor } from './index.js';

	let { locale = 'en-US', actions = false }: { locale?: string; actions?: boolean } = $props();
	const orders = [
		{ id: 1, client: 'Ada', total: 30, country: 'Chile' },
		{ id: 2, client: 'Grace', total: 10, country: 'Peru' },
		{ id: 3, client: 'Linus', total: 20, country: 'Chile' }
	];
	const grid = gridFor(() => orders, {
		menus,
		filtering,
		sorting,
		ranges,
		editing,
		grouping
	});
	let order = $state.raw(columnOrderFor(() => orders));
	let pins = $state.raw(columnPinsFor(() => orders));
	const log: string[] = [];
	Object.assign(globalThis, {
		menuTest: {
			grid,
			get order() {
				return order;
			},
			set order(next) {
				order = next;
			},
			get pins() {
				return pins;
			},
			set pins(next) {
				pins = next;
			},
			log
		}
	});
</script>

<Grid
	{grid}
	aria-label="Orders"
	style="width:700px;height:300px"
	{locale}
	bind:columnOrder={order}
	bind:columnPins={pins}
	getKey={(order) => order.id}
	headerMenu={(items, { id }) =>
		id === 'total'
			? [...items, { id: 'mine', label: 'Mine', onAction: () => log.push(id) }]
			: items}
	cellMenu={(items, cell) => [
		...items.filter((item) => item.id !== 'copy-headers'),
		{ id: 'open', label: `Open ${cell.row.client}`, onAction: () => log.push(String(cell.value)) }
	]}
	columns={[
		{ accessorKey: 'client', header: 'Client', width: 200, sortable: true, edit: true },
		{ accessorKey: 'total', header: 'Total', width: 200, sortable: true },
		{ accessorKey: 'country', header: 'Country', width: 200 },
		...(actions ? ([{ id: 'actions', width: 120, menu: false }] as const) : [])
	]}
/>
