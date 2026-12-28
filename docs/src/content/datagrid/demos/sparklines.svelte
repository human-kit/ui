<script lang="ts">
	import { sparklineCell } from '@human-kit/ui/chart/sparkline';
	import { Grid } from '@human-kit/ui/grid';

	const names = ['Chair', 'Desk', 'Lamp', 'Screen', 'Shelf', 'Stool', 'Table', 'Rug'];
	const products = Array.from({ length: 200 }, (_, i) => ({
		id: i + 1,
		name: `${names[i % 8]} ${i + 1}`,
		sales: Array.from({ length: 12 }, (_, m) => 20 + ((i * 13 + m * m * 7) % 60)),
		balance: Array.from({ length: 10 }, (_, k) => ((i + k * 2 + (k >> 2)) % 3) - 1)
	}));
</script>

<Grid
	items={products}
	aria-label="Sales per product"
	class="demo-grid"
	style="height: 320px"
	columns={[
		{ accessorKey: 'name', header: 'Product', rowHeader: true, width: '1fr', minWidth: 100 },
		{ accessorKey: 'sales', header: 'Bars', width: 96, cell: sparklineCell({ type: 'column' }) },
		{
			id: 'line',
			header: 'Line',
			width: 96,
			accessor: (product) => product.sales,
			cell: sparklineCell({ type: 'line', markers: ['min', 'max'] })
		},
		{
			id: 'area',
			header: 'Area',
			width: 96,
			accessor: (product) => product.sales,
			cell: sparklineCell({ type: 'area' })
		},
		{
			accessorKey: 'balance',
			header: 'Win or loss',
			width: 104,
			cell: sparklineCell({ type: 'win-loss' })
		}
	]}
/>
