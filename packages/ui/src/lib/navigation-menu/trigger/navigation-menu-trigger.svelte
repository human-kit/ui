<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { focusPressed } from '../../primitives/focus-pressed.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
	import { useNavigationMenuItem } from '../root/context.svelte.js';

	/**
	 * NavigationMenu.Trigger - The button that opens the panel of its item.
	 */
	type NavigationMenuTriggerProps = {
		/**
		 * Disables the trigger.
		 * @default false
		 */
		disabled?: boolean;
		/** The content of the button. */
		children?: Snippet;
		/** The CSS class names of the button. */
		class?: string;
		/** A bindable reference to the button element. */
		element?: HTMLButtonElement | null;
	} & Omit<
		HTMLButtonAttributes,
		'type' | 'class' | 'children' | 'disabled' | 'aria-expanded' | 'aria-controls'
	>;

	let {
		disabled = false,
		children,
		class: className,
		element: elementProp = $bindable(),
		onclick: onClickExternal,
		onpointerenter: onPointerEnterExternal,
		onpointerleave: onPointerLeaveExternal,
		...restProps
	}: NavigationMenuTriggerProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element = $state.raw<HTMLButtonElement | null>(null);

	const item = useNavigationMenuItem('NavigationMenu.Trigger');
	const menu = item.root;

	function startHover(event: PointerEvent) {
		if (!disabled) menu.enterTrigger(item, event);
	}

	onDestroy(() => leaveHoverRow(item));

	$effect(() => {
		item.trigger = element;
		return () => (item.trigger = null);
	});
</script>

<ButtonRoot
	{...restProps}
	bind:element={() => element, (node) => (elementProp = element = node ?? null)}
	class={className}
	type="button"
	{disabled}
	aria-expanded={item.isOpen}
	aria-controls={item.isOpen ? item.panelId : undefined}
	data-navigation-menu-trigger="true"
	data-state={item.isOpen ? 'open' : 'closed'}
	onclick={(event) => {
		focusPressed(event);
		onClickExternal?.(event);
		menu.press(item, event);
	}}
	onpointerenter={(event) => {
		onPointerEnterExternal?.(event);
		// A panel that covered this trigger can go away under a pointer at rest: that is no hover.
		const row = { key: item, start: startHover, stop: () => {} };
		if (enterHoverRow(event, row)) startHover(event);
	}}
	onpointerleave={(event) => {
		onPointerLeaveExternal?.(event);
		leaveHoverRow(item);
		menu.leaveTrigger(item, event);
	}}
	{children}
/>
{#if item.isOpen && menu.viewport}
	<!-- The panel is in the viewport: here a screen reader finds it after its trigger. -->
	<span aria-owns={item.panelId}></span>
{/if}
