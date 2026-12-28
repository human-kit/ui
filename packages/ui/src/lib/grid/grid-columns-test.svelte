<script lang="ts">
	import { Grid, gridFor } from './index.js';
	import { apiOf } from './link.js';

	let { extra = false }: { extra?: boolean } = $props();
	let rowHeight = $state(32);
	let orders = $state([
		{ id: 1, client: 'Ada', total: 30, note: 'a' },
		{ id: 2, client: 'Grace', total: 10, note: 'b' }
	]);
	const grid = gridFor(() => orders);
	Object.assign(globalThis, { columns: () => apiOf(grid) });
</script>

{#snippet own()}own{/snippet}
{#snippet note({ value }: { value: string })}note {value}{/snippet}

<button onclick={() => (rowHeight = 40)}>Taller rows</button>
<Grid
	{grid}
	{rowHeight}
	aria-label="Orders"
	style="width:600px;height:200px"
	columns={[
		{ accessorKey: 'client', header: 'Client', width: 150, sortable: true },
		{
			accessorKey: 'total',
			header: 'Total',
			width: 150,
			renderCell: own,
			renderHeader: own,
			format: (total) => `${total} EUR`
		},
		{ accessorKey: 'note', width: 150 },
		...(extra ? [{ id: 'nothing', width: 100 }] : [])
	]}
	footer={[{ client: 'Sum' }]}
	cell_note={note}
	{...extra ? { cell_nobody: own } : {}}
>
	{#snippet cell_total({ value, row, id })}<b data-testid="total">{id} {value} {row.client}</b
		>{/snippet}
	{#snippet header_client({ column, id })}<i data-testid="head">{id} {column.header}</i>{/snippet}
</Grid>
