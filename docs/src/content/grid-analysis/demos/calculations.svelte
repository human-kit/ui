<script lang="ts">
	import { defineColumns, Grid, gridFor, groupsFor } from '@human-kit/ui/grid';
	import { calculatedColumnsFor, calculating } from '@human-kit/ui/grid/calculated';
	import { applyEdits, editing } from '@human-kit/ui/grid/edit';
	import { grouping } from '@human-kit/ui/grid/group';
	import { groupEditing } from '@human-kit/ui/grid/group-edit';
	import { menus } from '@human-kit/ui/grid/menu';
	import { showingValues } from '@human-kit/ui/grid/show-as';
	import { GridToolbar } from '@human-kit/ui/grid/toolbar';

	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const products = ['Chair', 'Desk', 'Lamp', 'Shelf', 'Stool'];
	let sales = $state.raw(
		Array.from({ length: 80 }, (_, i) => ({
			id: i + 1,
			country: countries[(i * 7) % 4],
			product: products[(i * 3) % 5],
			units: 1 + ((i * 13) % 20),
			budget: 100 + ((i * 7919) % 900)
		}))
	);
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const columns = defineColumns(
		() => sales,
		[
			{ accessorKey: 'country', header: 'Country', edit: true, groupEdit: 'rename' },
			{ accessorKey: 'product', header: 'Product', width: '1fr', minWidth: 110 },
			{ accessorKey: 'units', header: 'Units', align: 'right', width: 86, aggregate: 'sum' },
			{
				accessorKey: 'budget',
				header: 'Budget',
				align: 'right',
				width: 120,
				aggregate: 'sum',
				format: (budget) => money.format(budget),
				edit: { min: 0 },
				groupEdit: 'proportional'
			}
		]
	);
	const calculated = calculatedColumnsFor(columns, [
		{
			id: 'calc:unit',
			header: 'Per unit',
			expression: 'ROUND([budget] / [units], 2)',
			format: 'currency',
			currency: 'USD'
		}
	]);
	const grid = gridFor(
		() => sales,
		{ menus, grouping, editing, calculating, showingValues, groupEditing },
		columns
	);
	let groupBy = $state.raw(groupsFor(() => sales, ['country']));
</script>

<div class="flex w-full min-w-0 flex-col gap-2">
	<GridToolbar {grid} items={['history', 'calculated']} />
	<Grid
		{grid}
		bind:groupBy
		defaultExpanded={1}
		groupColumn={{ width: 120 }}
		defaultCalculatedColumns={calculated}
		grandTotal="bottom"
		aria-label="Sales with calculations"
		class="demo-grid"
		style="height: 380px"
		onEdit={(edits) => (sales = applyEdits(sales, edits))}
	/>
</div>
