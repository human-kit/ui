<!--
	A check of the types of `<Grid>`. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation on a value of the grid. The second part has one wrong use
	in each block, and `check` fails when a block has no error.
	Where the error is on the name of the grid or of a snippet, the directive must be directly before the
	generated code of that name. That is why it is in the last attribute before it.
-->
<script lang="ts">
	import { defineState } from './data/index.js';
	import { columnMoving } from './column-move/index.js';
	import { detail } from './detail/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { pagination, GridPagination } from './pagination/index.js';
	import { rowPinning } from './pin-rows/index.js';
	import { rowNumbers } from './row-numbers/index.js';
	import { rowSpanning } from './row-span/index.js';
	import { editing } from './edit/index.js';
	import { filtering } from './filter/index.js';
	import { GroupPanel, grouping } from './group/index.js';
	import { ranges } from './range/index.js';
	import { multiSort as sorting } from './sort/index.js';
	import { menus } from './menu/index.js';
	import { sparklineCell, sparklineCellFor } from '../chart/sparkline/index.js';
	import { tree } from './tree/index.js';
	import {
		columnar,
		defineColumn,
		defineColumns,
		expansionFor,
		filterFor,
		Grid,
		gridFor,
		groupsFor,
		keySet,
		rangesFor,
		sortFor,
		sortsFor,
		columnOrderFor,
		columnPinsFor,
		columnGroupsFor,
		collapsedColumnGroupsFor,
		autoColumns,
		cellNotesFor,
		type GridColumn
	} from './index.js';
	import { rowDragging, rowDraggingWith, rowDragGroup, rowDragHandle } from './row-drag/index.js';
	import { cellNotes } from './notes/index.js';
	import { cellTooltips } from './tooltip/index.js';
	import { transactions } from './transactions/index.js';

	type Order = { id: number; client: string; total: number; due: Date | null; note?: string };
	type Line =
		{ kind: 'row'; id: number; total: number } | { kind: 'group'; id: string; title: string };
	let { orders, lines, admin }: { orders: Order[]; lines: Line[]; admin: boolean } = $props();
	let people = $state([{ id: 1, name: 'Ada' as string | null }]);
	let selected = $state.raw(keySet());
	let hidden = $state(['note']);
	const money = new Intl.NumberFormat('en');
	const source = columnar([{ id: 1, price: 3 }], 1);

	const totals = defineColumns(
		() => orders,
		[
			{ accessorKey: 'client', aggregate: 'count' },
			{ accessorKey: 'total', aggregate: 'sum' },
			{ accessorKey: 'due', aggregate: 'max' }
		]
	);
	let groupBy = $state.raw(groupsFor(() => orders, ['client'], totals));
	let expanded = $state.raw(expansionFor(1));
	const grouped = gridFor(() => orders, { grouping, detail, notes: cellNotes }, totals);

	// Columns, header groups, pinned rows and pages. No annotation in the application.
	const bands = columnGroupsFor(() => orders, totals, [
		{ id: 'money', columns: ['total', { column: 'due', show: 'open' }] }
	]);
	let folded = $state.raw(collapsedColumnGroupsFor(bands, ['money']));
	function _folded() {
		// @ts-expect-error no group has this id
		collapsedColumnGroupsFor(bands, ['mony']);
		// @ts-expect-error no group has this id
		folded = ['mony'];
	}
	let pageNumber = $state(1);
	let remarks = $state.raw(cellNotesFor(() => orders));
	function _notes() {
		remarks = [{ row: 1, column: 'client', text: 'x' }];
		// @ts-expect-error no column has this id
		remarks = [{ row: 1, column: 'clint', text: 'x' }];
		grouped.notes.edit(1, 'client');
		// @ts-expect-error no column has this id
		grouped.notes.edit(1, 'clint');
		shown.transactions.push({ update: [orders[0]], remove: [1] });
		// @ts-expect-error not a row of the items
		shown.transactions.push({ update: [{ id: 1 }] });
	}
	const moves = rowDragGroup(() => orders);
	const people2 = rowDragGroup([{ name: 'Ada' }]);
	function _moves() {
		moves.zone({ label: 'x', drop: (rows) => rows[0].total.toFixed() });
		// @ts-expect-error no field has this name
		moves.zone({ label: 'x', drop: (rows) => rows[0].totl });
		rowDraggingWith({ group: moves, canDrop: (move) => move.changes.client !== '' });
	}
	const shown = gridFor(() => orders, {
		columnMoving,
		headerGroups,
		rowPinning,
		rowSpanning,
		pagination,
		transactions
	});
	function _state() {
		const layout = defineState(totals, { columnGroups: bands });
		const { values } = layout.parse(layout.save({ collapsedColumnGroups: folded, pageSize: 20 }));
		folded = values.collapsedColumnGroups ?? folded;
		// @ts-expect-error no group has this id
		layout.save({ collapsedColumnGroups: ['mony'] });
		autoColumns(() => orders, { total: { header: 'Sum' }, note: false });
		// @ts-expect-error no field has this name
		autoColumns(orders, { totl: false });
	}
	function _columns() {
		columnGroupsFor(
			() => orders,
			totals,
			// @ts-expect-error no column has this id
			[{ id: 'x', columns: ['totl'] }]
		);
	}

	function _hierarchy() {
		// The saved state gives the groups and the open state back with their types.
		const layout = defineState(totals);
		const { values } = layout.parse(layout.save({ groups: groupBy, expanded }));
		groupBy = values.groups;
		expanded = values.expanded ?? expanded;
		// A column with no value is not a level, so it does not break the types.
		const all = defineState([
			{ id: 'pick', kind: 'selection' },
			{ accessorKey: 'client' },
			{ id: 'actions' }
		]);
		groupBy = all.parse('').values.groups;
		grouped.expansion.setGroupBy(['client', 'due']);
		grouped.expansion.aggregate(null, 'total');
		const entry = grouped.expansion.at(0);
		if (entry?.kind === 'row') entry.row.client.trim();
		if (entry?.kind === 'group') entry.group.count.toFixed();
		grouped.details.open(1);
		// @ts-expect-error no column has this id
		grouped.expansion.setGroupBy(['clint']);
		// @ts-expect-error only a data entry has a row
		String(grouped.expansion.at(0)?.row);
		// @ts-expect-error no field has this name
		groupsFor(orders, ['clint']);
		// @ts-expect-error a sum of texts
		defineColumns(orders, [{ accessorKey: 'client', aggregate: 'sum' }]);
		// @ts-expect-error an average of dates
		defineColumns(orders, [{ accessorKey: 'due', aggregate: 'avg' }]);
		// @ts-expect-error a sum of a computed text
		defineColumns(orders, [{ id: 'upper', accessor: (o) => o.client, aggregate: 'sum' }]);
		// @ts-expect-error a sum of a computed text
		defineColumn(orders, { id: 'upper', accessor: (o) => o.client, aggregate: 'sum' });
		// Correct: a function of its own, with the types of the values and the rows.
		defineColumns(orders, [
			{ accessorKey: 'total', aggregate: (values, rows) => values[0].toFixed() + rows[0].client }
		]);
		defineColumn(orders, {
			id: 'vat',
			accessor: (o) => o.total * 0.2,
			aggregate: (values) => values[0]?.toFixed()
		});
	}

	const columns = defineColumns(
		() => orders,
		[
			{
				accessorKey: 'total',
				format: (total, order) => `${total.toFixed(2)} ${order.client.trim()}`
			},
			{ id: 'vat', accessor: (order) => order.total * 0.2 },
			{ id: 'actions' }
		]
	);
	const extraColumns = defineColumns(
		() => orders,
		[{ accessorKey: 'client', format: (client) => client.trim() }]
	);
	const annotatedColumns: GridColumn<Order>[] = [{ accessorKey: 'client' }];
	const grid = gridFor(() => orders, { editing, ranges, menus, sorting, filtering }, columns);
	let chosen = $state.raw(rangesFor(() => orders, columns));
	const plain = gridFor(() => orders);
	let sortedBy = $state.raw(sortFor(() => orders, { column: 'client', direction: 'ascending' }));
	let sortedByVat = $state.raw(
		sortFor(() => orders, { column: 'vat', direction: 'ascending' }, columns)
	);

	const series = [{ name: 'a', history: [{ close: 1 }], sales: [1, 2] }];
	const otherRows = (_: unknown, ctx: { row: { other: string } }) => ({
		update: () => ctx.row.other
	});

	let filter = $state.raw(filterFor(() => orders, { field: 'total', op: '>', value: 1 }));
	let computedFilter = $state.raw(
		filterFor(() => orders, { field: 'vat', op: 'between', value: [1, 2] }, columns)
	);

	let sorts = $state.raw(sortsFor(() => orders, [{ column: 'client', direction: 'ascending' }]));
	let _vatSorts = $state.raw(sortsFor(() => orders, [], columns));
	function _sorts() {
		sorts = [{ column: 'total', direction: 'descending' }];
		_vatSorts = [{ column: 'vat', direction: 'ascending' }];
		grid.sorting.add('vat');
		grid.sorting.set([{ column: 'client', direction: 'ascending' }]);
		// @ts-expect-error no column has this id
		grid.sorting.add('nope');
		// @ts-expect-error the rows have no such field
		sorts = [{ column: 'totl', direction: 'ascending' }];
		// @ts-expect-error no such direction
		grid.sorting.add('client', 'up');
	}

	let order = $state.raw(columnOrderFor(() => orders, columns));
	let _pins = $state.raw(columnPinsFor(() => orders));
	function _menus() {
		order = ['vat', 'total'];
		_pins = { client: 'left', due: null };
		grid.menus.openColumn('vat');
		grid.menus.pin('total', 'right');
		// @ts-expect-error no column has this id
		grid.menus.openColumn('nope');
		// @ts-expect-error no column has this id
		order = ['totl'];
		// @ts-expect-error no such side
		_pins = { client: 'top' };
		// @ts-expect-error the rows have no such field
		_pins = { totl: 'left' };
	}

	function _filters() {
		filter = { and: [{ field: 'client', op: 'contains', value: 'a' }, { quick: 'x' }] };
		filter = { not: { field: 'due', op: 'blank' } };
		grid.filtering.set({ field: 'client', op: 'in', value: ['Ada', null] });
		grid.filtering.clear('vat');
		grid.filtering.open('total');
		// @ts-expect-error an operator of text on a number
		filter = { field: 'total', op: 'contains', value: 'a' };
		// @ts-expect-error the rows have no such field
		filter = { field: 'totl', op: '=', value: 1 };
		// @ts-expect-error a number field takes a number
		filter = { field: 'total', op: '=', value: 'a' };
		// @ts-expect-error a computed number takes a number
		computedFilter = { field: 'vat', op: '>', value: 'a' };
		// @ts-expect-error the rows have no such field
		grid.filtering.set({ field: 'totl', op: '=', value: 1 });
		// @ts-expect-error no column has this id
		grid.filtering.clear('totl');
		// @ts-expect-error a number is not a list of values of a text field
		filterFor(orders, { field: 'client', op: 'in', value: [1] });
	}

	function methods() {
		selected.has(1);
		chosen[0]?.anchor.column.toUpperCase();
		grid.ranges.select([{ anchor: { key: 1, column: 'vat' }, focus: { key: 2, column: 'total' } }]);
		grid.ranges.read().map(({ values }) => [values.client?.trim(), values.total?.toFixed()]);
		grid.ranges.summary?.sum.toFixed();
		grid.ranges.copy({ values: 'raw', header: true }).trim();
		grid.ranges.paste('1').then((result) => result.skipped.map((s) => s.column.toUpperCase()));
		grid.ranges.select([
			// @ts-expect-error no column has this id
			{ anchor: { key: 1, column: 'nope' }, focus: { key: 2, column: 'total' } }
		]);
		// @ts-expect-error the rows have no such field
		String(grid.ranges.read()[0].values.clint);
		// @ts-expect-error no such kind of values
		grid.ranges.copy({ values: 'text' });
		// @ts-expect-error a range has ids of the columns
		if (chosen[0]?.focus.column === 'nope') return;
		sortedBy = undefined;
		if (sortedByVat?.column === 'vat') return;
		// @ts-expect-error the rows have no such field
		sortFor(orders, { column: 'totl', direction: 'ascending' });
		grid.setSort({ column: 'vat', direction: 'ascending' });
		grid.toggleSort('client');
		grid.setHiddenColumns(['actions']);
		grid.setColumnWidth('total', 90);
		grid.focusRow(1, 'client');
		grid.edit.start(1, 'total');
		grid.edit.changes[0]?.changes.client?.trim();
		// @ts-expect-error no column has this id
		grid.edit.start(1, 'nope');
		grid.rowByKey(1)?.client.trim();
		grid.selectedRows.map((order) => order.total.toFixed());
		plain.focusRow(1, 'client');
		const hit = grid.locate(null);
		if (hit?.part === 'cell') hit.row.client.trim();

		// @ts-expect-error no column has this id
		grid.setSort({ column: 'totl', direction: 'ascending' });
		// @ts-expect-error no column has this id
		grid.focusRow(1, 'nope');
		// @ts-expect-error the rows have no such field
		String(grid.rowByKey(1)?.clint);
		// @ts-expect-error no column has this id
		grid.setHiddenColumns(['totl']);
	}
