<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes } from 'svelte/elements';
	import { pressable, trackPress } from '../../primitives/press.js';
	import { useNavigationMenuContext } from '../root/context.svelte.js';

	/**
	 * NavigationMenu.Link - A link of the list or of a panel (`<a>`).
	 */
	type NavigationMenuLinkProps = {
		/**
		 * Marks the link of the page that the user is on, with `aria-current="page"`.
		 * @default false
		 */
		active?: boolean;
		/**
		 * Closes the open panel after a press on the link.
		 * @default true
		 */
		closeOnClick?: boolean;
		/** The content of the link. */
		children?: Snippet;
		/** The CSS class names of the link. */
		class?: string;
		/** A bindable reference to the link element. */
		element?: HTMLAnchorElement | null;
	} & Omit<HTMLAnchorAttributes, 'class' | 'children'>;

	let {
		active = false,
		closeOnClick = true,
		children,
		class: className,
		element = $bindable(),
		onclick: onClickExternal,
		...restProps
	}: NavigationMenuLinkProps = $props();

	const menu = useNavigationMenuContext('NavigationMenu.Link');
</script>

<a
	aria-current={active ? 'page' : undefined}
	{...restProps}
	bind:this={() => element, (node) => (element = pressable(node, trackPress))}
	class={className}
	data-navigation-menu-link="true"
	data-active={active || undefined}
	onclick={(event) => {
		onClickExternal?.(event);
		// A press that opens a new tab or a new window leaves this page as it is.
		const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
		if (closeOnClick && !opensElsewhere) menu.closeAll(event);
	}}
>
	{@render children?.()}
</a>
