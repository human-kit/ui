<script lang="ts">
	import { Grid, sortsFor } from '@human-kit/ui/grid';
	import { multiSort } from '@human-kit/ui/grid/sort';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 300 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	let sorts = $state.raw(
		sortsFor(orders, [
			{ column: 'country', direction: 'ascending' },
			{ column: 'total', direction: 'descending' }
		])
	);
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<p class="text-sm text-neutral-600 dark:text-neutral-400">
		{sorts.map((sort) => `${sort.column} ${sort.direction}`).join(', then ') || 'No sort'}
	</p>

	<Grid
		items={orders}
		aria-label="Orders"
		class="demo-grid"
		style="height: 320px"
		sorting={multiSort}
		bind:sortDescriptors={sorts}
		columns={[
			{ accessorKey: 'client', header: 'Client', sortable: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', sortable: true, width: 130 },
			{ accessorKey: 'status', header: 'Status', sortable: true, width: 110 },
			{
				accessorKey: 'total',
				header: 'Total',
				sortable: true,
				align: 'right',
				width: 130,
				format: (total) => money.format(total)
			}
		]}
	/>
</div>
