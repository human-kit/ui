<script lang="ts">
	import { onDestroy } from 'svelte';
	import { getTreeRenderMode } from '../root/render-mode.js';
	import { getTreeItemBuildContext, useTreeItemBuildContext } from '../item/build-context.js';
	import type { TreeChildrenProps } from '../types.js';

	let { children }: TreeChildrenProps = $props();

	const renderMode = getTreeRenderMode();
	const item = renderMode === 'collect' ? useTreeItemBuildContext() : getTreeItemBuildContext();

	// Being here is what makes the item a branch, open or closed, on the row and in the hidden pass.
	const release = item?.retainChildren();
	onDestroy(() => release?.());

	// The nested items mount in the hidden pass only, and only while they can be seen: a closed
	// branch costs nothing below it.
	const mountsChildren = $derived(
		renderMode === 'collect' && (item?.shouldMountChildren?.() ?? false)
	);
</script>

{#if mountsChildren}
	{@render children?.()}
{/if}
