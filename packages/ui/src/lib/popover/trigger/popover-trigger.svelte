<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { getPopoverContext } from '../root/context.js';

	export type PopoverTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'class' | 'children' | 'aria-haspopup' | 'aria-expanded'
	> & {
		children?: Snippet;
		class?: string;
		element?: HTMLButtonElement | null;
	};

	type PopoverTriggerMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};

	let {
		children,
		class: className,
		element = $bindable(),
		onclick: onClickExternal,
		...restProps
	}: PopoverTriggerProps = $props();

	const ctx = getPopoverContext();

	if (!ctx) {
		throw new Error('Popover.Trigger must be used inside a Popover.Root');
	}

	// After the throw, TypeScript knows ctx is defined
	const popoverCtx = ctx;

	function handleClick(event: PopoverTriggerMouseEvent) {
		// A root can have more triggers: the panel goes at this one.
		popoverCtx.setTriggerRef(event.currentTarget);
		popoverCtx.toggle('trigger-press', event);
		onClickExternal?.(event);
	}

	// The element goes to the root through the binding itself: a state and an effect per trigger
	// did only that.
	function getElement() {
		return element ?? null;
	}
	function setElement(node: HTMLButtonElement | null) {
		element = node;
		if (node) popoverCtx.setTriggerRef(node);
	}
</script>

<ButtonRoot
	{...restProps}
	bind:element={getElement, setElement}
	class={className}
	type="button"
	pressed={popoverCtx.isOpen || undefined}
	aria-haspopup="dialog"
	aria-expanded={popoverCtx.isOpen}
	data-popover-trigger="true"
	onclick={handleClick}
>
	{@render children?.()}
</ButtonRoot>
