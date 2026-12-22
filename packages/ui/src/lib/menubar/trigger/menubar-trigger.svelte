<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { useMenuContext } from '../../menu/index.js';
	import { registerAtSetup } from '../../primitives/register-at-setup.svelte.js';
	import {
		useMenubarContext,
		useMenubarMenuContext,
		type MenubarEntry
	} from '../root/context.svelte.js';

	/**
	 * Menubar.Trigger - The name of a menu in the bar (role="menuitem"). It opens the menu.
	 */
	type MenubarTriggerProps = {
		/** The text for the typeahead of the bar. Without it, the component uses the text content. */
		textValue?: string;
		/** The content of the trigger. */
		children?: Snippet;
		/** The CSS class names of the trigger. */
		class?: string;
		/** A bindable reference to the trigger element. */
		element?: HTMLButtonElement | null;
	} & Omit<
		HTMLButtonAttributes,
		| 'type'
		| 'class'
		| 'children'
		| 'disabled'
		| 'role'
		| 'tabindex'
		| 'aria-haspopup'
		| 'aria-expanded'
	>;

	let {
		textValue,
		children,
		class: className,
		element = $bindable<HTMLButtonElement | null>(null),
		id,
		onclick: onClickExternal,
		onkeydown: onKeydownExternal,
		onfocusin: onFocusInExternal,
		onpointerenter: onPointerEnterExternal,
		...restProps
	}: MenubarTriggerProps = $props();

	const bar = useMenubarContext('Menubar.Trigger');
	const menu = useMenuContext('Menubar.Trigger');
	const item = useMenubarMenuContext('Menubar.Trigger');

	// The panel, which mounts later, takes its name from the trigger.
	const triggerId = $derived(id ?? item.triggerId);
	item.triggerId = untrack(() => triggerId);

	let buttonRef: HTMLButtonElement | null = $state(null);

	const entry: MenubarEntry = {
		get value() {
			return item.value;
		},
		menu,
		get element() {
			return buttonRef;
		},
		get disabled() {
			return item.disabled;
		}
	};

	// At setup, so that the server gives the tab stop to the first enabled trigger.
	registerAtSetup(
		() => bar.register(entry),
		() => item.value
	);

	// `untrack` keeps the trigger of the menu out of the dependencies: the cleanup writes it.
	$effect(() => {
		const node = buttonRef;
		element = node;
		untrack(() => menu.setTriggerRef(node));
		return () => untrack(() => menu.setTriggerRef(null));
	});
</script>

<ButtonRoot
	{...restProps}
	bind:element={buttonRef}
	id={triggerId}
	class={className}
	type="button"
	role="menuitem"
	tabindex={bar.tabStop === item.value ? 0 : -1}
	disabled={item.disabled}
	pressed={menu.isOpen || undefined}
	aria-haspopup="menu"
	aria-expanded={menu.isOpen}
	data-menubar-trigger="true"
	data-state={menu.isOpen ? 'open' : 'closed'}
	data-text-value={textValue}
	onclick={(event) => {
		if (bar.value !== null && !menu.isOpen) bar.switchTo(entry, 'trigger-press', null, event);
		else menu.toggle('trigger-press', event);
		onClickExternal?.(event);
	}}
	onkeydown={(event) => {
		bar.handleTriggerKeydown(event, entry);
		onKeydownExternal?.(event);
	}}
	onfocusin={(event) => {
		bar.setCurrent(item.value);
		onFocusInExternal?.(event);
	}}
	onpointerenter={(event) => {
		// Once a menu is open, a pointer that goes over a different name opens that menu.
		if (event.pointerType !== 'touch' && bar.value !== null && !item.disabled) {
			bar.switchTo(entry, 'hover', null, event);
		}
		onPointerEnterExternal?.(event);
	}}
	{children}
/>
