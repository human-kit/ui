<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { onDestroy, untrack } from 'svelte';
	import { isRtl } from '../../internal/rtl.js';
	import { followPress, showPress } from '../../primitives/press.js';
	import { enterHoverRow, leaveHoverRow } from '../../primitives/pointer-hover.js';
	import { useMenuContext } from '../root/context.js';

	/**
	 * Menu.SubmenuTrigger - Opens a submenu. Acts as a menuitem in the parent menu
	 * and as the trigger/anchor for the nested Menu.Content.
	 */
	type MenuSubmenuTriggerProps = {
		/** Stable identifier (used for parent navigation). Auto-generated if omitted. */
		value?: string | number;
		/** Whether the trigger is disabled. */
		disabled?: boolean;
		/** Text used for typeahead matching. Falls back to text content. */
		textValue?: string;
		children?: Snippet;
		class?: string;
		element?: HTMLElement | null;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'>;

	const generatedId = $props.id();

	let {
		value,
		disabled = false,
		textValue,
		children,
		class: className = '',
		element = $bindable(),
		onclick: onClickExternal,
		onkeydown: onKeydownExternal,
		onpointerdown: onPointerDownExternal,
		onpointerenter: onPointerEnterExternal,
		onpointerleave: onPointerLeaveExternal,
		...restProps
	}: MenuSubmenuTriggerProps = $props();

	const submenuCtx = useMenuContext('Menu.SubmenuTrigger');
	const parent = submenuCtx.parent;

	if (!parent) {
		throw new Error('Menu.SubmenuTrigger must be used inside a Menu.SubmenuRoot');
	}

	const parentCtx = parent;

	const itemId = $derived(value ?? generatedId);
	const idType = $derived(typeof itemId === 'number' ? 'number' : undefined);

	const focusedId = parentCtx.keyboardNav.state.focusedId;
	const isHighlighted = $derived($focusedId !== null && String($focusedId) === String(itemId));

	let triggerRef: HTMLElement | null = $state(null);

	/** Hover-intent delay before a pointer hover opens the submenu, so a pointer merely
	 *  crossing the trigger doesn't flicker it open (or instantly displace an open sibling). */
	const HOVER_OPEN_DELAY_MS = 100;
	let hoverOpenTimer: ReturnType<typeof setTimeout> | null = null;

	function clearHoverOpenTimer() {
		if (hoverOpenTimer !== null) {
			clearTimeout(hoverOpenTimer);
			hoverOpenTimer = null;
		}
	}

	const rowKey = {};

	onDestroy(() => {
		clearHoverOpenTimer();
		leaveHoverRow(rowKey);
	});

	function openSubmenu(intent: 'first' | 'pointer') {
		// Any deliberate open (keyboard/click) supersedes a pending hover-intent open.
		clearHoverOpenTimer();
		if (disabled) return;
		if (intent === 'first') {
			submenuCtx.requestOpenFocus('first');
		}
		submenuCtx.open('trigger-press');
	}

	// `untrack` keeps the shared trigger ref out of this effect's dependencies — the
	// cleanup writes it to null and the body back to the node, which would otherwise loop.
	$effect(() => {
		const node = triggerRef;
		element = node;
		if (node) {
			untrack(() => submenuCtx.setTriggerRef(node));
		}
		return () => {
			// Drop the stale ref on unmount so no close path tries to refocus a removed node.
			untrack(() => {
				if (node && submenuCtx.triggerRef === node) {
					submenuCtx.setTriggerRef(null);
				}
			});
		};
	});

	// Register in the PARENT menu so arrow navigation includes this trigger.
	// Activating it (Enter/Space via parent nav) opens the submenu instead of closing.
	$effect(() => {
		const id = itemId;
		const data = {
			textValue,
			element: triggerRef ?? undefined,
			disabled,
			closeOnSelect: false,
			onSelect: () => openSubmenu('first')
		};
		parentCtx.registerItem(id, data);
		parentCtx.keyboardNav.updateItems();
		return () => {
			untrack(() => parentCtx.unregisterItem(id, data));
		};
	});

	function handleClick(event: MouseEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		if (disabled) return;
		if (closesOnTap && submenuCtx.isOpen) submenuCtx.close('submenu-back', event);
		else openSubmenu('pointer');
		closesOnTap = false;
		onClickExternal?.(event);
	}

	/**
	 * A tap on the trigger of an open submenu is the way back of a finger. A touch enters the trigger
	 * again at each tap. A mouse, or a pen that hovers, opened the submenu when it entered: its click
	 * must not close it.
	 */
	let closesOnTap = false;

	function handleKeydown(event: KeyboardEvent & { currentTarget: EventTarget & HTMLDivElement }) {
		showPress(event, followPress);
		// Enter/Space bubble to the parent menu's keyboard navigation, whose onSelect already
		// opens the submenu — handling them here too would open it twice.
		if (!disabled && event.key === (isRtl(triggerRef) ? 'ArrowLeft' : 'ArrowRight')) {
			event.preventDefault();
			openSubmenu('first');
		}
		onKeydownExternal?.(event);
	}

	function handlePointerEnter(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		closesOnTap = event.pointerType !== 'mouse' && submenuCtx.isOpen;
		const row = { key: rowKey, start: restartHover, stop: clearHoverOpenTimer };
		if (enterHoverRow(event, row)) startHover();
		onPointerEnterExternal?.(event);
	}

	function startHover() {
		if (disabled) return;
		// Landing on the trigger resolves any deferred sibling highlight.
		parentCtx.cancelPendingHighlight();
		parentCtx.keyboardNav.focusById(itemId);
		// Hover-intent: highlight immediately but delay the open, so a pointer that only
		// crosses the trigger never opens (and never closes a sibling submenu).
		if (!submenuCtx.isOpen) {
			clearHoverOpenTimer();
			hoverOpenTimer = setTimeout(() => {
				hoverOpenTimer = null;
				openSubmenu('pointer');
			}, HOVER_OPEN_DELAY_MS);
		}
	}

	/** The pointer moves again, on the trigger that it never left. An open submenu has the focus. */
	function restartHover() {
		if (!submenuCtx.isOpen) startHover();
	}

	function handlePointerLeave(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		leaveHoverRow(rowKey);
		clearHoverOpenTimer();
		onPointerLeaveExternal?.(event);
	}
</script>

<div
	bind:this={triggerRef}
	class={className}
	role="menuitem"
	tabindex={isHighlighted ? 0 : -1}
	aria-haspopup="menu"
	aria-expanded={submenuCtx.isOpen}
	data-navigation-item
	data-item-id={itemId}
	data-item-id-type={idType}
	data-text-value={textValue}
	data-disabled={disabled || undefined}
	aria-disabled={disabled || undefined}
	data-highlighted={isHighlighted || undefined}
	data-menu-trigger="true"
	data-submenu-trigger="true"
	onclick={handleClick}
	onkeydown={handleKeydown}
	onpointerdown={(event) => {
		showPress(event, followPress);
		onPointerDownExternal?.(event);
	}}
	onpointerenter={handlePointerEnter}
	onpointerleave={handlePointerLeave}
	{...restProps}
>
	{@render children?.()}
</div>
