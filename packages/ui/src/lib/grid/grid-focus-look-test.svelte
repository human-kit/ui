<script lang="ts">
	import { Grid } from './index.js';
	let { count = 40, seen }: { count?: number; seen?: (to: number) => void } = $props();
	const items = $derived(
		Array.from({ length: count }, (_, i) => ({ id: i, code: `C${i}`, name: `Row ${i}`, note: 'n' }))
	);
</script>

<Grid
	{items}
	aria-label="Rows"
	style="width:600px;height:240px"
	keyboardNavigation="row"
	scrollInset={(row) => (row.id % 10 ? 32 : 0)}
	resizerClass="own-handle"
	onRangeChange={(_, to) => seen?.(to)}
	columns={[
		{ accessorKey: 'code', defaultWidth: 150, resizable: true, pin: 'left' },
		{ accessorKey: 'name', defaultWidth: 150, resizable: true },
		{ accessorKey: 'note' }
	]}
>
	{#snippet cell_name({ row })}
		<b
			class="mark"
			style="display:block;height:100%;transition:background-color 2s;background:{row.id % 2
				? 'red'
				: 'blue'}">{row.name}</b
		>
	{/snippet}
	{#snippet renderResizer()}<i data-line style="width:1px;height:20px"></i>{/snippet}
</Grid>