</script>

{#snippet label()}x{/snippet}
{#snippet total_cell({ value }: { value: number })}{value}{/snippet}

<button onclick={methods}>methods</button>

<!-- Correct: columns from `defineColumns`, with a snippet for each of them. -->
<Grid {grid} bind:selectedKeys={selected} aria-label="a">
	{#snippet cell_total({ value, row })}{value.toFixed()} {row.client.trim()}{/snippet}
	{#snippet cell_actions({ row })}{row.client.trim()}{/snippet}
	{#snippet cell_vat({ value })}{String(value)}{/snippet}
	{#snippet header_total({ column, id })}{column.id} {id}{/snippet}
</Grid>

<!-- Correct: columns in the markup, null and optional fields, a computed column, each `*Events` prop. -->
<Grid
	grid={plain}
	aria-label="b"
	columns={[
		{ accessorKey: 'client', header: 'Client', format: (client) => client.trim(), rowHeader: true },
		{ accessorKey: 'due', format: (due, order) => (due ? due.toISOString() : order.client) },
		{ accessorKey: 'note', format: (note) => note?.trim() ?? '' },
		{ id: 'total', sortable: true, format: (total) => total.toFixed() },
		{ accessorKey: 'total', id: 'gross', format: (total) => total.toFixed() },
		{ id: 'pick', kind: 'selection', width: 40 },
		{
			id: 'sum',
			accessor: (order) => order.total + 1,
			format: (sum) => String(sum),
			sortValue: (order) => order.total,
			colSpan: (order) => (order.total > 1 ? 2 : 1)
		}
	]}
	rowClass={(order) => order.client}
	rowAttributes={(order) => ({ 'data-client': order.client })}
	cellAttributes={(cell) => ({ title: cell.id === 'client' ? cell.value.trim() : cell.row.client })}
	rowEvents={{
		oncontextmenu: (order, event) => {
			order.client.trim();
			event.preventDefault();
		}
	}}
	cellEvents={{
		onclick: ({ row, column, value, id }, event) => {
			if (id === 'total') value.toFixed();
			row.client.trim();
			column.id.trim();
			event.clientX.toFixed();
		}
	}}
	headerEvents={{ onclick: ({ column, id }) => `${column.id} ${id.trim()}` }}
	footerEvents={{ onclick: ({ id, index }) => id.trim() + index.toFixed() }}
	footer={[{ client: 'Sum', sum: '1' }]}
	defaultSortDescriptor={{ column: 'gross', direction: 'ascending' }}
	onSortChange={(sort) => sort?.column === 'sum'}
	onHiddenColumnsChange={(ids) => ids.includes('gross')}
	onRowAction={(_, order) => order.client.trim()}
	isRowDisabled={(order) => order.total > 1}
	rowTextValue={(order) => order.client}
	getKey={(order) => order.id}
/>

<!-- Correct: the variables for `bind:`. -->
<Grid
	items={orders}
	aria-label="f"
	bind:sortDescriptor={sortedBy}
	bind:selectedKeys={selected}
	bind:hiddenColumns={hidden}
	columns={[{ accessorKey: 'client' }, { accessorKey: 'note' }]}
/>

<!-- Correct: `$state` items. -->
<Grid
	items={people}
	aria-labelledby="title"
	columns={[{ accessorKey: 'name', format: (name) => name?.trim() ?? '' }]}
/>

<!-- Correct: a list with sections. `section` gets the section rows, and the other props get the other rows. -->
<Grid
	items={lines}
	aria-label="c"
	isSection={(line) => line.kind === 'group'}
	columns={[{ accessorKey: 'total', format: (total) => total.toFixed() }]}
	rowClass={(line) => String(line.id)}
	sectionText={(group) => group.title}
	sectionEvents={{ onclick: ({ row }) => row.title.trim() }}
	rowEvents={{ onclick: (line) => line.total.toFixed() }}
	onSectionAction={(_, group) => group.title.trim()}
>
	{#snippet section({ row })}{row.title.trim()}{/snippet}
	{#snippet cell_total({ value, row })}{value.toFixed()} {row.total.toFixed()}{/snippet}
</Grid>

<!-- Correct: a `Source`. -->
<Grid
	items={source}
	aria-label="d"
	columns={[{ accessorKey: 'price', format: (p) => p.toFixed() }]}
>
	{#snippet cell_price({ value })}{value.toFixed()}{/snippet}
</Grid>

<!-- Correct: a snippet with its own types, and columns that depend on a condition. -->
<Grid
	items={orders}
	aria-label="e"
	columns={[
		{ accessorKey: 'total', renderCell: total_cell },
		...(admin ? [{ id: 'admin', header: 'Admin' }] : [])
	]}
>
	{#snippet cell_admin({ row })}{row.client.trim()}{/snippet}
</Grid>

<!-- Correct: the value of a column with a different `id`, and of a calculated column. -->
<Grid
	items={orders}
	aria-label="g"
	columns={[
		{ accessorKey: 'total', id: 'gross' },
		{ id: 'vat', accessor: (order) => order.total * 0.2 },
		defineColumn(orders, {
			id: 'label',
			accessor: (order) => order.client,
			format: (label, order) => label.trim() + order.total.toFixed()
		})
	]}
	cellEvents={{
		onclick: (cell) => {
			if (cell.id === 'gross') cell.value.toFixed();
			if (cell.id === 'vat') cell.value.toFixed();
			if (cell.id === 'label') cell.value.trim();
		}
	}}
>
	{#snippet cell_gross({ value })}{value.toFixed()}{/snippet}
	{#snippet cell_vat({ value })}{value.toFixed()}{/snippet}
	{#snippet cell_label({ value })}{value.trim()}{/snippet}
</Grid>

<!-- Correct: a list with sections. Each function of a row gets the body rows. -->
<Grid
	items={lines}
	aria-label="h"
	isSection={(line) => line.kind === 'group'}
	columns={[{ accessorKey: 'total', format: (total) => total.toFixed() }]}
	rowClass={(line) => line.total.toFixed()}
	rowAttributes={(line) => ({ 'data-total': line.total })}
	rowTextValue={(line) => line.total.toFixed()}
	isRowDisabled={(line) => line.total > 1}
	onRowAction={(_, line) => line.total.toFixed()}
	cellEvents={{ onclick: ({ row }) => row.total.toFixed() }}
/>

<!-- Correct: columns that depend on a condition keep their types. -->
<Grid
	items={orders}
	aria-label="i"
	columns={[{ accessorKey: 'total' }, ...(admin ? extraColumns : [])]}
>
	{#snippet cell_total({ value })}{value.toFixed()}{/snippet}
	{#snippet cell_client({ value })}{value.trim()}{/snippet}
</Grid>

<!-- Correct: filters, with a model that the application holds and a filter of its own. -->
<Grid
	items={orders}
	aria-label="f1"
	{filtering}
	bind:filter
	externalFilter={(order) => order.total > 0}
	onFilterChange={(model) => model}
	columns={[
		{ accessorKey: 'client', filter: { type: 'set', values: ['Ada'] } },
		{ accessorKey: 'total', filter: { operators: ['=', 'between'] } },
		{ accessorKey: 'due', filter: 'date' },
		{ accessorKey: 'note', filter: false },
		{ id: 'actions', filter: true }
	]}
>
	{#snippet filter_client({ value, set, close })}
		<button
			onclick={() => {
				set({ op: 'startsWith', value: 'A' });
				close();
			}}>{value ? 'on' : 'off'}</button
		>
	{/snippet}
	{#snippet filter_total({ set, id })}
		<button onclick={() => set({ op: '>', value: 1 })}>{id}</button>
	{/snippet}
	{#snippet filter_actions({ close })}<button onclick={close}>x</button>{/snippet}
</Grid>
<Grid items={orders} {columns} aria-label="f2" {filtering} bind:filter={computedFilter} />

<!-- Correct: renderers with no component, with a series of the rows. -->
<Grid
	items={series}
	aria-label="s1"
	columns={[
		{ accessorKey: 'sales', cell: sparklineCell({ type: 'area' }) },
		{ accessorKey: 'history', cell: sparklineCellFor(series, 'history', { y: 'close' }) },
		{
			id: 'trend',
			cell: sparklineCellFor(series, 'history', { y: 'close', name: (row) => row.name })
		},
		{
			accessorKey: 'name',
			cell: (element, { value, row }) => {
				element.append(value.trim() + row.sales.length.toFixed());
				return { update: (next) => next.value.trim() };
			}
		}
	]}
/>

<!-- Wrong: a renderer for rows with a field that these rows do not have. -->
<Grid
	items={series}
	aria-label="s2"
	columns={[
		// @ts-expect-error the rows of the renderer are not these rows
		{ accessorKey: 'name', cell: otherRows }
	]}
/>

<!-- Correct: a sort by many columns. -->
<Grid items={orders} aria-label="auto" />
<Grid
	items={orders}
	aria-label="x1"
	notes={cellNotes}
	tooltips={cellTooltips}
	bind:cellNotes={remarks}
	columns={[{ accessorKey: 'client', tooltip: (row) => row.client.trim(), flash: false }]}
>
	{#snippet cellTooltip({ row, column })}
		{row.total.toFixed()}
		{column === 'client' ? '' : column}
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="x2"
	columns={[
		// @ts-expect-error no field has this name
		{ accessorKey: 'total', tooltip: (row) => row.totl }
	]}
/>
<Grid
	items={orders}
	aria-label="m1"
	{sorting}
	bind:sortDescriptors={sorts}
	onSortDescriptorsChange={(list) => list[0]?.column === 'client'}
	columns={[{ accessorKey: 'client', sortable: true }, { accessorKey: 'total' }]}
/>
<Grid
	items={orders}
	aria-label="m2"
	{sorting}
	columns={[{ accessorKey: 'client' }]}
	defaultSortDescriptors={[
		// @ts-expect-error no column has this id
		{ column: 'totl', direction: 'ascending' }
	]}
/>

<!-- Correct: menus with items of the application. -->
<Grid
	items={orders}
	aria-label="mn1"
	{menus}
	{columns}
	bind:columnOrder={order}
	defaultColumnPins={{ vat: 'right' }}
	headerMenu={(items, { id }) => [
		...items.filter((item) => item.id !== 'hide'),
		{ id: 'mine', label: id === 'vat' ? 'a' : 'b', onAction: () => {} }
	]}
	cellMenu={(items, cell) =>
		cell.id === 'total'
			? [...items, { id: 'total', label: cell.value.toFixed() + cell.row.client }]
			: items}
/>

<!-- Wrong: the menus. -->
<Grid
	items={orders}
	aria-label="mn2"
	{menus}
	columns={[{ accessorKey: 'total' }]}
	cellMenu={(items, cell) => {
		// @ts-expect-error a number has no `trim`
		cell.value.trim();
		return items;
	}}
/>
<Grid
	items={orders}
	aria-label="mn3"
	{menus}
	columns={[{ accessorKey: 'total' }]}
	headerMenu={(items, header) => {
		// @ts-expect-error no column has this id
		if (header.id === 'totl') return [];
		return items;
	}}
/>

<!-- Wrong: the filters. -->
<Grid
	items={orders}
	aria-label="f3"
	{filtering}
	columns={[
		// @ts-expect-error a number has no filter of text
		{ accessorKey: 'total', filter: 'text' }
	]}
/>
<Grid
	items={orders}
	aria-label="f4"
	{filtering}
	columns={[
		// @ts-expect-error an operator of text on a number
		{ accessorKey: 'total', filter: { operators: ['contains'] } }
	]}
/>
<Grid
	items={orders}
	aria-label="f5"
	{filtering}
	columns={[
		{ accessorKey: 'total' }
		// @ts-expect-error the rows have no such field
	]}
	defaultFilter={{
		field: 'totl',
		op: '=',
		value: 1
	}}
/>
<Grid items={orders} aria-label="f6" {filtering} columns={[{ accessorKey: 'total' }]}>
	{#snippet filter_total({ set })}
		<button
			onclick={() => {
				// @ts-expect-error a number field takes a number
				set({ op: '=', value: 'a' });
			}}>x</button
		>
	{/snippet}
</Grid>

<!-- Wrong: each block has one error. -->
<Grid
	items={orders}
	aria-label="1"
	columns={[
		// @ts-expect-error the rows have no such field
		{ accessorKey: 'totl' }
	]}
/>
<Grid
	items={orders}
	aria-label="2"
	columns={[
		// @ts-expect-error a number has no `trim`
		{ accessorKey: 'total', format: (total) => total.trim() }
	]}
/>
<Grid
	items={orders}
	aria-label="3"
	columns={[
		// @ts-expect-error an id that is a field has the type of the field
		{ id: 'client', format: (client) => client.toFixed() }
	]}
/>
<Grid
	items={orders}
	aria-label="4"
	columns={[
		// @ts-expect-error the rows have no such field
		{ id: 'sum', accessor: (order) => order.totl }
	]}
/>
<Grid
	items={orders}
	aria-label="5"
	columns={[
		// @ts-expect-error no such property of a column
		{ accessorKey: 'client', formt: 1 }
	]}
/>
<Grid items={orders} aria-label="6" columns={[{ accessorKey: 'client' }]}>
	{#snippet cell_client({ value })}
		{(() => {
			// @ts-expect-error a text has no `toFixed`
			return value.toFixed();
		})()}
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="7"
	columns={[
		{ accessorKey: 'client' }
		// @ts-expect-error no column has this id
	]}
>
	{#snippet cell_clint({ row })}{row.id}{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="8"
	columns={[
		{ accessorKey: 'client' }
		// @ts-expect-error no column has this id
	]}
	header_clint={label}
/>
<Grid
	items={orders}
	aria-label="9"
	columns={[{ accessorKey: 'client' }]}
	cellEvents={{
		// @ts-expect-error without a check of the column, the value has no one type
		onclick: ({ value }) => value.toFixed()
	}}
/>
<Grid
	items={orders}
	aria-label="10"
	columns={[{ accessorKey: 'client' }]}
	footer={[
		// @ts-expect-error no column has this id
		{ totl: '' }
	]}
/>
<Grid
	items={orders}
	aria-label="11"
	columns={[{ accessorKey: 'client' }]}
	defaultSortDescriptor={{
		// @ts-expect-error no column has this id
		column: 'totl',
		direction: 'ascending'
	}}
/>
{/* @ts-expect-error a grid needs `aria-label` or `aria-labelledby` */ null}
<Grid items={orders} columns={[{ accessorKey: 'client' }]} />
<Grid
	items={orders}
	aria-label="12"
	columns={[{ accessorKey: 'client' }]}
	rowEvents={{
		// @ts-expect-error the name of the attribute is `onclick`
		onClick: () => {}
	}}
/>
<Grid
	items={orders}
	aria-label="13"
	columns={[{ accessorKey: 'client' }]}
	rowEvents={{
		// @ts-expect-error the rows have no such field
		onclick: (order) => order.clint
	}}
/>
<Grid
	items={lines}
	aria-label="14"
	isSection={(line) => line.kind === 'group'}
	columns={[{ accessorKey: 'total' }]}
>
	{#snippet section({ row })}
		{(() => {
			// @ts-expect-error a section row has no `total`
			return row.total;
		})()}
	{/snippet}
</Grid>
<Grid
	items={lines}
	aria-label="15"
	isSection={(line) => line.kind === 'group'}
	columns={[{ accessorKey: 'total' }]}
	rowEvents={{
		// @ts-expect-error a body row has no `title`
		onclick: (line) => line.title
	}}
/>
<Grid
	items={orders}
	aria-label="16"
	columns={[{ accessorKey: 'client' }]}
	onRowAction={(_, order) =>
		// @ts-expect-error the rows have no such field
		order.clint}
/>
<Grid
	items={orders}
	aria-label="17"
	columns={[{ accessorKey: 'client' }]}
	onHiddenColumnsChange={(ids) =>
		// @ts-expect-error no column has this id
		ids.includes('totl')}
/>
<Grid
	items={source}
	aria-label="18"
	columns={[
		// @ts-expect-error the source has no such field
		{ accessorKey: 'prize' }
	]}
/>
<Grid items={orders} aria-label="19" columns={[{ accessorKey: 'total', id: 'gross' }]}>
	{#snippet cell_gross({ value })}
		{(() => {
			// @ts-expect-error the column shows `total`, a number
			return value.trim();
		})()}
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="20"
	columns={[{ id: 'vat', accessor: (order) => order.total * 0.2 }]}
>
	{#snippet cell_vat({ value })}
		{(() => {
			// @ts-expect-error `accessor` returns a number
			return value.trim();
		})()}
	{/snippet}
</Grid>
<Grid items={orders} aria-label="21" columns={annotatedColumns}>
	{#snippet cell_client({ value })}
		{(() => {
			// @ts-expect-error an annotation removes the types of the values
			return value.trim();
		})()}
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="22"
	columns={[
		{ accessorKey: 'client' },
		defineColumn(orders, {
			id: 'vat',
			accessor: (order) => order.total,
			// @ts-expect-error `accessor` returns a number
			format: (vat) => vat.trim()
		})
	]}
/>

<!-- Edits: the types of each option, snippet and change come from the items. -->
<Grid
	items={orders}
	aria-label="Edits"
	{editing}
	columns={[
		{ accessorKey: 'client', edit: { multiline: true, validate: (name) => name.trim() !== '' } },
		{
			accessorKey: 'total',
			edit: { min: 0, when: (order) => order.client !== '', validate: (total) => total > 0 }
		},
		{ accessorKey: 'due', edit: true },
		{ accessorKey: 'note', edit: { options: ['a', { value: 'b', label: 'B' }] } },
		{ id: 'vat', accessor: (order) => order.total * 0.2 }
	]}
	onEdit={(edits) =>
		edits.forEach((edit) => edit.row.client.trim() + edit.changes.total?.toFixed())}
	onStage={(edits) => edits[0]?.changes.client?.trim()}
>
	{#snippet edit_total({ value, row, set, commit })}
		<input
			value={value.toFixed()}
			aria-label={row.client}
			oninput={(event) => set(Number(event.currentTarget.value))}
			onblur={commit}
		/>
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="23"
	{editing}
	columns={[
		// @ts-expect-error a computed column has no field to change
		{ id: 'vat', accessor: (order) => order.total, edit: true }
	]}
/>
<Grid
	items={orders}
	aria-label="24"
	{editing}
	columns={[
		// @ts-expect-error `min` of a number field is a number
		{ accessorKey: 'total', edit: { min: 'a' } }
	]}
/>
<Grid items={orders} aria-label="25" {editing} columns={[{ accessorKey: 'total', edit: true }]}>
	{#snippet edit_total({ set })}
		{(() => {
			// @ts-expect-error the field is a number
			return set('12');
		})()}
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="26"
	{editing}
	columns={[{ accessorKey: 'total', edit: true }]}
	onEdit={(edits) =>
		// @ts-expect-error the rows have no such field
		edits[0].changes.totl}
/>

<!-- Cell ranges: the ids of the columns come from the items and the columns. -->
<Grid
	{grid}
	aria-label="Ranges"
	bind:selectedRanges={chosen}
	onCellSelectionChange={(next) => next[0]?.anchor.column.toUpperCase()}
	defaultSelectedRanges={[
		{ anchor: { key: 1, column: 'vat' }, focus: { key: 1, column: 'total' } }
	]}
>
	{#snippet rangeStatus({ sum, avg })}{sum.toFixed()} {avg?.toFixed()}{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="27"
	{ranges}
	columns={[{ accessorKey: 'total' }]}
	onCellSelectionChange={(next) =>
		// @ts-expect-error no column has this id
		next[0]?.anchor.column === 'nope'}
/>
<Grid items={orders} aria-label="28" {ranges} columns={[{ accessorKey: 'total' }]}>
	{#snippet rangeStatus(summary)}
		{(() => {
			// @ts-expect-error the totals have no such name
			return summary.total;
		})()}
	{/snippet}
</Grid>

<!-- Groups, totals and their snippets. -->
<GroupPanel grid={grouped} />
<Grid
	grid={grouped}
	aria-label="29"
	bind:groupBy
	bind:expanded
	onGroupByChange={(ids) => ids.includes('due')}
	onDetailKeysChange={(keys) => keys.has(1)}
	groupSort={(a, b) => a.count - b.count}
	groupValues={{ client: ['Acme'], total: [1, 2] }}
	hasDetail={(order) => order.total > 0}
	onRowAction={(_, order) => order.client.trim()}
>
	{#snippet cell_total({ value, row })}{value.toFixed()} {row.client.trim()}{/snippet}
	{#snippet aggregate_total({ value, group })}{value.toFixed()} {group?.count.toFixed()}{/snippet}
	{#snippet aggregate_client({ value })}{value.toFixed()}{/snippet}
	{#snippet aggregate_due({ value })}{value?.getTime()}{/snippet}
	{#snippet group({ group, toggle })}
		{#if group.field === 'total'}{group.value?.toFixed()}{/if}
		{#if group.field === 'client'}{group.value?.trim()}{/if}
		<button onclick={toggle}>x</button>
	{/snippet}
	{#snippet rowDetail({ row, close })}<button onclick={close}>{row.client.trim()}</button>{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="29b"
	{grouping}
	groupBy={['client']}
	groupValues={{
		// A field with no column, as in `groupBy`.
		total: [0.2],
		// @ts-expect-error the values of the client are texts
		client: [1]
	}}
	columns={[
		{ accessorKey: 'client' },
		defineColumn(orders, {
			id: 'vat',
			accessor: (order) => order.total * 0.2,
			filter: 'number',
			cell: (_, { row, value }) => ({
				update: () => row.client.trim() + value.toFixed(),
				destroy: () => {}
			})
		}),
		defineColumn(orders, {
			id: 'net',
			accessor: (order) => order.total,
			format: (net) => money.format(net)
		}),
		defineColumn(orders, {
			id: 'short',
			accessor: (order) => order.client.slice(1),
			// @ts-expect-error a text has no filter of numbers
			filter: 'number',
			// A `cell` that needs fewer fields keeps the type of the row.
			cell: (_: HTMLElement, { row }: { row: { id: number } }) => ({
				update: () => row.id.toFixed(),
				destroy: () => {}
			})
		})
	]}
/>
<Grid
	items={orders}
	aria-label="29c"
	{grouping}
	// @ts-expect-error no such column
	groupValues={{ clint: ['Acme'] }}
	columns={[{ accessorKey: 'client' }]}
/>
<Grid
	items={orders}
	aria-label="30"
	{grouping}
	groupBy={['client', 'total']}
	columns={[
		{ accessorKey: 'client' },
		{ accessorKey: 'total', aggregate: 'avg' },
		{ id: 'vat', accessor: (order) => order.total * 0.2, aggregate: 'sum' }
	]}
>
	{#snippet aggregate_total({ value })}{value?.toFixed()}{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="31"
	{grouping}
	columns={[{ accessorKey: 'total' }]}
	groupBy={[
		// @ts-expect-error the rows have no such field
		'totl'
	]}
/>
<Grid
	items={orders}
	aria-label="32"
	columns={[
		// @ts-expect-error a text has no sum
		{ accessorKey: 'client', aggregate: 'sum' }
	]}
/>
<Grid
	items={orders}
	aria-label="33"
	{grouping}
	columns={[{ accessorKey: 'total', aggregate: 'avg' }]}
>
	{#snippet aggregate_total({ value })}
		{(() => {
			// @ts-expect-error an average can be empty
			return value.toFixed();
		})()}
	{/snippet}
</Grid>
<Grid
	items={orders}
	aria-label="34"
	{grouping}
	groupBy={['client']}
	columns={[{ accessorKey: 'client' }]}
>
	{#snippet group({ group })}
		{(() => {
			// @ts-expect-error a group of clients has a text
			return group.value?.toFixed();
		})()}
	{/snippet}
</Grid>

<!-- Trees. -->
<Grid
	items={lines}
	aria-label="35"
	{tree}
	getPath={(line) => [String(line.id)]}
	columns={[{ accessorKey: 'id' }]}
/>
<Grid
	items={orders}
	aria-label="36"
	{tree}
	parentKey="note"
	getChildren={(order) => (order.total ? orders : undefined)}
	loadChildren={async (order) => orders.filter((o) => o.id > order.id)}
	hasChildren={(order) => order.total > 1}
	columns={[{ accessorKey: 'client' }]}
/>
<Grid
	items={orders}
	aria-label="37"
	{tree}
	columns={[{ accessorKey: 'client' }]}
	getChildren={(order) =>
		// @ts-expect-error the rows have no such field
		order.kids}
/>
<Grid
	items={orders}
	aria-label="38"
	{tree}
	columns={[
		{ accessorKey: 'client' }
		// @ts-expect-error a date is not the id of a row
	]}
	parentKey="due"
/>

<!-- Column moves, header groups, pinned rows, row spans and pages. -->
<Grid
	grid={shown}
	bind:page={pageNumber}
	bind:collapsedColumnGroups={folded}
	aria-label="g1"
	pageSize="auto"
	columnGroups={bands}
	pinnedTopRows={orders.slice(0, 1)}
	columns={[
		rowNumbers(),
		{ accessorKey: 'client', movable: false, rowSpan: true },
		{ accessorKey: 'total', rowSpan: (row, previous) => row.total === previous.total },
		{ accessorKey: 'due' }
	]}
/>
<GridPagination grid={shown} pageSizes={[10, 'auto']} />
<Grid
	items={orders}
	aria-label="m1"
	{rowDragging}
	columns={[rowDragHandle(), { accessorKey: 'client' }]}
	onRowMove={(move) => {
		move.rows[0].client.trim();
		move.items?.[0].total.toFixed();
		// @ts-expect-error no field has this name
		String(move.target?.clint);
	}}
/>
<Grid
	items={orders}
	aria-label="m2"
	rowDragging={rowDraggingWith({ group: moves })}
	columns={[rowDragHandle(), { accessorKey: 'client' }]}
/>
<Grid
	items={orders}
	aria-label="m3"
	// @ts-expect-error a group of rows of a different type
	rowDragging={rowDraggingWith({ group: people2 })}
	columns={[{ accessorKey: 'client' }]}
/>
<Grid
	items={orders}
	aria-label="g5"
	{headerGroups}
	columns={[{ accessorKey: 'client' }, { accessorKey: 'total' }]}
	columnGroups={[{ id: 'who', columns: ['client', { id: 'sums', columns: ['total'] }] }]}
	defaultCollapsedColumnGroups={['who', 'sums']}
	onCollapsedColumnGroupsChange={(ids) => ids.includes('sums')}
/>
<Grid
	items={orders}
	aria-label="g6"
	{headerGroups}
	columns={[{ accessorKey: 'client' }]}
	columnGroups={[{ id: 'who', columns: ['client'] }]}
	defaultCollapsedColumnGroups={[
		// @ts-expect-error no group has this id
		'whom'
	]}
/>
<Grid
	items={orders}
	aria-label="g2"
	{headerGroups}
	columns={[{ accessorKey: 'client' }]}
	columnGroups={[
		// @ts-expect-error no column has this id
		{ id: 'x', columns: ['clent'] }
	]}
/>
<Grid
	items={orders}
	aria-label="g3"
	{rowPinning}
	columns={[{ accessorKey: 'client' }]}
	pinnedTopRows={[
		// @ts-expect-error a pinned row has the type of the items
		{ id: 1 }
	]}
/>
<Grid
	items={orders}
	aria-label="g4"
	{rowSpanning}
	columns={[
		{
			accessorKey: 'client',
			// @ts-expect-error the rows have no such field
			rowSpan: (row) => row.city === ''
		}
	]}
/>
<Grid
	items={orders}
	aria-label="g5"
	{pagination}
	columns={[{ accessorKey: 'client' }]}
	// @ts-expect-error a page size is a number or 'auto'
	pageSize="all"
/>
