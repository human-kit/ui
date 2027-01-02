<!-- Generic over the payload so it lines up with the handle it pushes into. -->
<script lang="ts" generics="Payload = unknown">
	import { untrack, type Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { getDrawerContext } from '../root/context.js';
	import type { DrawerHandle } from '../root/handle.svelte.js';

	// Not exported: a generic component cannot re-export a type that mentions its own
	// type parameter. The public `DrawerTriggerProps` comes from `ComponentProps` in
	// the index, which resolves the generic properly anyway.
	type DrawerTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'class' | 'children' | 'aria-haspopup' | 'aria-expanded'
	> & {
		/** The name on the button. */
		children?: Snippet;
		/** The CSS class names of the button. */
		class?: string;
		/** A bindable reference to the button element. */
		element?: HTMLButtonElement | null;
		/**
		 * Opens the drawer through a separate object, and not through the context. Thus the trigger can
		 * be at any position in the tree. Read `createDrawerHandle`.
		 */
		handle?: DrawerHandle<Payload>;
		/** The value that goes to the `children` snippet of the drawer when this trigger opens it. */
		payload?: Payload;
	};

	type DrawerTriggerMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};

	let {
		children,
		class: className,
		element: elementProp = $bindable(),
		handle,
		payload,
		onclick: onClickExternal,
		...restProps
	}: DrawerTriggerProps = $props();

	// Kept here too: without a binding, Svelte drops a value written to a prop when the props change.
	let element: HTMLButtonElement | null = null;

	// With a handle the trigger is usually OUTSIDE the root, so context is optional;
	// without one it is the only way to reach the drawer, and its absence is a bug.
	// Context can only be read during init, so `handle` is read untracked — a handle
	// swapped later would not change which mechanism this trigger uses anyway.
	const ctx = getDrawerContext();
	if (!ctx && !untrack(() => handle)) {
		throw new Error('Drawer.Trigger must be used inside a Drawer.Root, or given a `handle`.');
	}

	// One handle can have many triggers, and only the one that opened the drawer shows it. Code that
	// opens the drawer can give no trigger.
	const isOpen = $derived(
		handle
			? handle.isOpen && (!handle.trigger || handle.trigger === element)
			: (ctx?.isOpen ?? false)
	);

	function handleClick(event: DrawerTriggerMouseEvent) {
		if (handle) {
			handle.toggle(payload, element);
		} else {
			// A root can have more triggers: the focus goes back to this one.
			ctx?.setTriggerRef(event.currentTarget);
			ctx?.toggle();
		}
		onClickExternal?.(event);
	}

	// The element goes to the root through the binding itself: a state and an effect per trigger
	// did only that. A handled trigger records itself on the handle at click time instead: with
	// many triggers sharing one drawer, the last one to mount is not the one focus should return
	// to.
	function getElement() {
		return element;
	}
	function setElement(node: HTMLButtonElement | null) {
		elementProp = element = node;
		if (node && !handle) ctx?.setTriggerRef(node);
	}
</script>

<ButtonRoot
	{...restProps}
	bind:element={getElement, setElement}
	class={className}
	type="button"
	pressed={isOpen || undefined}
	aria-haspopup="dialog"
	aria-expanded={isOpen}
	data-drawer-trigger="true"
	onclick={handleClick}
>
	{@render children?.()}
</ButtonRoot>
