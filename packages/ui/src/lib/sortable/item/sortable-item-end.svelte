<script lang="ts">
	import { untrack } from 'svelte';

	/**
	 * The end of the content of a `Sortable.Item`, for internal use only. It renders nothing.
	 *
	 * It runs after the content of the item, thus after a `Sortable.Handle` in that content
	 * registered, and it tells the item so.
	 *
	 * On the server, the item writes its attributes before its content renders, thus before it
	 * knows its handle. The server gives a bound value to the parent only when the value of the
	 * parent was undefined, and the parent then renders again: thus an item with a handle renders
	 * a second time, which knows the handle, and never a third time. On the client the write does
	 * nothing.
	 */
	let {
		renders = $bindable(),
		settle
	}: {
		renders?: number;
		/** Returns 1 when the item must render again, on the server only. */
		settle: () => number | undefined;
	} = $props();

	// The item gives one function for its life, thus a read at the setup is enough.
	renders = untrack(() => settle)();
</script>
