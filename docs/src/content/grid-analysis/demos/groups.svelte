<script lang="ts">
	import { Grid, gridFor, groupsFor } from '@human-kit/ui/grid';
	import { grouping, GroupPanel } from '@human-kit/ui/grid/group';

	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox'];
	const orders = Array.from({ length: 400 }, (_, i) => ({
		id: i + 1,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		client: `${clients[i % 5]} ${1 + (i % 30)}`,
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));
	const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

	const grid = gridFor(orders, { grouping });
	let groupBy = $state.raw(groupsFor(orders, ['country', 'status']));
</script>

<div class="flex w-full min-w-0 flex-col gap-2">
	<GroupPanel {grid} />
	<Grid
		{grid}
		bind:groupBy
		defaultExpanded={1}
		aria-label="Orders by country and status"
		class="demo-grid"
		style="height: 420px"
		groupTotals="bottom"
		grandTotal="bottom"
		pinGrandTotal
		stickyGroups
		columns={[
			{ accessorKey: 'country', header: 'Country' },
			{ accessorKey: 'status', header: 'Status' },
			{ accessorKey: 'client', header: 'Client', width: '1fr', minWidth: 140 },
			{ accessorKey: 'units', header: 'Units', align: 'right', width: 90, aggregate: 'sum' },
			{
				accessorKey: 'total',
				header: 'Total',
				align: 'right',
				width: 140,
				aggregate: 'sum',
				format: (total) => money.format(total)
			}
		]}
	/>
</div>
