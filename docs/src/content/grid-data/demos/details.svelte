<script lang="ts">
	import { defineColumn, Grid } from '@human-kit/ui/grid';
	import { detail } from '@human-kit/ui/grid/detail';

	const products = ['Desk lamp', 'Keyboard', 'Monitor arm', 'Notebook', 'Webcam'];
	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom'];
	const orders = Array.from({ length: 24 }, (_, i) => ({
		id: 1001 + i,
		client: clients[i % 6],
		lines: Array.from({ length: 2 + (i % 3) }, (_, line) => ({
			id: line + 1,
			product: products[(i + line * 2) % 5],
			units: 1 + ((i * 3 + line) % 5),
			price: 12 + ((i * 7 + line * 13) % 60)
		}))
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
</script>

<div class="w-full min-w-0">
	<Grid
		{detail}
		items={orders}
		aria-label="Orders"
		class="demo-grid"
		style="height: 340px"
		columns={[
			{ accessorKey: 'id', header: 'Order', rowHeader: true, width: 120 },
			{ accessorKey: 'client', header: 'Client', width: '1fr', minWidth: 160 },
			defineColumn(orders, {
				id: 'total',
				header: 'Total',
				align: 'right',
				width: 120,
				accessor: (order) => order.lines.reduce((sum, line) => sum + line.units * line.price, 0),
				format: (total) => money.format(total)
			})
		]}
	>
		{#snippet rowDetail({ row })}
			<div class="border-b border-border-subtle bg-neutral-50 p-2 ps-10 dark:bg-neutral-950">
				<Grid
					items={row.lines}
					aria-label="Lines of order {row.id}"
					class="demo-grid"
					columns={[
						{ accessorKey: 'product', header: 'Product', width: '1fr', minWidth: 140 },
						{ accessorKey: 'units', header: 'Units', align: 'right', width: 70 },
						{
							accessorKey: 'price',
							header: 'Price',
							align: 'right',
							width: 90,
							format: (price) => money.format(price)
						}
					]}
				/>
			</div>
		{/snippet}
	</Grid>
</div>
