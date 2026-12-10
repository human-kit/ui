<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import MenuItemBase from '../item/menu-item-base.svelte';
	import { useMenuRadioGroupContext } from '../radio-group/context.js';

	/**
	 * Menu.RadioItem - One choice of a Menu.RadioGroup (role="menuitemradio").
	 */
	type MenuRadioItemProps = {
		/**
		 * The value that the group gets when the user checks this item. It is not the identifier for
		 * the keyboard, thus two groups can use the same values.
		 */
		value: string;
		/** Disables the item. */
		disabled?: boolean;
		/**
		 * Replaces the `closeOnSelect` value of the RadioGroup and of the Root, for this item. The
		 * default closes the menu, as a Menu.Item does.
		 */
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

	let {
		value,
		disabled = false,
		closeOnSelect,
		element = $bindable<HTMLElement | null>(null),
		...restProps
	}: MenuRadioItemProps = $props();

	const group = useMenuRadioGroupContext('Menu.RadioItem');
</script>

<MenuItemBase
	role="menuitemradio"
	checked={group.value === value}
	disabled={disabled || group.disabled}
	closeOnSelect={closeOnSelect ?? group.closeOnSelect}
	onAction={() => group.select(value)}
	bind:element
	{...restProps}
/>
