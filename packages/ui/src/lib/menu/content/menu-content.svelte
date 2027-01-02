<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { onDestroy, tick, untrack } from 'svelte';
	import { browser } from '../../internal/environment.js';
	import { isRtl } from '../../internal/rtl.js';
	import {
		createPointAnchor,
		floating,
		type ExtendedPlacement
	} from '../../primitives/floating.js';
	import {
		clickOutside,
		isTargetInTopLayerAbove,
		TOP_LAYER_SELECTOR
	} from '../../primitives/click-outside.js';
	import { attachActions } from '../../primitives/attach-actions.svelte.js';
	import { scrollLock } from '../../primitives/scroll-lock.js';
	import { releaseFocusedDescendant } from '../../primitives/release-focused-descendant.js';
	import { createPresence } from '../../primitives/presence.svelte.js';
	import { trackLeavingLayer } from '../../primitives/leaving-layer.js';
	import { holdHover } from '../../primitives/pointer-hover.js';
	import { Portal } from '../../portal/index.js';
	import { closeMenuChain, useMenuContext } from '../root/context.js';
	import { dropWithoutRoom, rowOffset } from './submenu-position.js';
	import { pushMenuLayer, removeMenuLayer, isTopmostMenu } from '../root/menu-stack.js';
	import { getFloatingLayerZIndex, layerStyle, ownsKeys } from '../../primitives/layer-stack.js';
	import { getFocusableElements } from '../../primitives/focus-trap.js';
	import { focusWithModality, getInteractionModality } from '../../primitives/input-modality.js';
	import { canReturnFocusTo } from '../../primitives/trigger-focus-state.js';
	import { setSelectionHost } from '../../primitives/selection-host.js';
	import { isComposingKey } from '../../internal/composition.js';
	import { onFocusMove } from '../../internal/focus-move.js';

	/**
	 * Menu.Content - The floating menu panel (role="menu").
	 * Rendered in a Portal, positioned against the trigger.
	 */
	type MenuContentProps = {
		/**
		 * The distance from the trigger element, on the main axis. The default is `4`. For a context
		 * menu it is `0`, because that menu goes at the pointer, like a native one.
		 *
		 * Without a value, the first row of a submenu is on the line of its trigger. With a value, the
		 * edge of the panel is on that line.
		 */
		offset?: number;
		/**
		 * The position against the trigger element. The default is `bottom-start` for a root menu, and
		 * `right-start` for a submenu, or `left-start` from right to left.
		 *
		 * Without a value, a submenu with no room at the two sides of its trigger goes under it, or
		 * above it. A tap on the trigger closes it. A value keeps the submenu at the side.
		 */
		placement?: ExtendedPlacement;
		/** Moves the panel to the opposite side when the space is not sufficient. */
		shouldFlip?: boolean;
		/** The element that gives the limits of the position. */
		boundaryElement?: Element | null;
		/** Closes the menu when the user pushes the `Escape` key. */
		shouldCloseOnEscape?: boolean;
		/** Closes the menu when the user interacts outside it. */
		shouldCloseOnInteractOutside?: boolean;
		/**
		 * Positions the panel against the trigger, in a portal. Set `false` to render the panel in
		 * place, for example as an action sheet in a `Drawer.Content`. Then the panel has no position
		 * style, no portal and no scroll lock. An overlay around it is part of the menu. A press or the
		 * focus in that overlay does not close the menu, and `Tab` goes to its focus trap. When the menu
		 * and the `Dialog` or `Drawer` around it close together, the panel stays until that layer has left.
		 * @default true
		 */
		positioning?: boolean;
		/** The content of the menu. */
		children?: Snippet;
		/** The CSS class names of the menu container. */
		class?: string;
	} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role'>;

	let {
		offset,
		placement,
		shouldFlip = true,
		boundaryElement = null,
		shouldCloseOnEscape = true,
		shouldCloseOnInteractOutside = true,
		positioning = true,
		children,
		class: className = '',
		style,
		...restProps
	}: MenuContentProps = $props();

	const ctx = useMenuContext('Menu.Content');

	const isOpen = $derived(ctx.isOpen);
	const triggerRef = $derived(ctx.triggerRef);
	// The panel is in a portal, thus it gets the direction of its trigger and not the one of the
	// page. It is read at the open and kept through the exit animation.
	let shownRtl = false;
	const rtl = $derived.by(() => {
		if (ctx.isOpen) shownRtl = isRtl(triggerRef);
		return shownRtl;
	});
	// The menus of a vertical menu bar open at the side of their row, the same as a submenu.
	const verticalBar = $derived(
		triggerRef?.closest<HTMLElement>('[role="menubar"][aria-orientation="vertical"]')
	);
	const opensAtSide = $derived(!!ctx.parent || !!verticalBar);
	const resolvedPlacementProp = $derived(
		placement ?? (opensAtSide ? (rtl ? 'left-start' : 'right-start') : 'bottom-start')
	);
	// A context menu opens AT the pointer, so the anchor is a zero-size point rather than
	// the surface, and it sits flush against it — the 4px gap a dropdown keeps from its
	// button would read as the panel drifting away from the cursor. The default placement
	// (`bottom-start`) already matches how a native context menu unfolds down and to the
	// right, and `flip`/`shift` handle the viewport edges.
	const resolvedOffset = $derived(offset ?? (ctx.isContextMenu ? 0 : 4));
	const dropsWithoutRoom = $derived(opensAtSide && !placement && shouldFlip);
	const dropStep = dropWithoutRoom(() => ({
		gap: resolvedOffset,
		boundary: boundaryElement,
		parent: ctx.parent?.contentRef ?? verticalBar
	}));
	// The point the menu is shown at, held through its exit: the state drops the point as soon as
	// the menu closes (a later keyboard open must land on the trigger), and following it then
	// moved a leaving context menu onto its surface for the frames of its exit animation.
	let shownAnchorPoint: typeof ctx.anchorPoint = null;
	const anchorPoint = $derived.by(() => {
		if (ctx.isOpen) shownAnchorPoint = ctx.anchorPoint;
		return shownAnchorPoint;
	});
	const resolvedAnchor = $derived(
		anchorPoint ? createPointAnchor(anchorPoint.x, anchorPoint.y, triggerRef) : triggerRef
	);

	// The name of the panel. The surface of a context menu can hold a full page.
	const labelledby = $derived(
		restProps['aria-labelledby'] ??
			(restProps['aria-label'] || ctx.isContextMenu ? undefined : triggerRef?.id || undefined)
	);

	let menuRef: HTMLElement | undefined = $state();
	let previousOpen = false;
	let resolvedPlacement = $state<'top' | 'right' | 'bottom' | 'left'>('bottom');
	let hasAppliedOpenFocus = false;
	let layerId: symbol | null = null;
	// Resolved when the menu opens so it stacks above whatever dialog (if any) it was
	// opened inside — a fixed z-index renders behind nested dialogs (mirrors Popover.Content).
	let zIndex = $state(getFloatingLayerZIndex());
	const panelStyle = $derived(positioning ? layerStyle(zIndex, style) : (style ?? undefined));

	function removeLayer() {
		if (layerId === null) return;
		removeMenuLayer(layerId);
		layerId = null;
	}

	function isUnderRow(value: string) {
		return value.startsWith('top') || value.startsWith('bottom');
	}

	function resolvePlacementSide(value: string) {
		const side = value.split(/[-\s]/)[0];
		return side === 'top' || side === 'right' || side === 'left' ? side : 'bottom';
	}

	function isTopmost() {
		return layerId !== null && isTopmostMenu(layerId);
	}

	/**
	 * The overlay that holds a menu rendered in place, such as a drawer. It is part of the menu: a
	 * press or the focus in it does not close the menu.
	 */
	function getEnclosingLayer(): HTMLElement | null {
		if (positioning || !menuRef?.parentElement) return null;
		return menuRef.parentElement.closest<HTMLElement>(TOP_LAYER_SELECTOR);
	}

	// A list in the panel (a ListBox, or the list of an Autocomplete) takes the place of the
	// menu items: a pick there closes the whole chain, as a menu item does.
	setSelectionHost({
		get closeOnSelect() {
			return ctx.closeOnSelect;
		},
		close: (event) => {
			// The list reports a pick without its event. The last input gives the modality, thus
			// a pick with Enter shows the focus ring on the trigger and a click does not.
			const modality = getInteractionModality();
			const closeEvent =
				event ??
				(modality === 'keyboard'
					? new KeyboardEvent('keydown')
					: modality === 'pointer'
						? new PointerEvent('pointerup')
						: undefined);
			closeMenuChain(ctx, 'item-select', closeEvent);
		}
	});

	/**
	 * A text field keeps the arrow keys for its caret. Only an empty field gives them to the submenu,
	 * which then goes back to its parent menu.
	 */
	function isTextFieldWithText(target: EventTarget | null) {
		if (target instanceof HTMLTextAreaElement) return target.value !== '';
		if (target instanceof HTMLInputElement) {
			const textTypes = ['text', 'search', 'email', 'url', 'tel', 'password', 'number'];
			return textTypes.includes(target.type) && target.value !== '';
		}
		return target instanceof HTMLElement && target.isContentEditable;
	}

	/**
	 * The field that filters a list in the panel: the input of an Autocomplete or of a ComboBox.
	 * A panel that holds one is a searchable menu, and it opens with the focus in that field.
	 */
	const FILTER_INPUT_SELECTOR =
		'input[aria-autocomplete="list"]:not(:disabled), input[aria-autocomplete="both"]:not(:disabled)';

	/** Whether the panel holds a menu item of its own, not one of a nested menu. */
	function hasOwnItems(panel: HTMLElement) {
		const rows = panel.querySelectorAll(
			'[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'
		);
		return Array.from(rows).some((row) => row.closest('[role="menu"]') === panel);
	}

	function handleKeydown(event: KeyboardEvent) {
		// Another layer already consumed this key — one keypress dismisses one thing.
		if (event.defaultPrevented || isComposingKey(event)) return;
		if (!isOpen || !ownsKeys(layerId)) return;
		if (event.key === 'Escape' && shouldCloseOnEscape) {
			event.preventDefault();
			event.stopPropagation();
			ctx.close('escape-key', event);
			return;
		}
		// ArrowLeft (ArrowRight from right to left) closes a submenu (single level) and returns
		// focus to its trigger.
		// 'submenu-back' is internal: consumers observe 'imperative-action', not a fake
		// 'escape-key', while the trigger refocus/styling still matches an Escape.
		const backKey = isRtl(menuRef) ? 'ArrowRight' : 'ArrowLeft';
		if (event.key === backKey && ctx.parent && !isTextFieldWithText(event.target)) {
			event.preventDefault();
			event.stopPropagation();
			ctx.close('submenu-back', event);
			return;
		}
		// Tab moves focus out of the menu, which closes the whole chain. Hand focus to the
		// root trigger first (without preventDefault) so the browser's default Tab continues
		// to the trigger's natural successor — otherwise it would resume from the portalled
		// content and land at the end of the document.
		// A menu in place leaves `Tab` to the focus trap of the overlay around it.
		if (event.key === 'Tab' && positioning) {
			let root: typeof ctx = ctx;
			while (root.parent) root = root.parent;
			root.triggerRef?.focus();
			closeMenuChain(ctx, 'focus-out', event);
		}
	}

	// Back on Android is the `Escape` of a phone, thus it follows the same rule and reason.
	function closeOnRequest(event: Event) {
		if (shouldCloseOnEscape) ctx.close('escape-key', event);
	}

	function handleFocusMove(target: Node, event: FocusEvent) {
		// Only the topmost menu arbitrates focus-out, then closes the whole chain.
		if (!isOpen || !isTopmost()) return;

		// Transient focus loss: when a focused element is removed from the DOM (e.g. swapping
		// the menu's own content between panels) the browser hands focus to <body>. That isn't
		// an intentional move to a sibling widget, so it must not close the menu. Genuine
		// outside clicks are still caught by `clickOutside`.
		if (target === document.body || target === document.documentElement) return;

		// Focus landing in a portalled top layer stacked above this menu (a popover/dialog/menu
		// spawned from within it, such as a date picker calendar) is still logically "inside" —
		// same rule as `clickOutside`, so interacting with nested floating UI doesn't close it.
		if (menuRef && isTargetInTopLayerAbove(menuRef, target)) {
			return;
		}
		if (getEnclosingLayer()?.contains(target)) return;

		// Focus inside any menu in the chain (this menu, an ancestor, or their triggers)
		// keeps the chain open.
		let node: typeof ctx | null = ctx;
		while (node) {
			const inContent = node.contentRef?.contains(target) || target === node.contentRef;
			const inTrigger = node.triggerRef?.contains(target) || target === node.triggerRef;
			if (inContent || inTrigger) return;
			node = node.parent;
		}

		closeMenuChain(ctx, 'focus-out', event);
	}

	async function applyOpenFocus() {
		if (hasAppliedOpenFocus || !menuRef) return;
		hasAppliedOpenFocus = true;
		// Wait for items to register before driving keyboard focus.
		await tick();
		if (!menuRef || !isOpen) return;
		ctx.keyboardNav.updateItems();
		const intent = ctx.consumeOpenFocus();
		const filterInput = menuRef.querySelector<HTMLElement>(FILTER_INPUT_SELECTOR);
		if (filterInput) {
			filterInput.focus({ preventScroll: true });
			return;
		}
		// A panel without menu items of its own holds a widget, such as a ListBox: it gets the
		// focus, or the arrow keys would have nothing to move through.
		if (!hasOwnItems(menuRef)) {
			const first = getFocusableElements(menuRef)[0];
			if (first) {
				first.focus({ preventScroll: true });
				return;
			}
		}
		if (intent === 'first') {
			ctx.keyboardNav.focusFirst();
		} else if (intent === 'last') {
			ctx.keyboardNav.focusLast();
		} else {
			// A pointer open (mouse, touch, pen) focuses the container, and no item is highlighted:
			// on touch a highlighted first item looks pressed. The arrow keys start from there.
			ctx.keyboardNav.focusContainer();
		}
	}

	// Document listeners are only useful while the menu is open — register them per open
	// cycle instead of for the component's whole life. Order relative to other layers doesn't
	// matter: every handler arbitrates via the layer stack (`isTopmost`).
	$effect(() => {
		if (!isOpen) return;
		document.addEventListener('keydown', handleKeydown);
		const stopFocusMoves = onFocusMove(handleFocusMove);
		return () => {
			stopFocusMoves();
			document.removeEventListener('keydown', handleKeydown);
		};
	});

	onDestroy(() => {
		if (!browser) return;
		removeLayer();
		ctx.setContentRef(null);
	});

	// Release a focused descendant before the menu marks itself hidden on close, so the
	// browser doesn't reject `aria-hidden` on an ancestor of the focused element. Covers
	// every close path, including a parent flipping the bound `open` (e.g. an embedded
	// "Apply" button) where no internal close handler runs.
	$effect(() => {
		const wasOpen = previousOpen;
		previousOpen = isOpen;
		if (wasOpen && !isOpen) {
			// `closeReason` stays 'none' only for a close that skipped `ctx.close`, such as a parent
			// that writes `false` to `open`. It returns the focus to the trigger as `Escape` does,
			// when the focus was still in the menu.
			const active = document.activeElement;
			let refocus = false;
			if (ctx.closeReason === 'none') {
				// The focus can be in a submenu, which is not in this panel.
				for (let menu: typeof ctx | null = ctx; menu; menu = menu.activeChild) {
					refocus ||= !!menu.contentRef?.contains(active);
				}
				untrack(() => ctx.closeActiveChild());
			}
			releaseFocusedDescendant(menuRef, triggerRef);
			const trigger = triggerRef;
			if (refocus && trigger) {
				requestAnimationFrame(() => {
					if (trigger.isConnected && canReturnFocusTo(trigger)) {
						focusWithModality(trigger, getInteractionModality());
					}
				});
			}
		}
	});

	// A panel in place is part of the dialog or the drawer around it: without this it goes at once
	// when both close, and that layer shrinks while it leaves.
	const isLayerLeaving = trackLeavingLayer();

	// Presence: mounted through the exit animation, phases timed from the panel's own CSS motion.
	// The layer is pushed (and the z-index resolved above the topmost dialog) as soon as the menu
	// opens, and popped as soon as it starts closing — while the exit still plays. Closing also
	// re-arms the open-focus routine for the next open cycle.
	const presence = createPresence(
		() => isOpen,
		() => menuRef,
		{
			onOpen: () => {
				if (layerId === null) {
					holdHover();
					layerId = pushMenuLayer(() => closeOnRequest);
					zIndex = getFloatingLayerZIndex();
					// The page can open the menu itself, and the reason of the last close is over.
					ctx.closeReason = 'none';
				}
			},
			onClose: () => {
				removeLayer();
				hasAppliedOpenFocus = false;
			},
			isHeld: () => !positioning && isLayerLeaving()
		}
	);

	// Register the content element and drive open focus once mounted and open.
	$effect(() => {
		if (presence.isMounted && menuRef) {
			ctx.setContentRef(menuRef);
			if (isOpen) {
				applyOpenFocus();
			}
		}
	});

	function handlePointerEnter(
		event: PointerEvent & { currentTarget: EventTarget & HTMLDivElement }
	) {
		ctx.parent?.cancelPendingHighlight();
		restProps.onpointerenter?.(event);
	}

	// Track pointer movement for the submenu "safe triangle" intent. Attached directly
	// (not via `onpointermove`) because the portalled content sits outside Svelte's event
	// delegation root, where delegated bubbling handlers would never fire.
	$effect(() => {
		const el = menuRef;
		if (!el) return;
		const handlePointerMove = (event: PointerEvent) =>
			ctx.trackPointer(event.clientX, event.clientY);
		el.addEventListener('pointermove', handlePointerMove);
		return () => el.removeEventListener('pointermove', handlePointerMove);
	});
