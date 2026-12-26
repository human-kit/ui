<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useListBoxContext } from '../../listbox/root/context.js';
	import { useComboBoxContext } from '../root/context.js';

	/**
	 * ComboBox.Empty - Rendered in ComboBox.List while no item matches the search text.
	 */
	type ComboBoxEmptyProps = {
		/** The content while the list is empty. The default is "No results". */
		children?: Snippet;
		class?: string;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

	let { children, ...restProps }: ComboBoxEmptyProps = $props();

	const ctx = useComboBoxContext();
	const listboxCtx = useListBoxContext();

	// The count of the listbox and not `ctx.visibleCount`: the items report to the listbox while
	// they set up, thus the part is not in the DOM for a moment each time the list opens.
	let count = $state(0);

	untrack(() => {
		const stopCount = listboxCtx.subscribeToItemCount((next) => (count = next));
		const unregister = ctx.registerEmptyPart();
		$effect(() => () => {
			stopCount();
			unregister();
		});
	});
</script>

{#if count === 0}
	<!-- In a `role="listbox"` only an option is valid content: a disabled one, as the listbox
	     does with its own placeholder. A role from the consumer replaces these defaults. -->
	<div
		data-empty
		role="option"
		aria-selected={restProps.role === undefined ? 'false' : undefined}
		aria-disabled={restProps.role === undefined ? 'true' : undefined}
		{...restProps}
	>
		{#if children}
			{@render children()}
		{:else}
			No results
		{/if}
	</div>
{/if}
