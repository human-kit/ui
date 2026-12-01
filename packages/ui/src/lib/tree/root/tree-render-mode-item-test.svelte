<script lang="ts">
	import Tree from '../index.js';
	import type { Snippet } from 'svelte';

	let { id, title, children }: { id: string; title: string; children?: Snippet } = $props();
</script>

<Tree.Item {id} {title}>
	<Tree.ItemContent><span data-icon aria-hidden="true">*</span></Tree.ItemContent>
	<Tree.Label>{title}</Tree.Label>
	{#if children}
		<Tree.Children>{@render children()}</Tree.Children>
	{/if}
</Tree.Item>
