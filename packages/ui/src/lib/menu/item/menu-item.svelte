<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { createMenuItemState } from './menu-item-state.svelte.js';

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

	const generatedId = $props.id();

	let {
		value,
		onAction,
		disabled = false,
		closeOnSelect,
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
	}: MenuItemProps = $props();

	const isDisabled = $derived(disabled);

	const item = createMenuItemState({
		part: 'Menu.Item',
		generatedId,
		getValue: () => value,
		getTextValue: () => textValue,
		getDisabled: () => isDisabled,
		getCloseOnSelect: () => closeOnSelect,
		getOnAction: () => onAction,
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
	role="menuitem"
	tabindex={item.isHighlighted ? 0 : -1}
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
