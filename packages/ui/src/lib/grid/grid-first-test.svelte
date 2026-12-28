<script lang="ts">
	import { getContext, setContext } from 'svelte';
	import { Grid, gridFor } from './index.js';
	setContext('unit', 'kg');
	type Line = { id: number; name: string; qty: number; group?: boolean };
	const items: Line[] = [
		{ id: 0, name: 'Fruit', qty: 0, group: true },
		{ id: 1, name: 'Pear <b>', qty: 3 },
		{ id: 2, name: 'Fig', qty: 9 }
	];
	let { limit = 5 }: { limit?: number } = $props();
	const grid = gridFor(items);
	const totals = $derived(grid.columnLayout.filter((column) => column.id === 'qty'));
</script>

{#snippet unit()}{getContext('unit')}{/snippet}
<Grid
	{grid}
	aria-label="Lines"
	style="width:300px;height:200px"
	selectionMode="multiple"
	messages={{ selectRow: (name) => `Pick ${name}` }}
	defaultSelectedKeys={[2]}
	isSection={(line) => line.group === true}
	sectionClass={() => 'is-group'}
	sectionAttributes={() => ({ 'aria-expanded': true })}
	rowClass={(line) => (line.qty > 5 ? 'many' : '')}
	rowAttributes={(line) => ({
		title: line.name,
		class: line.qty > limit ? 'full' : undefined,
		style: line.qty > limit ? '--tone: red' : undefined
	})}
	columns={[
		{ id: 'check', kind: 'selection', width: 40, pin: 'left' },
		{
			accessorKey: 'name',
			width: 160,
			pin: 'left',
			class: 'wide-pad',
			headerAttributes: { 'aria-sort': 'none' }
		},
		{
			accessorKey: 'qty',
			width: 400,
			class: (line) => (line.qty > limit ? 'high top' : undefined),
			format: (qty) => `${qty} units`
		}
	]}
>
	{#snippet header_name()}<i>Name</i>{/snippet}
	{#snippet cell_name({ value, selected })}<strong data-on={selected}>{value}</strong
		>{@render unit()}{/snippet}
	{#snippet section({ row })}
		<span data-label>{row.name}</span>
		<span data-grid-scroll data-moves style="position:absolute;left:0;top:0">
			<span data-grid-stay data-stays style="position:absolute;left:0;top:0">x</span>
			{#each totals as total (total.id)}<span
					data-total
					style="position:absolute;left:{total.x}px;width:{total.width}px">12</span
				>{/each}
		</span>
	{/snippet}
</Grid>
