<script lang="ts">
	import type { Box } from './box.svelte.js';
	let { box }: { box: Box } = $props();
</script>

{#key box.keyed && box.ctx.key}{#if box.component}{@const C = box.component}<C
			{...box.ctx}
		/>{:else if box.snippet}{@render box.snippet(box.ctx)}{/if}{/key}
