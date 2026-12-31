<script lang="ts">
	import type { Component, Snippet } from 'svelte';

	// Only for the server: see `render-twice.ts`.
	let { snippet, again }: { snippet: Snippet; again: () => boolean } = $props();
	// A child that sets a bound value makes the server render this component again.
	let done = $state<boolean>();

	// The child is a plain function that keeps its props.
	let bound: { done?: boolean };
	const Hold = ((_: unknown, props: { done?: boolean }) => {
		bound = props;
	}) as unknown as Component<{ done?: boolean }, object, 'done'>;
	// The child renders only in a pass that the server drops, thus nothing of it stays in the HTML:
	// a dev server writes a marker after a component, and the client does not have it. It is not in a
	// `<svelte:head>`: an old Svelte gives the blocks of the head to the components by their order.
	const pass = ((...args: Parameters<Snippet>) => {
		const result = snippet(...args);
		if (!done && again()) {
			(hold as unknown as (...passed: unknown[]) => void)(...args);
			bound.done = true;
		}
		return result;
	}) as unknown as Snippet;
</script>

{#snippet hold()}<Hold bind:done />{/snippet}

{@render pass()}
