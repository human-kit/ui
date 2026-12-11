<script lang="ts">
	import Tree from '../index.js';
	import type { TreeContext } from '../index.js';
	import Mounts from './tree-lazy-mounts-test.svelte';

	type Node = { id: string; title: string; children?: Node[] };

	type Props = {
		selectionPropagation?: 'none' | 'descendants';
		defaultExpandedKeys?: string[];
		selectedKeys?: Iterable<string | number>;
		/** Ids left out of the data, to remove a node after mount. */
		hiddenIds?: string[];
		partiallySelectedKeys?: string[];
		disabledKeys?: string[];
		virtual?: boolean;
		onSelectionChange?: (keys: Set<string | number>) => void;
		onContext?: (context: TreeContext) => void;
	};

	let {
		selectionPropagation = 'none',
		defaultExpandedKeys = [],
		selectedKeys = $bindable(new Set()),
		hiddenIds = [],
		partiallySelectedKeys,
		disabledKeys,
		virtual = false,
		onSelectionChange,
		onContext
	}: Props = $props();

	let context = $state<TreeContext>();

	$effect(() => {
		if (context) onContext?.(context);
	});

	const nodes: Node[] = [
		{
			id: 'labs',
			title: 'Labs',
			children: [
				{
					id: 'blood',
					title: 'Blood',
					children: [
						{ id: 'march', title: 'March' },
						{ id: 'april', title: 'April' }
					]
				},
				{ id: 'hormones', title: 'Hormones' }
			]
		},
		{ id: 'scans', title: 'Scans', children: [{ id: 'ultrasound', title: 'Ultrasound' }] },
		{ id: 'consent', title: 'Consent' }
	];

	function visible(list: Node[]) {
		return list.filter((node) => !hiddenIds.includes(node.id));
	}
</script>

{#snippet item(node: Node)}
	<Tree.Item id={node.id} title={node.title} style={virtual ? 'height: 24px' : undefined}>
		<Mounts id={node.id} />
		{#if node.children}
			<Tree.Trigger aria-label={`Open ${node.title}`} data-testid={`trigger-${node.id}`}
				>&gt;</Tree.Trigger
			>
		{/if}
		<Tree.Checkbox aria-label={`Select ${node.title}`} data-testid={`checkbox-${node.id}`} />
		<Tree.Label>{node.title}</Tree.Label>
		{#if node.children}
			<Tree.Children>
				{#each visible(node.children) as child (child.id)}
					{@render item(child)}
				{/each}
			</Tree.Children>
		{/if}
	</Tree.Item>
{/snippet}

<Tree.Root
	aria-label="Files"
	selectionMode="multiple"
	{selectionPropagation}
	{defaultExpandedKeys}
	{partiallySelectedKeys}
	{disabledKeys}
	{onSelectionChange}
	bind:selectedKeys
	bind:context
	virtualizer={virtual ? { rowHeight: 24 } : undefined}
	style={virtual
		? 'height: 120px; overflow: auto; display: flex; flex-direction: column'
		: undefined}
>
	{#each visible(nodes) as node (node.id)}
		{@render item(node)}
	{/each}
</Tree.Root>
