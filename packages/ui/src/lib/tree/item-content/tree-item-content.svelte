<script lang="ts">
	import { getTreeRenderMode } from '../root/render-mode.js';
	import type { TreeItemContentProps } from '../types.js';

	let { children }: TreeItemContentProps = $props();

	// `Tree.Item` renders its content twice: once hidden, to register the nodes, and once on the
	// visible row. Only the Tree parts know to stay silent in the first pass; this lets any other
	// markup do the same, so a tree of thousands of nodes does not hold thousands of hidden icons.
	const renderMode = getTreeRenderMode();
</script>

{#if renderMode === 'display'}
	{@render children?.()}
{/if}
