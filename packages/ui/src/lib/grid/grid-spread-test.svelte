<script lang="ts">
	import { Grid } from './index.js';
	import { GridImport } from './import/index.js';
	import { rowDragging, rowDragHandle } from './row-drag/index.js';

	const items = [1, 2, 3, 4].map((id) => ({ id, name: `Order ${id}` }));
	let label = $state('Orders');
	let selectedKeys = $state.raw<number[]>([1]);
	// One object for all the props: a change of one of them makes Svelte read all of them again.
	const props = $derived({ 'aria-label': label, selectedKeys, items });
	const importer = $derived({ 'data-label': label, open: false });
</script>

<button onclick={() => (label += '!')}>Rename</button>
<button onclick={() => (selectedKeys = [3])}>Select 3</button>
<Grid
	{...props}
	{rowDragging}
	selectionMode="multiple"
	style="width: 300px; height: 200px"
	columns={[rowDragHandle(), { id: 'name', header: 'Name' }]}
/>
<GridImport {...importer} {items} columns={[{ accessorKey: 'name' }]} onImport={() => {}} />
