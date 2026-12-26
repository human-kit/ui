<script lang="ts">
	import type { Snippet } from 'svelte';
	import Pass from './render-twice-pass.svelte';

	// Only for the server: see `render-twice.ts`.
	let { snippet, again }: { snippet: Snippet; again: () => boolean } = $props();
	// A child that sets a bound value makes the server render this component again.
	let done = $state<boolean>();
</script>

<Pass {snippet} {again} bind:done />
