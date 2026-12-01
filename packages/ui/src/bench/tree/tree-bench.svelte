<script lang="ts">
	import Tree from '../../lib/tree/index.js';
	import type { TreeContext } from '../../lib/tree/index.js';
	import Counter from './tree-bench-counter.svelte';

	type Props = {
		virtual?: boolean;
		defaultExpandedKeys?: string[];
		/** Mount a counter in every item's content. Off for the markup size. */
		count?: boolean;
		context?: TreeContext;
	};

	let {
		virtual = false,
		defaultExpandedKeys = [],
		count = false,
		context = $bindable()
	}: Props = $props();

	type Node = { id: string; title: string; children?: Node[] };

	// The docs' long tree: 600 cycles with 8 embryos each, 5,400 nodes.
	const cycles: Node[] = Array.from({ length: 600 }, (_, cycleIndex) => {
		const cycle = String(cycleIndex + 1).padStart(3, '0');
		return {
			id: `cycle-${cycle}`,
			title: `Cycle ${cycle}`,
			children: Array.from({ length: 8 }, (_, embryoIndex) => ({
				id: `embryo-${cycle}-${embryoIndex + 1}`,
				title: `Embryo ${cycle}-${embryoIndex + 1}`
			}))
		};
	});

	const rowStyle = 'height: 24px; display: flex; align-items: center; box-sizing: border-box;';
</script>

{#snippet content(node: Node, branch: boolean)}
	{#if count}<Counter />{/if}
	{#if branch}
		<Tree.Trigger aria-label={`Open ${node.title}`}>&gt;</Tree.Trigger>
	{:else}
		<Tree.ItemContent><span style="width: 16px"></span></Tree.ItemContent>
	{/if}
	<Tree.ItemContent><span aria-hidden="true">*</span></Tree.ItemContent>
	<Tree.Label>{node.title}</Tree.Label>
{/snippet}

<Tree.Root
	aria-label="Cycles"
	items={cycles}
	{defaultExpandedKeys}
	selectionMode="single"
	bind:context
	virtualizer={virtual ? { rowHeight: 24 } : undefined}
	style={virtual
		? 'height: 288px; overflow: auto; display: flex; flex-direction: column; gap: 2px;'
		: 'display: flex; flex-direction: column; gap: 2px;'}
>
	{#snippet children(cycle: Node)}
		<Tree.Item id={cycle.id} title={cycle.title} style={rowStyle}>
			{@render content(cycle, true)}
			<Tree.Children>
				{#each cycle.children ?? [] as embryo (embryo.id)}
					<Tree.Item id={embryo.id} title={embryo.title} style={rowStyle}>
						{@render content(embryo, false)}
					</Tree.Item>
				{/each}
			</Tree.Children>
		</Tree.Item>
	{/snippet}
</Tree.Root>
