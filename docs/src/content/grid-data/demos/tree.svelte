<script lang="ts">
	import { Grid } from '@human-kit/ui/grid';
	import { tree } from '@human-kit/ui/grid/tree';

	// A flat list: each row names its parent. Folders have no size of their own.
	const files = [
		{ id: 'src', parent: null, name: 'src', size: 0 },
		{ id: 'lib', parent: 'src', name: 'lib', size: 0 },
		{ id: 'grid', parent: 'lib', name: 'grid.ts', size: 148 },
		{ id: 'store', parent: 'lib', name: 'store.ts', size: 21 },
		{ id: 'app', parent: 'src', name: 'app.svelte', size: 12 },
		{ id: 'static', parent: null, name: 'static', size: 0 },
		{ id: 'logo', parent: 'static', name: 'logo.svg', size: 4 },
		{ id: 'font', parent: 'static', name: 'inter.woff2', size: 96 },
		{ id: 'readme', parent: null, name: 'README.md', size: 3 }
	];
</script>

<div class="w-full min-w-0">
	<Grid
		{tree}
		items={files}
		parentKey="parent"
		treeColumn="name"
		defaultExpanded={1}
		aria-label="Files"
		class="demo-grid"
		columns={[
			{ accessorKey: 'name', header: 'Name', rowHeader: true, width: '1fr', minWidth: 160 },
			{
				accessorKey: 'size',
				header: 'Size',
				align: 'right',
				width: 90,
				aggregate: 'sum',
				format: (size) => `${size} KB`
			}
		]}
	/>
</div>
