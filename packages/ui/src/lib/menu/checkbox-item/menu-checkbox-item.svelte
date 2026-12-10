<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import MenuItemBase from '../item/menu-item-base.svelte';

	/**
	 * Menu.CheckboxItem - A menu item that turns a setting on or off (role="menuitemcheckbox").
	 */
	type MenuCheckboxItemProps = {
		/** The checked state. Use `bind:checked`, or give it with `onCheckedChange`. */
		checked?: boolean;
		/**
		 * The checked state at the start, for when the component holds the state.
		 * @default false
		 */
		defaultChecked?: boolean;
		/** The component calls it with the new state when the user toggles the item. */
		onCheckedChange?: (checked: boolean) => void;
		/**
		 * The stable identifier, for the typeahead and the keyboard. If you give none, the component
		 * makes one.
		 */
		value?: string | number;
		/** Disables the item. */
		disabled?: boolean;
		/**
		 * Closes the menu when the user toggles the item. The menu stays open by default, so the
		 * user can set more than one item.
		 * @default false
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
		checked = $bindable(),
		defaultChecked = false,
		onCheckedChange,
		closeOnSelect = false,
		element = $bindable<HTMLElement | null>(null),
		...restProps
	}: MenuCheckboxItemProps = $props();

	let checkedInternal = $state(untrack(() => defaultChecked));
	const isControlled = $derived(checked !== undefined);
	const isChecked = $derived(isControlled ? checked === true : checkedInternal);

	function toggle() {
		const next = !isChecked;
		if (isControlled) {
			checked = next;
		} else {
			checkedInternal = next;
		}
		onCheckedChange?.(next);
	}
</script>

<MenuItemBase
	role="menuitemcheckbox"
	checked={isChecked}
	{closeOnSelect}
	onAction={toggle}
	bind:element
	{...restProps}
/>
