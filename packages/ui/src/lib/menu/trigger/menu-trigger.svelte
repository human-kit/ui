<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import { untrack } from 'svelte';
	import { ButtonRoot } from '../../button/index.js';
	import { useMenuContext } from '../root/context.js';

	export type MenuTriggerProps = Omit<
		HTMLButtonAttributes,
		'type' | 'class' | 'children' | 'aria-haspopup' | 'aria-expanded'
	> & {
		children?: Snippet;
		class?: string;
		element?: HTMLButtonElement | null;
	};

	type MenuTriggerMouseEvent = MouseEvent & {
		currentTarget: EventTarget & HTMLButtonElement;
	};

	const generatedId = $props.id();

	let {
		children,
		id,
		class: className = '',
		element = $bindable(),
		onclick: onClickExternal,
		onkeydown: onKeydownExternal,
		...restProps
	}: MenuTriggerProps = $props();

	const menuCtx = useMenuContext('Menu.Trigger');

	let buttonRef: HTMLButtonElement | null = $state(null);

	function handleClick(event: MenuTriggerMouseEvent) {
		// A root can have more triggers: the panel goes at this one.
		menuCtx.setTriggerRef(event.currentTarget);
		menuCtx.toggle('trigger-press', event);
		onClickExternal?.(event);
	}

	function handleKeydown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		const intent =
			event.key === 'ArrowUp'
				? 'last'
				: ['ArrowDown', 'Enter', ' '].includes(event.key)
					? 'first'
					: null;
		if (intent && !menuCtx.isOpen) {
			event.preventDefault();
			menuCtx.setTriggerRef(event.currentTarget);
			menuCtx.requestOpenFocus(intent);
			menuCtx.open('trigger-press', event);
		}
		onKeydownExternal?.(event);
	}

	// `untrack` keeps the shared trigger ref out of this effect's dependencies — the
	// cleanup writes it to null and the body back to the node, which would otherwise loop.
	$effect(() => {
		const node = buttonRef;
		if (node) {
			untrack(() => menuCtx.setTriggerRef(node));
		}
		return () => {
			// Drop the stale ref on unmount so no close path tries to refocus a removed node.
			untrack(() => {
				if (node && menuCtx.triggerRef === node) {
					menuCtx.setTriggerRef(null);
				}
			});
		};
	});
</script>

<ButtonRoot
	{...restProps}
	bind:element={() => buttonRef, (node) => (element = buttonRef = node ?? null)}
	id={id ?? generatedId}
	class={className}
	type="button"
	pressed={menuCtx.isOpen || undefined}
	aria-haspopup="menu"
	aria-expanded={menuCtx.isOpen}
	data-menu-trigger="true"
	onclick={handleClick}
	onkeydown={handleKeydown}
>
	{@render children?.()}
</ButtonRoot>
