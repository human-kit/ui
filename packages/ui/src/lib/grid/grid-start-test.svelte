<script lang="ts">
	import { Grid, gridFor } from './index.js';

	let { gap = 0 }: { gap?: number } = $props();
	const items = [
		{ id: 1, name: 'Pear' },
		{ id: 2, name: 'Fig' }
	];
	const near = gridFor(items);
	const far = gridFor(items);
</script>

<Grid grid={near} aria-label="Near" columns={[{ accessorKey: 'name' }]} />
<div style="height: {gap}px"></div>
<Grid grid={far} aria-label="Far" selectionMode="multiple" columns={[{ accessorKey: 'name' }]} />
<button onclick={() => far.setSelectedKeys([2])}>Select</button>
<output>{far.selectedRows.map((row) => row.name).join()}</output>
