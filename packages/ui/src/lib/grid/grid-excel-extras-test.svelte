<script lang="ts">
	import { calculating, calculatedColumnsFor } from './calculated/index.js';
	import { exporting } from './export/index.js';
	import { createFormulas } from './formula/index.js';
	import { grouping } from './group/index.js';
	import { cellNotes } from './notes/index.js';
	import { defineColumns, Grid, gridFor } from './index.js';

	const lines = [
		{ id: 1, team: 'North', client: 'Ada', price: 10, qty: 2, total: 0 },
		{ id: 2, team: 'North', client: 'Grace', price: 5, qty: 4, total: 0 },
		{ id: 3, team: 'South', client: 'Linus', price: 8, qty: 1, total: 0 }
	];
	let { grouped = false }: { grouped?: boolean } = $props();

	const columns = defineColumns(lines, [
		{ accessorKey: 'team', header: 'Team' },
		{ accessorKey: 'client', header: 'Client' },
		{ accessorKey: 'price', header: 'Price', aggregate: 'sum' },
		{ accessorKey: 'qty', header: 'Quantity' },
		{ accessorKey: 'total', header: 'Total' }
	]);
	const formulas = createFormulas(lines, { formulas: { total: '[price]*[qty]' } });
	const calculated = calculatedColumnsFor(columns, [
		{ id: 'calc:double', header: 'Double', expression: 'ROUND([total]*2, 0)' }
	]);
	const grid = gridFor(
		() => lines,
		{ formulas, exporting, grouping, notes: cellNotes, calculating },
		columns
	);
	Object.assign(globalThis, { excelTest: { grid } });
</script>

<div style="width: 900px">
	<Grid
		style="height: 400px"
		{grid}
		groupBy={grouped ? ['team'] : []}
		defaultCalculatedColumns={calculated}
		cellNotes={[{ row: 2, column: 'client', text: 'Pays late & <often>' }]}
		aria-label="Lines"
	/>
</div>
