<script lang="ts">
	import { gridFor, Grid } from './index.js';

	type Line = { id: number; kind: 'row' | 'group'; client: string; total: number };
	let {
		calls,
		unbound = false
	}: { calls: { section: number; disabled: number }; unbound?: boolean } = $props();

	const items: Line[] = [
		{ id: 1, kind: 'group', client: 'Group', total: 0 },
		{ id: 2, kind: 'row', client: 'Ada', total: 30 },
		{ id: 3, kind: 'row', client: 'Grace', total: 10 }
	];
	let label = $state('Orders');
	let locked = $state.raw<number[]>([]);
	let factor = $state(1);
	const grid = gridFor(() => items);
	let sort = $state.raw<{ column: string; direction: 'ascending' | 'descending' }>();
	Object.assign(globalThis, { updated: () => ({ grid, sort }) });
</script>

<button onclick={() => (label = 'Sales')}>Rename</button>
<button onclick={() => (locked = [2])}>Lock</button>
<button onclick={() => (factor = -1)}>Reverse</button>
{#if unbound}
	<Grid
		{items}
		aria-label="Unbound"
		style="width:600px;height:200px"
		columns={[{ accessorKey: 'client', sortable: true }]}
		onSortChange={() => {}}
	/>
{:else}
	<Grid
		{grid}
		bind:sortDescriptor={sort}
		aria-label={label}
		style="width:600px;height:200px"
		selectionMode="none"
		disabledKeys={locked}
		columns={[
			{ accessorKey: 'client', width: 150 },
			{ id: 'signed', accessor: factor > 0 ? (line) => line.total : (line) => -line.total }
		]}
		isSection={(line) => (calls.section++, line.kind === 'group')}
		isRowDisabled={() => (calls.disabled++, false)}
		sectionClass={(line) => `group-${line.kind}`}
		sectionAttributes={(line) => ({ 'data-group': line.client })}
		rowClass={(line) => `line-${line.kind}`}
		rowAttributes={(line) => ({ 'data-client': line.client })}
	/>
{/if}
