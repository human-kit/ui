<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import MenuItemBase from './menu-item-base.svelte';

	/**
	 * Menu.Item - An interactive menu item (role="menuitem").
	 */
	type MenuItemProps = {
		/**
		 * The stable identifier, for the typeahead and the keyboard. If you give none, the component
		 * makes one.
		 */
		value?: string | number;
		/** The component calls it when the user activates the item. */
		onAction?: (event?: Event) => void;
		/** Disables the item. */
		disabled?: boolean;
		/** Replaces the `closeOnSelect` value of the Root, for this item. */
		closeOnSelect?: boolean;
		/** The text for the typeahead. Without it, the component uses the text content of the item. */
		textValue?: string;
		/** The content of the item. */
		children?: Snippet;
		/** The CSS class names of the item. */
		class?: string;
		/** A bindable reference to the item element. */
		element?: HTMLElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'>;

	let { element = $bindable<HTMLElement | null>(null), ...restProps }: MenuItemProps = $props();
</script>

<MenuItemBase role="menuitem" bind:element {...restProps} />
