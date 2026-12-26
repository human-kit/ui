<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import MenuGroup from '../group/menu-group.svelte';
	import { setMenuRadioGroupContext } from './context.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Menu.RadioGroup - A group of Menu.RadioItem parts where one item is checked (role="group").
	 */
	type MenuRadioGroupProps = {
		/** The value of the checked item. Use `bind:value`, or give it with `onValueChange`. */
		value?: string;
		/** The value of the checked item at the start, for when the component holds the state. */
		defaultValue?: string;
		/** The component calls it with the new value when the user checks a different item. */
		onValueChange?: (value: string) => void;
		/**
		 * Closes the menu when the user checks an item, for the items that do not set their own
		 * value. Without it, the items use the `closeOnSelect` value of the Root.
		 */
		closeOnSelect?: boolean;
		/** Disables all of the items in the group. */
		disabled?: boolean;
		/** The items and an optional Menu.GroupLabel. */
		children?: Snippet;
		/** The CSS class names of the group. */
		class?: string;
		/** A bindable reference to the group element. */
		element?: HTMLElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'>;

	let {
		value: valueProp = $bindable(),
		defaultValue,
		onValueChange,
		closeOnSelect,
		disabled = false,
		element = $bindable(),
		...restProps
	}: MenuRadioGroupProps = $props();

	const keptValue = keptProp(
		() => [restProps.valueOf(), restProps],
		'value',
		() => valueProp,
		(next) => (valueProp = next)
	);

	let valueInternal = $state(untrack(() => defaultValue));
	const isControlled = $derived(keptValue.value !== undefined);
	const currentValue = $derived(isControlled ? keptValue.value : valueInternal);

	setMenuRadioGroupContext({
		get value() {
			return currentValue;
		},
		get closeOnSelect() {
			return closeOnSelect;
		},
		get disabled() {
			return disabled;
		},
		select(next) {
			if (next === currentValue) return;
			if (isControlled) {
				keptValue.value = next;
			} else {
				valueInternal = next;
			}
			onValueChange?.(next);
		}
	});
</script>

<MenuGroup bind:element data-menu-radio-group="true" {...restProps} />
