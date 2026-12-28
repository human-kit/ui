<script lang="ts">
	import { columnMoving } from './column-move/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { menus } from './menu/index.js';
	import {
		columnGroupsFor,
		columnOrderFor,
		columnPinsFor,
		collapsedColumnGroupsFor,
		defineColumns,
		Grid
	} from './index.js';

	let {
		locale = 'en-US',
		grouped = false,
		dir
	}: { locale?: string; grouped?: boolean; dir?: 'rtl' } = $props();
	const rows = [
		{ id: 1, first: 'Ada', last: 'Byron', q1: 10, q2: 20, total: 30 },
		{ id: 2, first: 'Grace', last: 'Hopper', q1: 1, q2: 2, total: 3 }
	];
	const columns = defineColumns(
		() => rows,
		[
			{ accessorKey: 'id', header: 'Id', width: 80, movable: false, pin: 'left' },
			{ accessorKey: 'first', header: 'First', width: 120, sortable: true },
			{ accessorKey: 'last', header: 'Last', width: 120 },
			{ accessorKey: 'q1', header: 'Q1', defaultWidth: 100, resizable: true },
			{ accessorKey: 'q2', header: 'Q2', defaultWidth: 100, resizable: true },
			{ accessorKey: 'total', header: 'Total', width: 100 }
		]
	);
	const groups = columnGroupsFor(() => rows, columns, [
		{ id: 'name', header: 'Name', columns: ['first', { column: 'last', show: 'open' }] },
		{
			id: 'sales',
			header: 'Sales',
			columns: [
				{ column: 'total', show: 'closed' },
				{ id: 'half', header: 'First half', show: 'open', columns: ['q1', 'q2'] }
			]
		}
	]);
	let order = $state.raw(columnOrderFor(() => rows));
	let pins = $state.raw(columnPinsFor(() => rows));
	let collapsed = $state.raw(collapsedColumnGroupsFor(groups));
	Object.assign(globalThis, {
		arrangeTest: {
			get order() {
				return order;
			},
			get pins() {
				return pins;
			},
			get collapsed() {
				return collapsed;
			},
			set collapsed(next) {
				collapsed = next;
			}
		}
	});
</script>

<div {dir}>
	<Grid
		items={rows}
		{columnMoving}
		{menus}
		headerGroups={grouped ? headerGroups : undefined}
		columnGroups={groups}
		bind:columnOrder={order}
		bind:columnPins={pins}
		bind:collapsedColumnGroups={collapsed}
		aria-label="People"
		{locale}
		style="height:300px;width:900px"
		rowHeight={32}
		{columns}
	/>
</div>
