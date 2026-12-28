<script lang="ts">
	import { Grid, gridFor } from '@human-kit/ui/grid';
	import { duplicating } from '@human-kit/ui/grid/duplicate';
	import { exporting } from '@human-kit/ui/grid/export';
	import { filtering } from '@human-kit/ui/grid/filter';
	import { finding } from '@human-kit/ui/grid/find';
	import { menus } from '@human-kit/ui/grid/menu';
	import { renaming } from '@human-kit/ui/grid/rename';
	import { GridToolbar } from '@human-kit/ui/grid/toolbar';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Mexico', 'Peru', 'Uruguay'];
	const orders = Array.from({ length: 500 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 5) % 6],
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const grid = gridFor(
		() => orders,
		{ menus, filtering, renaming, duplicating, finding, exporting },
		[
			{
				accessorKey: 'client',
				header: 'Client',
				rowHeader: true,
				rename: true,
				width: '1fr',
				minWidth: 150
			},
			{ accessorKey: 'country', header: 'Country', rename: true, width: 150 },
			{
				accessorKey: 'total',
				header: 'Total',
				rename: true,
				align: 'right',
				width: 130,
				format: (total) => money.format(total)
			}
		]
	);
</script>

<div class="flex w-full min-w-0 flex-col gap-2">
	<GridToolbar {grid} items={['find', 'export']} />
	<Grid {grid} aria-label="Orders with your columns" class="demo-grid" style="height: 340px" />
</div>
