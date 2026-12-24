<script lang="ts">
	import type { Snippet } from 'svelte';
	import { MenuRoot, type MenuOpenChangeDetails } from '../../menu/index.js';
	import {
		setMenubarMenuContext,
		useMenubarContext,
		type MenubarValue
	} from '../root/context.svelte.js';

	/**
	 * Menubar.Menu - One menu of the bar. It holds a Menubar.Trigger and a Menubar.Content.
	 */
	type MenubarMenuProps = {
		/** The value of this menu in the bar. If you give none, the component makes one. */
		value?: MenubarValue;
		/**
		 * Disables this menu. The arrow keys go over it.
		 * @default false
		 */
		disabled?: boolean;
		/**
		 * The component calls it when this menu opens or closes. Call `details.cancel()` to stop the
		 * change.
		 */
		onOpenChange?: (open: boolean, details: MenuOpenChangeDetails) => void;
		/**
		 * In the panel, the arrow keys go from the last item to the first item, and from the first item
		 * to the last one.
		 * @default true
		 */
		loop?: boolean;
		/**
		 * In the panel, the text that the user types moves the focus to an item.
		 * @default true
		 */
		typeahead?: boolean;
		/**
		 * Closes the menu when the user selects an item. An item can replace this value.
		 * @default true
		 */
		closeOnSelect?: boolean;
		/** The Menubar.Trigger and the Menubar.Content. */
		children?: Snippet;
	};

	const generatedId = $props.id();

	let {
		value,
		disabled = false,
		onOpenChange,
		loop = true,
		typeahead = true,
		closeOnSelect = true,
		children
	}: MenubarMenuProps = $props();

	const bar = useMenubarContext('Menubar.Menu');
	const menuValue = $derived(value ?? generatedId);

	setMenubarMenuContext({
		get value() {
			return menuValue;
		},
		get disabled() {
			return disabled || bar.disabled;
		},
		triggerId: `${generatedId}-trigger`
	});

	function handleOpenChange(open: boolean, details: MenuOpenChangeDetails) {
		if (!open && bar.redirectPress(details)) return;
		onOpenChange?.(open, details);
		if (!details.isCanceled) bar.report(open ? menuValue : null, details);
	}
</script>

<MenuRoot
	bind:open={() => bar.value === menuValue, (open) => bar.setOpen(menuValue, open)}
	onOpenChange={handleOpenChange}
	{loop}
	{typeahead}
	{closeOnSelect}
	{children}
/>
