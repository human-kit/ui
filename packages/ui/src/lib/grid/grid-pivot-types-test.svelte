<!--
	A check of the types of the pivot. `pnpm check` reads this file. It does not run.
	The first part has correct uses, and no annotation on a value of the grid. The second part has one wrong
	use in each block, and `check` fails when a block has no error.
-->
<script lang="ts">
	import { pivoting, PivotPanel } from './pivot/index.js';
	import { defineColumns, Grid, gridFor, pivotFor } from './index.js';

	const orders = [
		{ id: 1, client: 'Ada', country: 'AR', total: 10, big: 1n, date: new Date(0), paid: true }
	];
	const columns = defineColumns(orders, [
		{ accessorKey: 'client', header: 'Client' },
		{ accessorKey: 'total', header: 'Total' },
		{ id: 'tax', header: 'Tax', accessor: (order) => order.total * 0.21 }
	]);
	const grid = gridFor(() => orders, { pivoting }, columns);
	let pivot = $state.raw(
		pivotFor(
			() => orders,
			{
				rows: ['country', { field: 'date', by: 'year' }],
				columns: ['paid'],
				values: [
					{ field: 'total', fn: 'sum', showAs: 'percentOfTotal' },
					{ field: 'client', fn: 'count' },
					{ field: 'date', fn: 'max' },
					{ field: 'big', fn: 'sum' },
					{ field: 'tax', fn: 'avg' },
					{ fn: 'count' }
				],
				filters: [
					{ field: 'country', values: ['AR', null] },
					{ field: 'total', values: [10] },
					{ field: 'date', by: 'year', values: [2024] },
					{ field: 'paid', values: [true] }
				]
			},
			columns
		)
	);

	function use() {
		grid.pivot.toggle();
		grid.pivot.set({ rows: ['country'], values: [{ field: 'total', fn: 'sum' }] });
		for (const row of grid.pivot.drill('r:["AR"]', 'pv:total:0')?.rows ?? []) row.total.toFixed(2);
		grid.pivot.model.rows?.push('client');
	}
	function wrong() {
		pivotFor(
			() => orders,
			// @ts-expect-error -- not a field of the rows.
			{ rows: ['nope'] }
		);
		pivotFor(
			() => orders,
			// @ts-expect-error -- a text has no sum.
			{ values: [{ field: 'client', fn: 'sum' }] }
		);
		pivotFor(
			() => orders,
			// @ts-expect-error -- a big integer has no average.
			{ values: [{ field: 'big', fn: 'avg' }] }
		);
		pivotFor(
			() => orders,
			// @ts-expect-error -- a text does not show as a part of a total.
			{ values: [{ field: 'client', fn: 'count', showAs: 'percentOfTotal' }] }
		);
		pivotFor(
			() => orders,
			// @ts-expect-error -- only a date has parts.
			{ rows: [{ field: 'total', by: 'year' }] }
		);
		pivotFor(
			() => orders,
			// @ts-expect-error -- the values of a filter have the type of the field.
			{ filters: [{ field: 'total', values: ['10'] }] }
		);
		// @ts-expect-error -- not a field of the rows.
		grid.pivot.set({ columns: ['nope'] });
	}
</script>

<!-- Snippets and props need no annotation. -->
<Grid
	{grid}
	bind:pivot
	pivotColumnLimit={200}
	pivotDrill={({ rows, label }) => {
		rows[0].client.toUpperCase();
		label.toUpperCase();
	}}
	onPivotChange={(model) => model.rows?.length}
	aria-label="Orders"
/>
<PivotPanel {grid} />
<PivotPanel {grid} defer />

<!-- The model of the props reads the fields of the items. -->
<Grid
	items={orders}
	{pivoting}
	defaultPivot={{ rows: ['country'], values: [{ field: 'total', fn: 'sum' }] }}
	aria-label="Orders"
/>

<Grid
	items={orders}
	{pivoting}
	// @ts-expect-error -- not a field of the rows.
	defaultPivot={{ rows: ['nope'] }}
	aria-label="Orders"
/>

{use}{wrong}
