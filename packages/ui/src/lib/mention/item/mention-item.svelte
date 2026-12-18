<!-- The item type is free: an `any` default lets a snippet read the fields of its item. -->
<!-- eslint-disable-next-line @typescript-eslint/no-explicit-any -->
<script lang="ts" generics="T = any">
	import { untrack, type ComponentProps } from 'svelte';
	import ListBoxItem from '../../listbox/item/listbox-item.svelte';
	import { useMentionContext } from '../root/context.js';

	/**
	 * Mention.Item - one option of the suggestions. A press, `Enter` or `Tab` on the active option
	 * inserts the token of its item.
	 */
	type MentionItemProps = Omit<
		ComponentProps<typeof ListBoxItem>,
		| 'id'
		| 'customId'
		| 'disableFocusHandling'
		| 'isFocusedOverride'
		| 'isFocusVisibleOverride'
		| 'onItemSelect'
		| 'onResolvedTextValue'
		| 'onItemHoverStart'
		| 'scrollOnFocus'
		| 'isParentDisabled'
		| 'forwardedProps'
		| 'pressed'
	> & {
		/** The item of this option, from the `items` of the trigger. */
		item: T;
	};

	let {
		item,
		textValue,
		disabled = false,
		class: className,
		children,
		...props
	}: MentionItemProps = $props();

	const ctx = useMentionContext('Mention.Item');
	const controller = ctx.controller;

	const key = $derived(controller.keyOf(item));
	const active = $derived(controller.activeKey === key);

	$effect(() => {
		const current = key;
		const isDisabled = disabled;
		untrack(() => controller.setDisabled(current, isDisabled));
		return () => untrack(() => controller.setDisabled(current, false));
	});

	function handleSelect() {
		controller.select(key);
	}

	function handleHover() {
		if (!disabled) controller.setActive(key);
	}
</script>

<ListBoxItem
	id={key}
	textValue={textValue ?? controller.tokenOf(item).label}
	{disabled}
	class={className}
	{children}
	forwardedProps={props}
	customId={controller.optionId(key)}
	disableFocusHandling={true}
	isFocusedOverride={active}
	isFocusVisibleOverride={active}
	onItemSelect={handleSelect}
	onItemHoverStart={handleHover}
	scrollOnFocus={true}
/>
