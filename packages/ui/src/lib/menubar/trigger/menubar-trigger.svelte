<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { onDestroy, untrack } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { useMenuContext } from '../../menu/index.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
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
		element = $bindable(),
		id,
		onclick: onClickExternal,
		onkeydown: onKeydownExternal,
		onfocusin: onFocusInExternal,
		onpointerenter: onPointerEnterExternal,
		onpointerleave: onPointerLeaveExternal,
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

	// Once a menu is open, a pointer that goes over a different name opens that menu.
	function switchOnHover(event: PointerEvent) {
		if (event.pointerType !== 'touch' && bar.value !== null && !item.disabled) {
			bar.switchTo(entry, 'hover', null, event);
		}
	}

	onDestroy(() => leaveHoverRow(entry));

	// `untrack` keeps the trigger of the menu out of the dependencies: the cleanup writes it.
	$effect(() => {
		const node = buttonRef;
		untrack(() => menu.setTriggerRef(node));
		return () => untrack(() => menu.setTriggerRef(null));
	});
</script>

<ButtonRoot
	{...restProps}
	bind:element={() => buttonRef, (node) => (element = buttonRef = node ?? null)}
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
		// A panel that covered this trigger can go away under a pointer at rest: that is no hover.
		const row = { key: entry, start: switchOnHover, stop: () => {} };
		if (enterHoverRow(event, row)) switchOnHover(event);
		onPointerEnterExternal?.(event);
	}}
	onpointerleave={(event) => {
		leaveHoverRow(entry);
		onPointerLeaveExternal?.(event);
	}}
	{children}
/>
