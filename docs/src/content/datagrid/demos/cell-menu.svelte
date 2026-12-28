<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { menus } from '@human-kit/ui/grid/menu';

	const clients = ['Aurora', 'Borealis', 'Cumulus', 'Delta', 'Equinox', 'Fathom', 'Granite'];
	const countries = ['Argentina', 'Brazil', 'Chile', 'Peru'];
	const states = ['Paid', 'Open', 'Late'];
	const orders = Array.from({ length: 60 }, (_, i) => ({
		id: i + 1,
		client: `${clients[(i * 3) % 7]} ${1 + (i % 40)}`,
		country: countries[(i * 7) % 4],
		status: states[(i * 5) % 3],
		units: 1 + ((i * 13) % 20),
		total: 40 + ((i * 7919) % 8000) / 4
	}));

	let last = $state('Right-click a cell, or press Shift+F10.');
</script>

<div class="flex w-full min-w-0 flex-col gap-3">
	<p role="status" class="text-sm text-neutral-600 dark:text-neutral-400">{last}</p>

	<Grid
		items={orders}
		aria-label="Orders"
		class="demo-grid"
		style="height: 280px"
		{menus}
		cellMenu={(items, cell) => [
			...items,
			{
				id: 'open',
				label: 'Open the order',
				separator: true,
				onAction: () => (last = `Opened the order of ${cell.row.client}`)
			},
			{
				id: 'move',
				label: 'Move to',
				items: states.map((state) => ({
					id: state,
					label: state,
					disabled: state === cell.row.status,
					onAction: () => (last = `${cell.row.client}: ${state}`)
				}))
			}
		]}
		cellEvents={{ ondblclick: ({ row, id }) => (last = `Double click on ${id} of ${row.client}`) }}
		columns={[
			{ accessorKey: 'client', header: 'Client', rowHeader: true, width: '1fr', minWidth: 120 },
			{ accessorKey: 'country', header: 'Country', width: 120 },
			{ accessorKey: 'status', header: 'Status', width: 100 }
		]}
	/>
</div>
