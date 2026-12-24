<script lang="ts">
	import type { Snippet } from 'svelte';

	// One render of `renderTwice`, only for the server.
	type Props = { snippet: Snippet; again: () => boolean; done?: boolean };
	let { snippet, again, done = $bindable() }: Props = $props();

	// `{@render}` is the only thing in the markup: anything after it writes a marker in the HTML that
	// the client does not have.
	const pass = ((...args: Parameters<Snippet>) => {
		const result = snippet(...args);
		if (!done && again()) done = true;
		return result;
	}) as unknown as Snippet;
</script>

{@render pass()}
