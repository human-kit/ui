<script lang="ts">
	import { onDestroy } from 'svelte';

	// Counts every mount of an item's content, in a registration pass or on a row, so the
	// benchmark can tell how many times each node's markup is built.
	type Counters = { __treeBenchLive?: number; __treeBenchCreated?: number };
	const counters = globalThis as Counters;
	counters.__treeBenchLive = (counters.__treeBenchLive ?? 0) + 1;
	counters.__treeBenchCreated = (counters.__treeBenchCreated ?? 0) + 1;
	onDestroy(() => {
		counters.__treeBenchLive = (counters.__treeBenchLive ?? 1) - 1;
	});
</script>
