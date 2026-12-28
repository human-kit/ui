<script lang="ts">
	import { defineColumns, Grid, gridFor, pivotFor } from '@human-kit/ui/grid';
	import { pivoting } from '@human-kit/ui/grid/pivot';
	import { GridSideBar } from '@human-kit/ui/grid/side-bar';

	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const channels = ['Store', 'Web', 'Phone'];
	const categories = ['Chairs', 'Desks', 'Lamps', 'Screens'];
	const sales = Array.from({ length: 3000 }, (_, i) => ({
		id: i + 1,
		country: countries[(i * 7) % 4],
		channel: channels[(i * 5) % 3],
		category: categories[(i * 11 + (i % 7)) % 4],
		date: new Date(2024 + (Math.floor(i / 4) % 2), (i * 3) % 12, 1 + (i % 28)),
		total: 20 + ((i * 7919) % 900)
	}));
	const money = new Intl.NumberFormat('en-US', {
		style: 'currency',
		currency: 'USD',
		maximumFractionDigits: 0
	});
	const columns = defineColumns(sales, [
		{ accessorKey: 'country', header: 'Country' },
		{ accessorKey: 'channel', header: 'Channel' },
		{ accessorKey: 'category', header: 'Category' },
		{ accessorKey: 'date', header: 'Date' },
		{
			accessorKey: 'total',
			header: 'Total',
			align: 'right',
			format: (total) => money.format(total)
		}
	]);

	const grid = gridFor(sales, { pivoting }, columns);
	let pivot = $state.raw(
		pivotFor(
			sales,
			{
				rows: ['country', 'category'],
				columns: [{ field: 'date', by: 'year' }],
				values: [{ field: 'total', fn: 'sum' }]
			},
			columns
		)
	);
</script>

<div class="flex w-full min-w-0 flex-col">
	<GridSideBar {grid} tools={['pivot']}>
		<Grid {grid} bind:pivot aria-label="Sales" class="demo-grid" style="height: 420px" />
	</GridSideBar>
</div>
