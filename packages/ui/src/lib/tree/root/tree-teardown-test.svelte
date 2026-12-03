<script lang="ts">
	import type { TreeItemTransition } from '../index.js';
	import TreeTest from './tree-test.svelte';

	let { show = true, itemTransition }: { show?: boolean; itemTransition?: TreeItemTransition } =
		$props();
</script>

<!-- A block around the tree, as a page or a dialog has: it removes the whole tree at once. -->
{#if show}
	<TreeTest {itemTransition} />
{/if}
