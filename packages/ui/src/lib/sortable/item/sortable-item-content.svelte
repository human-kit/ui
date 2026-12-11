<script lang="ts">
	import { untrack, type Snippet } from 'svelte';

	/**
	 * The content of a `Sortable.Item`, for internal use only.
	 *
	 * On the server, the item writes its attributes before its children render, thus before a
	 * `Sortable.Handle` in them registers. The server gives a bound value to the parent only when
	 * the value of the parent was undefined, and the parent then renders again: thus the item
	 * renders a second time, which knows the handle, and never a third time. On the client the
	 * write does nothing.
	 */
	let {
		renders = $bindable(),
		connect,
		children
	}: {
		renders?: number;
		connect: (renderAgain: () => void) => void;
		children: Snippet;
	} = $props();

	// The item gives one function for its life, thus a read at the setup is enough.
	untrack(() => connect)(() => {
		renders = 1;
	});
</script>

{@render children()}
