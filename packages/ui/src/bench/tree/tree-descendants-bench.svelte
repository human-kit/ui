<script lang="ts">
	import Tree from '../../lib/tree/index.js';
	import type { TreeContext } from '../../lib/tree/index.js';
	import Counter from './tree-bench-counter.svelte';

	type Props = {
		virtual?: boolean;
		defaultExpandedKeys?: string[];
		selectedKeys?: string[];
		/** Passed as `partiallySelectedKeys`. */
		hint?: string[];
		/** Mount a counter in every item's content. Off for the markup size. */
		count?: boolean;
		context?: TreeContext;
	};

	let {
		virtual = false,
		defaultExpandedKeys = [],
		selectedKeys = [],
		hint,
		count = false,
		context = $bindable()
	}: Props = $props();

	type Node = { id: string; title: string; children?: Node[] };

	// Six years of 100 cycles with 8 embryos each: 5,406 nodes, so a closed year is a big branch.
	const years: Node[] = Array.from({ length: 6 }, (_, yearIndex) => {
		const year = String(yearIndex + 1).padStart(3, '0');
		return {
			id: `year-${year}`,
			title: `Year ${year}`,
			children: Array.from({ length: 100 }, (_, offset) => {
				const cycle = String(yearIndex * 100 + offset + 1).padStart(3, '0');
				return {
					id: `cycle-${cycle}`,
					title: `Cycle ${cycle}`,
					children: Array.from({ length: 8 }, (_, embryoIndex) => ({
						id: `embryo-${cycle}-${embryoIndex + 1}`,
						title: `Embryo ${cycle}-${embryoIndex + 1}`
					}))
				};
			})
		};
	});

	const rowStyle = 'height: 24px; display: flex; align-items: center; box-sizing: border-box;';
	const hintProps = $derived(hint ? { partiallySelectedKeys: hint } : {});
</script>

{#snippet content(node: Node)}
	{#if count}<Counter />{/if}
	{#if node.children}
		<Tree.Trigger aria-label={`Open ${node.title}`}>&gt;</Tree.Trigger>
	{:else}
		<Tree.ItemContent><span style="width: 16px"></span></Tree.ItemContent>
	{/if}
	<Tree.Checkbox />
	<Tree.Label>{node.title}</Tree.Label>
{/snippet}

{#snippet item(node: Node)}
	<Tree.Item id={node.id} title={node.title} style={rowStyle}>
		{@render content(node)}
		{#if node.children}
			<Tree.Children>
				{#each node.children as child (child.id)}
					{@render item(child)}
				{/each}
			</Tree.Children>
		{/if}
	</Tree.Item>
{/snippet}

<Tree.Root
	aria-label="Cycles"
	items={years}
	{defaultExpandedKeys}
	defaultSelectedKeys={selectedKeys}
	selectionMode="multiple"
	selectionPropagation="descendants"
	bind:context
	virtualizer={virtual ? { rowHeight: 24 } : undefined}
	style={virtual
		? 'height: 288px; overflow: auto; display: flex; flex-direction: column; gap: 2px;'
		: 'display: flex; flex-direction: column; gap: 2px;'}
	{...hintProps}
>
	{#snippet children(year: Node)}
		{@render item(year)}
	{/snippet}
</Tree.Root>
