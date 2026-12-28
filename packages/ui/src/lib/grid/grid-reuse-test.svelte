<script lang="ts">
	import { Grid } from './index.js';
	let lines = $state.raw(
		Array.from({ length: 300 }, (_, id) => ({ id, name: `Line ${id}`, qty: id }))
	);
	let { onhover }: { onhover?: (id: number | undefined) => void } = $props();
	// Two kinds of content that alternate, as badges and texts do in a wide table.
	const columns = Array.from({ length: 80 }, (_, i) => ({
		id: `c${i}`,
		header: `Column ${i}`,
		accessorKey: 'name' as const,
		defaultWidth: 100,
		cellType: i % 2 ? 'badge' : 'text',
		renderCell: value
	}));
	export const rename = (id: number, name: string) =>
		(lines = lines.map((line) => (line.id === id ? { ...line, name } : line)));
</script>

{#snippet value({ row, id }: { row: (typeof lines)[number]; id: string })}
	<span data-value data-badge={Number(id.slice(1)) % 2 ? '' : undefined}>{row.name} {id}</span>
{/snippet}
<div style="width:600px">
	<Grid
		items={lines}
		{columns}
		aria-label="Lines"
		style="height:300px"
		rowEvents={{ onpointerenter: (row) => onhover?.(row.id) }}
	/>
</div>
