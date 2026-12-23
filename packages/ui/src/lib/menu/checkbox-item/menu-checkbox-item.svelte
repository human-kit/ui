<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import { createMenuItemState } from '../item/menu-item-state.svelte.js';
	import { setMenuItemCheckedContext } from '../item/checked-context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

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

	const generatedId = $props.id();

	let {
		checked: checkedProp = $bindable(),
		defaultChecked = false,
		onCheckedChange,
		value,
		disabled = false,
		closeOnSelect = false,
		textValue,
		children,
		class: className = '',
		element = $bindable(),
		onclick,
		onpointerdown,
		onkeydown,
		onpointerenter,
		onpointerleave,
		...restProps
	}: MenuCheckboxItemProps = $props();

	const keptChecked = keptProp(
		() => [restProps.valueOf(), restProps],
		'checked',
		() => checkedProp,
		(next) => (checkedProp = next)
	);

	let checkedInternal = $state(untrack(() => defaultChecked));
	const isControlled = $derived(keptChecked.value !== undefined);
	const isChecked = $derived(isControlled ? keptChecked.value === true : checkedInternal);
	const isDisabled = $derived(disabled);

	function toggle() {
		const next = !isChecked;
		if (isControlled) {
			keptChecked.value = next;
		} else {
			checkedInternal = next;
		}
		onCheckedChange?.(next);
	}

	setMenuItemCheckedContext({
		get checked() {
			return isChecked;
		}
	});

	const item = createMenuItemState({
		part: 'Menu.CheckboxItem',
		generatedId,
		getValue: () => value,
		getTextValue: () => textValue,
		getDisabled: () => isDisabled,
		getCloseOnSelect: () => closeOnSelect,
		getOnAction: () => toggle,
		getElement: () => itemRef,
		getHandlers: () => ({ onclick, onpointerdown, onkeydown, onpointerenter, onpointerleave })
	});

	let itemRef: HTMLElement | null = $state(null);

	$effect(() => {
		element = itemRef;
	});
</script>

<div
	bind:this={itemRef}
	class={className}
	role="menuitemcheckbox"
	tabindex={item.isHighlighted ? 0 : -1}
	aria-checked={isChecked ? 'true' : 'false'}
	data-checked={isChecked || undefined}
	data-state={isChecked ? 'checked' : 'unchecked'}
	data-navigation-item
	data-item-id={item.itemId}
	data-item-id-type={item.idType}
	data-text-value={textValue}
	data-disabled={isDisabled || undefined}
	aria-disabled={isDisabled || undefined}
	data-highlighted={item.isHighlighted || undefined}
	data-pressed={item.isPressed || undefined}
	onclick={item.handleClick}
	onpointerdown={item.handlePointerDown}
	onkeydown={item.handleKeyDown}
	onpointerenter={item.handlePointerEnter}
	onpointerleave={item.handlePointerLeave}
	{...restProps}
>
	{@render children?.()}
</div>
