<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { useNavigationMenuContext } from '../root/context.svelte.js';

	/**
	 * NavigationMenu.List - The list of the items (`<ul>`).
	 */
	type NavigationMenuListProps = {
		/** The NavigationMenu.Item parts. */
		children?: Snippet;
		/** The CSS class names of the list. */
		class?: string;
		/** A bindable reference to the list element. */
		element?: HTMLUListElement | null;
	} & Omit<HTMLAttributes<HTMLUListElement>, 'class' | 'children'>;

	let {
		children,
		class: className,
		element = $bindable<HTMLUListElement | null>(null),
		...restProps
	}: NavigationMenuListProps = $props();

	const menu = useNavigationMenuContext('NavigationMenu.List');
</script>

<ul
	{...restProps}
	bind:this={element}
	class={className}
	data-navigation-menu-list="true"
	data-orientation={menu.orientation}
>
	{@render children?.()}
</ul>
