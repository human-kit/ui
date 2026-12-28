<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { GridPagination, pagination } from '@human-kit/ui/grid/pagination';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 240 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const grid = gridFor(orders, { pagination });
</script>

<div class="flex w-full min-w-0 flex-col">
	<Grid
		{grid}
		pageSize={10}
		aria-label="Orders"
		class="demo-grid"
		style="height: 354px"
		columns={[
			{ accessorKey: 'id', header: 'Order', sortable: true, width: 80 },
			{ accessorKey: 'client', header: 'Client', sortable: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', sortable: true, width: 120 },
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				sortable: true,
				width: 120,
				format: (total) => money.format(total)
			}
		]}
	/>
	<GridPagination {grid} pageSizes={[10, 25, 50, 'auto']} />
</div>
