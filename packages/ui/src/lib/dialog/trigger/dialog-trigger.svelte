<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { ButtonRoot } from '../../button/index.js';
	import { getDialogContext } from '../root/context.js';

	export type DialogTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'class' | 'children' | 'aria-haspopup' | 'aria-expanded'
	> & {
		children?: Snippet;
		class?: string;
		element?: HTMLButtonElement | null;
	};

	type DialogTriggerMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};

	let {
		children,
		class: className,
		element = $bindable(),
		onclick: onClickExternal,
		...restProps
	}: DialogTriggerProps = $props();

	const ctx = getDialogContext();

	if (!ctx) {
		throw new Error('Dialog.Trigger must be used inside a Dialog.Root');
	}

	// After the throw, TypeScript knows ctx is defined
	const dialogCtx = ctx;

	function handleClick(event: DialogTriggerMouseEvent) {
		// A root can have more triggers: the focus goes back to this one.
		dialogCtx.setTriggerRef(event.currentTarget);
		dialogCtx.toggle();
		onClickExternal?.(event);
	}

	// The element goes to the root through the binding itself: a state and an effect per trigger
	// did only that.
	function getElement() {
		return element ?? null;
	}
	function setElement(node: HTMLButtonElement | null) {
		element = node;
		if (node) dialogCtx.setTriggerRef(node);
	}
</script>

<ButtonRoot
	{...restProps}
	bind:element={getElement, setElement}
	class={className}
	type="button"
	pressed={dialogCtx.isOpen || undefined}
	aria-haspopup="dialog"
	aria-expanded={dialogCtx.isOpen}
	data-dialog-trigger="true"
	onclick={handleClick}
>
	{@render children?.()}
</ButtonRoot>
