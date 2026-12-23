<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { SWIPE_IGNORE_ATTRIBUTE } from '../../primitives/swipe-gesture.js';

	/**
	 * Drawer.Body — the content region inside the panel.
	 *
	 * Two things happen here that do not happen on the panel itself:
	 *
	 * 1. `overscroll-behavior: contain`, so a scroll that reaches the end of the body
	 *    does not chain out to the page behind the drawer.
	 * 2. A mouse cannot drag the drawer from it. A mouse drag inside the body selects
	 *    text, and the two would compete. A finger has no drag-to-select, so it drags
	 *    the drawer from the body as it does from the rest of the panel. The scroll of
	 *    the body comes first: while the body can scroll in the direction of the finger,
	 *    the finger scrolls it, and the drawer moves only from the end of that scroll.
	 *
	 * Bring your own `overflow`: whether the body scrolls is a layout decision, and
	 * forcing it here would fight consumers whose panel sizes to its content.
	 */
	type DrawerBodyProps = {
		/** The content of the body region. */
		children?: Snippet;
		/** The CSS class names of the body. */
		class?: string;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

	let { children, class: className = '', ...restProps }: DrawerBodyProps = $props();
</script>

<div
	class={className}
	data-drawer-body
	{...{ [SWIPE_IGNORE_ATTRIBUTE]: 'mouse' }}
	style="overscroll-behavior: contain;"
	{...restProps}
>
	{#if children}
		{@render children()}
	{/if}
</div>