</script>

{#if presence.isMounted}
	{#if positioning}
		<Portal>
			{@render panel()}
		</Portal>
	{:else}
		{@render panel()}
	{/if}
{/if}

{#snippet panel()}
	<div
		bind:this={menuRef}
		class={className}
		role="menu"
		dir={rtl ? 'rtl' : undefined}
		tabindex="-1"
		aria-orientation="vertical"
		aria-hidden={isOpen ? undefined : 'true'}
		inert={!isOpen}
		data-menu-content="true"
		data-state={isOpen ? 'open' : 'closed'}
		data-entering={presence.isEntering || undefined}
		data-exiting={presence.isExiting || undefined}
		data-starting-style={presence.isStarting || undefined}
		data-ending-style={presence.isExiting || undefined}
		data-placement={positioning ? resolvedPlacement : undefined}
		{@attach attachActions((use) => {
			use(floating, () => ({
				// Without an anchor the action computes nothing and writes no style.
				anchor: positioning ? resolvedAnchor : null,
				offset: (state) => {
					// Under its row the panel touches it: with a gap, a part of the next row shows.
					if (dropsWithoutRoom && isUnderRow(state.placement)) {
						return [0, rowOffset(state, ctx.parent?.contentRef ?? verticalBar)];
					}
					// The trigger is a row of a menu, or of a menu bar. Another trigger has no line of text
					// to share with the panel.
					const isRow = offset === undefined && triggerRef?.getAttribute('role') === 'menuitem';
					return [resolvedOffset, isRow ? rowOffset(state) : 0];
				},
				firstStep: dropsWithoutRoom ? dropStep : undefined,
				placement: resolvedPlacementProp,
				style: positioning ? panelStyle : undefined,
				shouldFlip,
				boundaryElement,
				onPositionUpdate: (_, __, finalPlacement) => {
					resolvedPlacement = resolvePlacementSide(finalPlacement);
				}
			}));
			use(clickOutside, () => ({
				handler: (event) => {
					if (!isTopmost()) return false;
					// A press inside an ancestor menu of the chain (its panel or its trigger)
					// dismisses only this submenu — the user is still interacting with the
					// menu system, so closing the whole chain (and re-toggling the root
					// trigger) was wrong. Presses truly outside still close everything.
					const target = event.target as Node;
					let ancestor: typeof ctx.parent = ctx.parent;
					while (ancestor) {
						const inContent =
							ancestor.contentRef?.contains(target) || target === ancestor.contentRef;
						const inTrigger =
							ancestor.triggerRef?.contains(target) || target === ancestor.triggerRef;
						if (inContent || inTrigger) {
							ctx.close('outside-press', event);
							// The press stays in the menu system: it also acts on the item under it.
							return false;
						}
						ancestor = ancestor.parent;
					}
					// No preventDefault: the outside press keeps its native behavior
					// (focusing the clicked element, placing the caret). `clickOutside` takes
					// only its `click`, so the press does not also activate what is under it.
					closeMenuChain(ctx, 'outside-press', event);
					// A menu that refused to close leaves the press to the page. A menu bar takes the press
					// on a different trigger.
					return !ctx.isOpen || event.defaultPrevented;
				},
				enabled: isOpen && shouldCloseOnInteractOutside,
				ignore: [triggerRef, getEnclosingLayer()]
			}));
			use(scrollLock, () => presence.isMounted && positioning);
			use(ctx.keyboardNav.action);
		})}
		{...restProps}
		aria-labelledby={labelledby}
		onpointerenter={handlePointerEnter}
		style={panelStyle}
	>
		{#if children}
			{@render children()}
		{/if}
	</div>
{/snippet}
