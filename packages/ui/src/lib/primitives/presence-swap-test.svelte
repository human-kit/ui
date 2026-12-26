<script lang="ts">
	import { createPresence } from './presence.svelte.js';

	// Two parts that change places in the layout, such as the panels of a wizard.
	let { exit = '' }: { exit?: string } = $props();

	let current = $state<'a' | 'b'>('a');
	let a = $state<HTMLElement | null>(null);
	let b = $state<HTMLElement | null>(null);
	const presenceA = createPresence(
		() => current === 'a',
		() => a,
		{ initiallyMounted: true }
	);
	const presenceB = createPresence(
		() => current === 'b',
		() => b
	);
</script>

{#if current === 'a' || presenceA.isMounted}
	<div bind:this={a} data-testid="part" style={presenceA.isExiting ? exit : ''}>A</div>
{/if}
{#if current === 'b' || presenceB.isMounted}
	<div bind:this={b} data-testid="part" style={presenceB.isExiting ? exit : ''}>B</div>
{/if}
<button type="button" onclick={() => (current = current === 'a' ? 'b' : 'a')}>Swap</button>
