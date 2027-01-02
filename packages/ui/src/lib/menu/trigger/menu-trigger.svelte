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
		menuCtx.toggle('trigger-press', event);
		onClickExternal?.(event);
	}

	function handleKeydown(
		event: KeyboardEvent & { currentTarget: EventTarget & HTMLButtonElement }
	) {
		if (!menuCtx.isOpen) {
			if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				menuCtx.requestOpenFocus('first');
				menuCtx.open('trigger-press', event);
			} else if (event.key === 'ArrowUp') {
				event.preventDefault();
				menuCtx.requestOpenFocus('last');
				menuCtx.open('trigger-press', event);
			}
		}
		onKeydownExternal?.(event);
	}

	// `untrack` keeps the shared trigger ref out of this effect's dependencies — the
	// cleanup writes it to null and the body back to the node, which would otherwise loop.
	$effect(() => {
		const node = buttonRef;
		element = node;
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
	bind:element={buttonRef}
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
