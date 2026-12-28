<script lang="ts">
	import { Grid, gridFor } from './index.js';

	type Order = { id: number; name: string };
	let { log = [], nested = false }: { log: string[]; nested?: boolean } = $props();
	let items = $state(Array.from({ length: 50 }, (_, id): Order => ({ id, name: `Order ${id}` })));
	let clicks = $state(0);
	const grid = gridFor(() => items);
	Object.assign(globalThis, { orders: () => grid });
	const remove = (order: Order) => (items = items.filter((item) => item.id !== order.id));
</script>

{#snippet detail()}
	<Grid
		items={[{ id: 1, name: 'Line 1' }]}
		aria-label="Lines"
		style="width:200px;height:80px"
		columns={[{ id: 'name', header: 'Line' }]}
		rowEvents={{ onclick: (line) => log.push(`inner ${line.name}`) }}
		headerEvents={{ onclick: ({ column }) => log.push(`inner header ${column.id}`) }}
	/>
{/snippet}

<Grid
	{grid}
	aria-label="Orders"
	selectionMode="multiple"
	selectionBehavior="replace"
	rowHeight={nested ? 100 : 32}
	style="width:400px;height:300px"
	onRowAction={(_, order) => log.push(`action ${order.name}`)}
	columns={[
		{ id: 'name', header: 'Name', width: 100 },
		{ id: 'remove', header: 'Remove', width: 80, accessor: () => 'Remove' },
		...(nested ? [{ id: 'detail', header: 'Detail', width: 220, renderCell: detail }] : [])
	]}
	rowEvents={{
		// a new object after each click, as an inline prop that reads state makes it
		onclick:
			clicks % 2
				? (order) => log.push(`odd ${order.name} ${clicks++}`)
				: (order) => log.push(`even ${order.name} ${clicks++}`),
		onpointerenter: (order) => log.push(`enter ${order.name}`),
		onpointerleave: (order) => log.push(`leave ${order.name}`)
	}}
	cellEvents={{
		onclick: ({ row, column }) => {
			if (column.id === 'remove') remove(row);
		},
		onkeydown: ({ row, column }, event) => {
			if (column.id === 'remove' && event.key === 'Enter') remove(row);
		}
	}}
/>
