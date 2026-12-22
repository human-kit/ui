<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLLiAttributes } from 'svelte/elements';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import {
		NavigationMenuItemState,
		setNavigationMenuItem,
		useNavigationMenuContext,
		type NavigationMenuValue
	} from '../root/context.svelte.js';

	/**
	 * NavigationMenu.Item - One entry of the list (`<li>`): a link, or a trigger with its panel.
	 */
	type NavigationMenuItemProps = {
		/** The value of this item in the menu. If you give none, the component makes one. */
		value?: NavigationMenuValue;
		/** A NavigationMenu.Link, or a NavigationMenu.Trigger and a NavigationMenu.Content. */
		children?: Snippet;
		/** The CSS class names of the item. */
		class?: string;
		/** A bindable reference to the item element. */
		element?: HTMLLIElement | null;
	} & Omit<HTMLLiAttributes, 'class' | 'children' | 'value'>;

	const generatedId = $props.id();

	let {
		value,
		children,
		class: className,
		element = $bindable<HTMLLIElement | null>(null),
		...restProps
	}: NavigationMenuItemProps = $props();

	const menu = useNavigationMenuContext('NavigationMenu.Item');
	const item = setNavigationMenuItem(
		new NavigationMenuItemState(menu, generatedId, () => value ?? generatedId)
	);
	registerAtSetup(
		() => menu.register(item),
		() => item.value
	);
</script>

<li
	{...restProps}
	bind:this={element}
	class={className}
	data-navigation-menu-item="true"
	data-state={item.isOpen ? 'open' : 'closed'}
>
	{@render children?.()}
</li>
