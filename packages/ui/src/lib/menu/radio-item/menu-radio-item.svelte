<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { createMenuItemState } from '../item/menu-item-state.svelte.js';
	import { setMenuItemCheckedContext } from '../item/checked-context.js';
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

	const generatedId = $props.id();

	let {
		value,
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
	}: MenuRadioItemProps = $props();

	const group = useMenuRadioGroupContext('Menu.RadioItem');

	const isChecked = $derived(group.value === value);
	const isDisabled = $derived(disabled || group.disabled);

	setMenuItemCheckedContext({
		get checked() {
			return isChecked;
		}
	});

	const item = createMenuItemState({
		part: 'Menu.RadioItem',
		generatedId,
		getValue: () => undefined,
		getTextValue: () => textValue,
		getDisabled: () => isDisabled,
		getCloseOnSelect: () => closeOnSelect ?? group.closeOnSelect,
		getOnAction: () => () => group.select(value),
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
	role="menuitemradio"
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
