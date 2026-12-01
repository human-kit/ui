<script lang="ts">
	import { onDestroy, untrack } from 'svelte';

	// Counts the live mounts of each item's content, wherever it runs: the hidden pass or a row.
	let { id }: { id: string } = $props();

	type Registry = { __treeContentMounts?: Map<string, number> };
	const registry = globalThis as Registry;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a test counter read outside Svelte, not state
	const mounts = (registry.__treeContentMounts ??= new Map());
	const key = untrack(() => id);
	mounts.set(key, (mounts.get(key) ?? 0) + 1);
	onDestroy(() => mounts.set(key, (mounts.get(key) ?? 1) - 1));
</script>
