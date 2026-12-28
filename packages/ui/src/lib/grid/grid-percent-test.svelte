<script lang="ts">
	import { Grid } from './index.js';
	let { width }: { width: number } = $props();
</script>

<Grid
	items={[{ id: 1, code: 'A', name: 'Pear', note: 'ripe' }]}
	aria-label="Lines"
	style="width:{width}px;height:120px"
	columns={[
		{ accessorKey: 'code', defaultWidth: 200, resizable: true },
		{ accessorKey: 'name', defaultWidth: '40%', minWidth: 100 },
		{ accessorKey: 'note', minWidth: 160 }
	]}
>
	{#snippet renderResizer()}<span data-line style="display:block;width:9px;height:100%"
			><i style="display:block;height:100%"></i></span
		>{/snippet}
</Grid>
