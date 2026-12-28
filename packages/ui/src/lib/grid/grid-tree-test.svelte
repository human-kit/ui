<script lang="ts">
	import { editing } from './edit/index.js';
	import { tree } from './tree/index.js';
	import { gridFor, Grid } from './index.js';

	type Node = { id: string; name: string; size: number; parent: string | null; kids?: Node[] };
	let {
		source = 'parents',
		closed = false,
		lazy,
		dir,
		log = []
	}: {
		source?: 'parents' | 'paths' | 'children' | 'lazy';
		closed?: boolean;
		/** A load that the test ends. */
		lazy?: (row: Node) => Promise<Node[]>;
		dir?: 'rtl';
		log?: unknown[];
	} = $props();

	const node = (id: string, name: string, size: number, parent: string | null): Node => ({
		id,
		name,
		size,
		parent
	});
	const flat = [
		node('src', 'src', 0, null),
		node('lib', 'lib', 0, 'src'),
		node('a', 'grid.ts', 120, 'lib'),
		node('b', 'tree.ts', 80, 'lib'),
		node('c', 'app.ts', 10, 'src'),
		node('d', 'readme.md', 5, null)
	];
	const nest = (parent: string | null): Node[] =>
		flat
			.filter((n) => n.parent === parent)
			.map((n) => ({ ...n, kids: flat.some((k) => k.parent === n.id) ? nest(n.id) : undefined }));
	const paths = [
		node('a', 'src/lib/grid.ts', 120, null),
		node('b', 'src/lib/tree.ts', 80, null),
		node('c', 'src/app.ts', 10, null)
	];
	const servers = [node('s1', 'One', 1, null), node('s2', 'Two', 2, null)];
	// svelte-ignore state_referenced_locally
	let items = $state.raw(
		source === 'parents'
			? flat
			: source === 'paths'
				? paths
				: source === 'children'
					? nest(null)
					: servers
	);
	const grid = gridFor(() => items, { tree, editing });

	$effect(() => {
		(window as unknown as Record<string, unknown>).treed = () => ({
			grid,
			get items() {
				return items;
			},
			setItems: (next: Node[]) => (items = next)
		});
	});
</script>

<div {dir} style="width:600px">
	<Grid
		{grid}
		aria-label="Files"
		selectionMode="multiple"
		rowHeight={32}
		style="height:500px"
		parentKey={source === 'parents' ? 'parent' : undefined}
		getPath={source === 'paths' ? (row) => row.name.split('/') : undefined}
		getChildren={source === 'children' ? (row) => row.kids : undefined}
		hasChildren={source === 'lazy' ? (row) => row.id.length < 3 : undefined}
		loadChildren={source === 'lazy' ? lazy : undefined}
		defaultExpanded={!closed}
		onEdit={(edits) => {
			log.push(edits.map((e) => [e.key, e.changes]));
			items = items.map((row) => {
				const edit = edits.find((e) => e.key === row.id);
				return edit ? { ...row, ...edit.changes } : row;
			});
		}}
		columns={[
			{ id: 'pick', kind: 'selection', width: 44 },
			{ accessorKey: 'name', header: 'Name', rowHeader: true, sortable: true, edit: true },
			{ accessorKey: 'size', header: 'Size', sortable: true, aggregate: 'sum' },
			{ accessorKey: 'parent', header: 'Parent', edit: true }
		]}
	/>
</div>
