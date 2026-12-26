<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import { requireDrawerContext } from '../root/context.js';

	/**
	 * Drawer.Title — the panel's accessible name.
	 *
	 * Registers its id with the root, which hands it to `Drawer.Content` as
	 * `aria-labelledby`. Writing a bare heading instead leaves the drawer unnamed:
	 * a `role="dialog"` takes its name from `aria-labelledby`/`aria-label`, never
	 * from the text inside it.
	 */
	type DrawerTitleProps = {
		/** The name of the drawer. */
		children?: Snippet;
		/** The CSS class names of the heading. */
		class?: string;
		/** Replaces the id that the component makes. */
		id?: string;
	} & Omit<HTMLAttributes<HTMLHeadingElement>, 'class' | 'children' | 'id'>;

	let { children, class: className = '', id: idProp, ...restProps }: DrawerTitleProps = $props();

	const ctx = requireDrawerContext('Drawer.Title');
	const generatedId = $props.id();
	// The first title takes the id that the server gave to the content (see `Drawer.Content`).
	const defaultId = untrack(() => (ctx.labelledBy ? generatedId : ctx.titleId));
	const id = $derived(idProp ?? defaultId);

	// Registered at setup: a second title then sees that the first one took the id.
	registerAtSetup(
		(key) => ctx.registerLabel(key),
		() => id
	);
</script>

<h2 {id} class={className} data-drawer-title {...restProps}>
	{#if children}
		{@render children()}
	{/if}
</h2>
