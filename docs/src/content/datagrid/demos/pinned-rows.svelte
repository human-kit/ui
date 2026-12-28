<script lang="ts">
	import { defineColumns, Grid } from '@human-kit/ui/grid';
	import { rowPinning } from '@human-kit/ui/grid/pin-rows';
	import { rowNumbers } from '@human-kit/ui/grid/row-numbers';

	const orders = Array.from({ length: 200 }, (_, i) => ({
		id: i + 1,
		client: `Client ${i + 1}`,
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const all = {
		id: -1,
		client: 'All orders',
		units: orders.reduce((sum, order) => sum + order.units, 0),
		total: orders.reduce((sum, order) => sum + order.total, 0)
	};
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const columns = defineColumns(orders, [
		rowNumbers(),
		{ accessorKey: 'client', header: 'Client', rowHeader: true, width: '1fr', minWidth: 110 },
		{ accessorKey: 'units', header: 'Units', align: 'right', width: 90 },
		{
			accessorKey: 'total',
			header: 'Total',
			align: 'right',
			width: 130,
			format: (total) => money.format(total)
		}
	]);
</script>

<Grid
	items={orders}
	{columns}
	aria-label="Orders"
	class="demo-grid"
	style="height: 320px"
	{rowPinning}
	pinnedTopRows={[orders[41]]}
	pinnedBottomRows={[all]}
/>
