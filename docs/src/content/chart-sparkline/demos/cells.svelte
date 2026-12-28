<script lang="ts">
	import { sparklineCell, sparklineCellFor, sparklineDomain } from '@human-kit/ui/chart/sparkline';
	import { Grid } from '@human-kit/ui/grid';

	const names = ['Desk', 'Chair', 'Lamp', 'Shelf', 'Monitor', 'Keyboard', 'Mouse', 'Dock'];
	const products = names.map((name, row) => ({
		id: row + 1,
		name,
		sales: Array.from({ length: 12 }, (_, month) => 20 + ((row * 17 + month * 13) % 37) + row),
		history: Array.from({ length: 24 }, (_, week) => ({
			close: 80 + row * 3 + week * (row % 3) + 9 * Math.sin((week + row) / 2)
		}))
	}));
	// Columns start at zero, so the scale of the column includes zero.
	const domain = sparklineDomain([[0], ...products.map((product) => product.sales)]);
</script>

<div class="w-full min-w-0">
	<Grid
		items={products}
		aria-label="Sales and prices of products"
		class="demo-grid demo-sparkline"
		rowHeight={40}
		columns={[
			{ accessorKey: 'name', header: 'Product', rowHeader: true, width: 96 },
			{
				accessorKey: 'sales',
				header: 'Sales',
				minWidth: 100,
				width: '1fr',
				cell: sparklineCell({ type: 'column', yScale: { domain }, height: 26 })
			},
			{
				id: 'price',
				header: 'Price',
				minWidth: 100,
				width: '1fr',
				cell: sparklineCellFor(products, 'history', {
					y: 'close',
					markers: ['last'],
					height: 26,
					name: (product) => product.name
				})
			}
		]}
	/>
</div>
