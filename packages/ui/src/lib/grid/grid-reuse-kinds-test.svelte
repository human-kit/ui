<script lang="ts">
	import { Grid } from './index.js';
	// A group row each ten rows: a scroll over them mixes the two kinds.
	const lines = Array.from({ length: 300 }, (_, id) => ({
		id,
		name: `Line ${id}`,
		group: id % 10 === 0
	}));
	const columns = Array.from({ length: 30 }, (_, i) => ({
		id: `c${i}`,
		header: `Column ${i}`,
		accessorKey: 'name' as const,
		defaultWidth: 100,
		class: ({ id }: (typeof lines)[number]) => `shared ${id % 2 ? 'odd' : 'even'}`
	}));
</script>

<div style="width:500px">
	<Grid
		items={lines}
		{columns}
		aria-label="Lines"
		style="height:300px"
		isSection={({ group }) => group}
	>
		{#snippet section({ row })}<b data-label>Group {row.id}</b>{/snippet}
	</Grid>
</div>
