<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { createFormulas, FormulaBar } from '@human-kit/ui/grid/formula';
	import { ranges } from '@human-kit/ui/grid/range';

	const names = ['Chair', 'Desk', 'Lamp', 'Screen', 'Shelf', 'Stool'];
	const first = names.map((name, i) => ({
		id: i + 1,
		name,
		qty: 2 + i,
		price: 40 + i * 25,
		tax: 0,
		total: 0
	}));
	let lines = $state.raw(first);
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const formulas = createFormulas(first, {
		formulas: { tax: 'ROUND([qty]*[price]*0.21, 2)', total: '[qty]*[price]+[tax]' }
	});
	const grid = gridFor(() => lines, { formulas, editing, ranges });
</script>

<div class="flex w-full min-w-0 flex-col">
	<FormulaBar {grid} />
	<Grid
		{grid}
		aria-label="Quote"
		class="demo-grid"
		onEdit={(edits) => (lines = applyEdits(lines, edits))}
		columns={[
			{ accessorKey: 'name', header: 'Product', rowHeader: true, width: '1fr', minWidth: 90 },
			{ accessorKey: 'qty', header: 'Qty', align: 'right', width: 70, edit: { min: 0 } },
			{ accessorKey: 'price', header: 'Price', align: 'right', width: 90, edit: { min: 0 } },
			{
				accessorKey: 'tax',
				header: 'Tax',
				align: 'right',
				width: 110,
				edit: true,
				format: (tax) => money.format(tax)
			},
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				width: 120,
				edit: true,
				format: (total) => money.format(total)
			}
		]}
	/>
</div>
