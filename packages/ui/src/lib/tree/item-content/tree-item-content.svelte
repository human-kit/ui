<script lang="ts">
	import { getTreeRenderMode } from '../root/render-mode.js';
	import type { TreeItemContentProps } from '../types.js';

	let { children }: TreeItemContentProps = $props();

	// Besides its row, `Tree.Item` runs its content in a hidden pass on the server, while hydrating,
	// and on open branches. Only the Tree parts know to stay silent there; this lets any other
	// markup do the same, so that pass does not hold a hidden copy of every icon.
	const renderMode = getTreeRenderMode();
</script>

{#if renderMode === 'display'}
	{@render children?.()}
{/if}
