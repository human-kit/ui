<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onDestroy, untrack } from 'svelte';
	import { setMenuContext, useMenuContext, type MenuOpenChangeDetails } from '../root/context.js';
	import { createMenuState } from '../root/menu-state.svelte.js';
	import { keptProp } from '../../primitives/kept-prop.svelte.js';

	/**
	 * Menu.SubmenuRoot - Provides a nested menu context for a submenu.
	 * Must be used inside a parent Menu.Content.
	 */
	type MenuSubmenuRootProps = {
		/** The open state. */
		open?: boolean;
		/** The open state at the start, for when the component controls the state. */
		defaultOpen?: boolean;
		/** The component calls it when the open state changes. */
		onOpenChange?: (open: boolean, details: MenuOpenChangeDetails) => void;
		/**
		 * At the last item, the arrow keys move the focus to the first item. The default comes from the
		 * menu above it.
		 */
		loop?: boolean;
		/** Starts the typeahead. The default comes from the menu above it. */
		typeahead?: boolean;
		/** Closes the menu when the user selects an item. The default comes from the menu above it. */
		closeOnSelect?: boolean;
		/** The reference to the submenu trigger element. */
		triggerRef?: HTMLElement | null;
		children?: Snippet;
	};

	let {
		open: openProp = $bindable(),
		defaultOpen = false,
		onOpenChange,
		loop,
		typeahead,
		closeOnSelect,
		triggerRef = $bindable(),
		children,
		...rest
	}: MenuSubmenuRootProps = $props();

	const keptOpen = keptProp(
		() => [rest.valueOf(), rest],
		'open',
		() => openProp,
		(next) => (openProp = next)
	);

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let ownTrigger = $state.raw<HTMLElement | null>(null);
	const currentTrigger = $derived(triggerRef === undefined ? ownTrigger : triggerRef);

	const parent = useMenuContext('Menu.SubmenuRoot');

	const { ctx, destroy } = createMenuState({
		getOpen: () => keptOpen.value,
		setOpen: (value) => (keptOpen.value = value),
		defaultOpen: untrack(() => defaultOpen),
		getOnOpenChange: () => onOpenChange,
		getLoop: () => loop ?? parent.loop,
		getTypeahead: () => typeahead ?? parent.typeahead,
		getCloseOnSelect: () => closeOnSelect ?? parent.closeOnSelect,
		getTriggerRef: () => currentTrigger,
		setTriggerRefProp: (el) => (ownTrigger = triggerRef = el),
		parent,
		layer: parent.layer + 1
	});

	setMenuContext(ctx);

	// Keep the parent informed so it can close sibling submenus and itself correctly.
	$effect(() => {
		if (ctx.isOpen) {
			parent.notifyChildOpen(ctx);
		} else {
			parent.notifyChildClose(ctx);
		}
	});

	onDestroy(() => {
		parent.notifyChildClose(ctx);
		destroy();
	});
</script>

{#if children}
	{@render children()}
{/if}
