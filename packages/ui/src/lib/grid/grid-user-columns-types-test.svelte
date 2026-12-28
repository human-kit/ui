<!--
	A check of the types of the columns that the user makes and changes, of the find and of the toolbar.
	`pnpm check` reads this file. It does not run. No value has an annotation or a type argument. Each
	wrong use has a directive, and `check` fails when it has no error.
-->
<script lang="ts">
	import { calculatedColumnsFor, calculating } from './calculated/index.js';
	import { duplicating } from './duplicate/index.js';
	import { applyEdits, editing } from './edit/index.js';
	import { filtering } from './filter/index.js';
	import { finding } from './find/index.js';
	import { groupEditing } from './group-edit/index.js';
	import { grouping } from './group/index.js';
	import { headerGroups } from './header-groups/index.js';
	import { menus } from './menu/index.js';
	import { renaming } from './rename/index.js';
	import { showingValues } from './show-as/index.js';
	import { GridToolbar } from './toolbar/index.js';
	import { defineColumns, Grid, gridFor } from './index.js';

	type Order = { id: number; client: string; price: number; units: number | null };
	let { orders }: { orders: Order[] } = $props();

	// A mutable list of the application takes the result of `applyEdits` with no cast.
	let saved = $state.raw([{ id: 1, total: 2 }]);

	const columns = defineColumns(
		() => orders,
		[
			{ accessorKey: 'client', header: 'Client', rename: true },
			{
				accessorKey: 'price',
				header: 'Price',
				edit: true,
				groupEdit: 'proportional',
				showAs: 'percentOfTotal'
			},
			{
				accessorKey: 'units',
				header: 'Units',
				edit: true,
				groupEdit: ({ total, values }) => values.map(() => total / values.length)
			},
			{
				id: 'vat',
				accessor: (order) => order.price * 0.21,
				showAs: { as: 'rank', order: 'ascending' }
			}
		]
	);
	const modules = {
		menus,
		renaming,
		duplicating,
		calculating,
		showingValues,
		groupEditing,
		finding,
		filtering,
		editing,
		grouping,
		headerGroups
	};
	const grid = gridFor(() => orders, modules, columns);
	// The texts of an option that is an object need no `as const`.
	gridFor(() => orders, modules, [
		{ accessorKey: 'price', showAs: { as: 'difference', from: 'first' }, filter: { type: 'set' } }
	]);
	const small = gridFor(() => orders, { filtering });
	const made = calculatedColumnsFor(columns, [
		{ id: 'calc:total', header: 'Total', expression: '[price] * [units]' },
		{ id: 'calc:tax', header: 'Tax', expression: '[calc:total] * 0.21' }
	]);

	function correct() {
		grid.names.rename('price', 'Cost');
		const copy = grid.copies.add('price');
		if (copy) grid.setSort({ column: copy, direction: 'ascending' });
		const id = grid.calculated.add({ header: 'Total', expression: '[price] * [units]' });
		grid.setSort({ column: id, direction: 'ascending' });
		grid.calculated.update(id, { header: 'Sum' });
		grid.shownValues.set('price', 'runningTotal');
		void grid.groupEdit.set('Chile', 'price', 10);
		grid.finder.search('ada');
		grid.finder.next();
		small.filtering.search('ada');
		// @ts-expect-error no column has this id
		grid.names.rename('cost', 'Cost');
		// @ts-expect-error no column has this id
		grid.copies.add('cost');
		// @ts-expect-error no column has this id
		grid.calculated.add({ header: 'No', expression: '[cost] * 2' });
		// @ts-expect-error no column has this id
		grid.shownValues.set('cost', 'rank');
		// @ts-expect-error there is no such way to show values
		grid.shownValues.set('price', 'percentOfNothing');
		// @ts-expect-error the total is a number
		void grid.groupEdit.set('Chile', 'price', '10');
		// @ts-expect-error the module is not there
		small.finder.search('ada');
		// @ts-expect-error the module is not there
		small.names.rename('price', 'Cost');
		// A copy of a copy has the id of a copy of the first column.
		const second = grid.copies.add(copy ?? 'price');
		if (second) grid.copies.remove(second);
		// @ts-expect-error without the module, the grid has no copies
		small.setSort({ column: 'price~1', direction: 'ascending' });
		calculatedColumnsFor(columns, [
			// @ts-expect-error no column has this id
			{ id: 'calc:bad', header: 'Bad', expression: '[cost] * 2' }
		]);
		// @ts-expect-error `rename` needs `renaming`
		gridFor(() => orders, {}, [{ accessorKey: 'client', rename: true }]);
		// @ts-expect-error `showAs` needs `showingValues`
		gridFor(() => orders, {}, [{ accessorKey: 'price', showAs: 'rank' }]);
		// @ts-expect-error `groupEdit` needs `groupEditing`
		gridFor(() => orders, {}, [{ accessorKey: 'price', groupEdit: 'equal' }]);
		defineColumns(
			() => orders,
			// @ts-expect-error only a column of numbers has a total to change
			[{ accessorKey: 'client', groupEdit: 'equal' }]
		);
		// An option that is off needs no module.
		gridFor(() => orders, {}, [{ accessorKey: 'price', showAs: false }]);
	}
</script>

<button onclick={correct}>Check</button>

<Grid
	{grid}
	aria-label="Orders"
	calculatedColumns={made}
	columnNames={{ price: 'Cost' }}
	shownValues={{ price: 'rank', 'calc:total': null }}
	columnCopies={[{ id: 'price~1', of: 'price' }]}
	findText="ada"
/>
<Grid
	{grid}
	aria-label="w1"
	// @ts-expect-error no column has this id
	columnNames={{ cost: 'Cost' }}
/>
<Grid
	{grid}
	aria-label="w2"
	columnCopies={[
		// @ts-expect-error no column has this id
		{ id: 'price~1', of: 'cost' }
	]}
/>
<Grid
	grid={small}
	aria-label="w3"
	columns={[{ accessorKey: 'price' }]}
	// @ts-expect-error `columnNames` needs `renaming`
	columnNames={{ price: 'Cost' }}
/>
<Grid
	grid={small}
	aria-label="w4"
	// @ts-expect-error `findText` needs `finding`
	findText="ada"
/>
<Grid
	items={orders}
	aria-label="w5"
	columns={[
		// @ts-expect-error `rename` in a column needs `renaming`
		{ accessorKey: 'client', rename: true }
	]}
/>

<GridToolbar {grid} items={['history', 'find', 'columns', 'calculated']} />
<GridToolbar grid={small} items={['quickFilter', 'clearFilters']} />
<GridToolbar
	grid={small}
	items={[
		// @ts-expect-error the handle has no module for the export
		'export'
	]}
/>
<GridToolbar
	{grid}
	items={[
		// @ts-expect-error there is no such group of actions
		'exprot'
	]}
/>

<Grid
	items={saved}
	aria-label="Saved"
	{editing}
	onEdit={(edits) => (saved = applyEdits(saved, edits))}
	columns={[{ accessorKey: 'total', edit: true }]}
/>

<Grid
	items={saved}
	aria-label="Wrong"
	{editing}
	onEdit={(edits) => {
		// @ts-expect-error: the edits are of the rows of the grid, not of the orders
		applyEdits(orders, edits);
	}}
	columns={[{ accessorKey: 'total', edit: true }]}
/>
