<script lang="ts">
	import { createCollapseTransition } from './collapse-transition.svelte.js';

	let {
		initialOpen = false,
		forceMount = false,
		duration = 120
	}: { initialOpen?: boolean; forceMount?: boolean; duration?: number } = $props();

	let open = $state((() => initialOpen)());
	let panelRef = $state<HTMLDivElement | null>(null);

	const collapse = createCollapseTransition(
		() => open,
		() => forceMount
	);

	// The panels follow `open` in their template effect; this fixture follows it in an effect.
	$effect.pre(() => collapse.follow());

	$effect(() => {
		collapse.setPanel(panelRef);
	});
</script>

<button data-testid="toggle" type="button" onclick={() => (open = !open)}>toggle</button>

<div
	bind:this={panelRef}
	data-testid="panel"
	data-mounted={collapse.mounted}
	data-status={collapse.status ?? 'idle'}
	style="overflow: hidden; transition: height {duration}ms; height: {collapse.status ===
		'starting' || collapse.status === 'ending'
		? 0
		: (collapse.height ?? 0)}px"
>
	{#if collapse.mounted}
		<div style="height: 40px">content</div>
	{/if}
</div>
