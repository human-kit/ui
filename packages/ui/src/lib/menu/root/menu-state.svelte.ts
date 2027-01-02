import {
	focusWithModality,
	resolveCloseInteractionModality
} from '../../primitives/input-modality.js';
import { createKeyboardNavigation } from '../../primitives/keyboard-navigation.js';
import { createSubmenuIntent } from './submenu-intent.js';
import {
	addTriggerBlurCleanup,
	applyTriggerCloseFocusState,
	clearTriggerFocusState
} from './focus-state.js';
import { focusFellToBody } from '../../primitives/trigger-focus-state.js';
import { closeMenuChain } from './context.js';
import type {
	MenuAnchorPoint,
	MenuCanonicalCloseReason,
	MenuChangeReason,
	MenuContext,
	MenuInternalCloseReason,
	MenuItemData,
	MenuOpenChangeDetails,
	MenuOpenFocusIntent,
	MenuOpenReason
} from './context.js';

export type CreateMenuStateOptions = {
	/** Reads the controlled open value (undefined when uncontrolled). */
	getOpen: () => boolean | undefined;
	/** Writes the open value back to the bindable prop. */
	setOpen: (value: boolean) => void;
	/** The open state at the start, for when the component controls the state. */
	defaultOpen: boolean;
	/** Reads the current open-change callback. */
	getOnOpenChange?: () => ((open: boolean, details: MenuOpenChangeDetails) => void) | undefined;
	getLoop: () => boolean;
	getTypeahead: () => boolean;
	getCloseOnSelect: () => boolean;
	/** Reads the externally-bound trigger ref. */
	getTriggerRef: () => HTMLElement | null;
	/** Writes the trigger ref back to the bindable prop. */
	setTriggerRefProp: (el: HTMLElement | null) => void;
	/** Parent menu context (null for the root menu). */
	parent: MenuContext | null;
	/** Depth in the submenu chain (0 for the root menu). */
	layer: number;
};

export type MenuState = {
	ctx: MenuContext;
	/** Cleans up timers and listeners. Call from onDestroy. */
	destroy: () => void;
};

/**
 * Shared open/close + navigation state machine for Menu.Root and Menu.SubmenuRoot.
 * Mirrors the Popover root behaviour while adding menu item registration and
 * keyboard navigation. Uses runes, so it must be called during component init.
 */
export function createMenuState(options: CreateMenuStateOptions): MenuState {
	let closeReason: MenuCanonicalCloseReason = $state('none');
	let contentRef: HTMLElement | null = $state(null);
	let anchorPoint: MenuAnchorPoint | null = $state(null);
	let isContextMenu = $state(false);
	let cleanupTriggerBlurListener: (() => void) | undefined;
	let pendingTriggerCloseFocusFrame: number | undefined;

	// Capture initial value only (not reactive).
	let isOpenInternal = $state((() => options.defaultOpen)());

	const isControlled = $derived(options.getOpen() !== undefined);
	const isOpen = $derived(isControlled ? options.getOpen()! : isOpenInternal);

	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only the handlers read it
	const items = new Map<string | number, MenuItemData>();

	function selectItem(id: string | number, event?: Event) {
		const data = items.get(id);
		if (!data || data.disabled) return;
		data.onSelect?.(event);
		const shouldClose = data.closeOnSelect ?? options.getCloseOnSelect();
		if (shouldClose) {
			// Closing the whole menu chain on select is the expected behaviour.
			closeMenuChain(ctx, 'item-select', event);
		}
	}

	const keyboardNav = createKeyboardNavigation({
		orientation: 'vertical',
		// Pass getters so loop/typeahead stay in sync with the (possibly reactive) props.
		loop: () => options.getLoop(),
		typeahead: () => options.getTypeahead(),
		homeEndKeys: true,
		itemSelector: '[data-navigation-item]:not([data-disabled])',
		onSelect: (id, element) => {
			selectItem(id, new CustomEvent('menuitemselect', { detail: { element } }));
		}
	});

	// Only the item that loses the highlight and the one that gets it run. When each item reads the
	// store, all of them run, for each key and for each row that the pointer goes over.
	let highlighted: string | number | null = null;
	keyboardNav.state.focusedId.subscribe((id) => {
		if (highlighted !== null) items.get(highlighted)?.onHighlight?.(false);
		highlighted = id;
		if (id !== null) items.get(id)?.onHighlight?.(true);
	});

	function setOpenWithDetails(
		value: boolean,
		incomingDetails: { reason: MenuChangeReason; event?: Event }
	) {
		// No-op transitions (e.g. pointer re-entering an already-open submenu trigger) must
		// not re-notify the consumer; cancel semantics only apply to real state changes.
		if (value === isOpen) return;

		let canceled = false;
		const details: MenuOpenChangeDetails = {
			reason: incomingDetails.reason,
			event: incomingDetails.event,
			cancel: () => {
				canceled = true;
			},
			get isCanceled() {
				return canceled;
			}
		};

		options.getOnOpenChange?.()?.(value, details);
		if (details.isCanceled) return;

		// Every (non-canceled) transition to open resets the stale close reason — including
		// `toggle()`, which used to leave e.g. 'escape-key' behind from the previous cycle.
		if (value) {
			closeReason = 'none';
		}

		if (!isControlled) {
			isOpenInternal = value;
		}

		options.setOpen(value);
	}

	function toggle(reason: MenuOpenReason = 'trigger-press', event?: Event) {
		setOpenWithDetails(!isOpen, { reason, event });
	}

	function openMenu(reason: MenuOpenReason = 'imperative-action', event?: Event) {
		setOpenWithDetails(true, { reason, event });
	}

	function clearPendingTriggerCloseFocus() {
		if (pendingTriggerCloseFocusFrame === undefined) return;
		cancelAnimationFrame(pendingTriggerCloseFocusFrame);
		pendingTriggerCloseFocusFrame = undefined;
	}

	function scheduleTriggerCloseFocus(
		trigger: HTMLElement,
		reason: MenuInternalCloseReason,
		event?: Event
	) {
		clearPendingTriggerCloseFocus();
		pendingTriggerCloseFocusFrame = requestAnimationFrame(() => {
			pendingTriggerCloseFocusFrame = undefined;
			if (!trigger.isConnected) return;
			applyTriggerCloseFocusState(trigger, reason, event);
		});
	}

	// Focus returns to the trigger only on deliberate keyboard/selection closes — not when
	// the user tabbed away ('focus-out'), clicked elsewhere ('outside-press') or hovered a
	// sibling that displaced the submenu ('sibling-open', where focus belongs to the sibling).
	// 'submenu-back' (ArrowLeft on a submenu) is deliberate too: focus returns to the
	// submenu's trigger in the parent menu.
	const TRIGGER_REFOCUS_REASONS: readonly MenuInternalCloseReason[] = [
		'escape-key',
		'item-select',
		'imperative-action',
		'submenu-back'
	];

	function closeMenu(reason: MenuInternalCloseReason = 'imperative-action', event?: Event) {
		// 'sibling-open' / 'submenu-back' are internal-only; consumers observe the canonical reason.
		const canonicalReason: MenuCanonicalCloseReason =
			reason === 'sibling-open' || reason === 'submenu-back' ? 'imperative-action' : reason;
		const wasOpen = isOpen;
		setOpenWithDetails(false, { reason: canonicalReason, event });
		if (isOpen) return;
		closeReason = canonicalReason;
		// The page can close this menu itself during a selection, in `onAction` or in the
		// `onOpenChange` of a submenu. The selection still gives the focus back.
		if (!wasOpen && reason !== 'item-select') return;
		// Clear the highlight/pending intents only once the close actually happened — a close
		// cancelled by the consumer must leave the menu's interaction state untouched.
		keyboardNav.setCurrentId(null);
		submenuIntent.cancel();
		// Drop the pointer point too, so the next open doesn't reuse a stale cursor
		// position — a keyboard reopen has to land on the trigger, not where the mouse was.
		anchorPoint = null;
		const triggerRef = options.getTriggerRef();
		if (!triggerRef) return;
		// An outside press is handled by the root menu alone: the focus state decides whether
		// the press left the focus on nothing, and a submenu trigger sits inside content that
		// is already closing.
		const outsidePressOnRoot = reason === 'outside-press' && options.parent === null;
		if (!TRIGGER_REFOCUS_REASONS.includes(reason) && !outsidePressOnRoot) return;
		// A selection can open an overlay in the same update, such as a dialog. That overlay
		// reads the focused element when it opens, to give the focus back when it closes, and
		// the focused item is about to leave the page. The focus goes to the trigger now, and
		// not in the next frame, only while it is still in the menu: an item that moved the
		// focus on its own keeps it.
		if (
			reason === 'item-select' &&
			options.parent === null &&
			document.activeElement?.closest('[data-menu-content]')
		) {
			focusWithModality(triggerRef, resolveCloseInteractionModality(reason, event), {
				preventScroll: true
			});
		}
		// The INTERNAL reason drives the trigger focus visuals ('submenu-back' styles like an
		// Escape); only the reason reported to consumers is canonicalized.
		scheduleTriggerCloseFocus(triggerRef, reason, event);
	}

	function setTriggerRef(el: HTMLElement | null) {
		clearPendingTriggerCloseFocus();
		cleanupTriggerBlurListener?.();
		cleanupTriggerBlurListener = undefined;
		const previous = options.getTriggerRef();
		if (previous && previous !== el) {
			clearTriggerFocusState(previous);
		}
		options.setTriggerRefProp(el);
		if (!el) return;
		cleanupTriggerBlurListener = addTriggerBlurCleanup(el);
	}

	function setContentRef(el: HTMLElement | null) {
		contentRef = el;
	}

	function setAnchorPoint(point: MenuAnchorPoint | null) {
		anchorPoint = point;
	}

	function setContextMenu(value: boolean) {
		isContextMenu = value;
	}

	let openFocusIntent: MenuOpenFocusIntent | null = null;

	function requestOpenFocus(intent: MenuOpenFocusIntent) {
		openFocusIntent = intent;
	}

	function consumeOpenFocus(): MenuOpenFocusIntent | null {
		const intent = openFocusIntent;
		openFocusIntent = null;
		return intent;
	}

	function handleOpenChange(newOpen: boolean, details: MenuOpenChangeDetails) {
		setOpenWithDetails(newOpen, { reason: details.reason, event: details.event });
	}

	function registerItem(id: string | number, data: MenuItemData) {
		items.set(id, data);
		data.onHighlight?.(isHighlighted(id));
	}

	function unregisterItem(id: string | number, data?: MenuItemData) {
		// A value can move from one item to another one in the same update. The item that has it now
		// keeps it.
		if (data && items.get(id) !== data) return;
		items.delete(id);
		if (isOpen && isHighlighted(id)) queueMicrotask(() => keepFocus(id));
	}

	/**
	 * The item with the focus went away, and the browser gave the focus to the page: no key would
	 * reach the open menu. An item with the same identifier takes its place, or else the panel.
	 */
	function keepFocus(id: string | number) {
		if (!isOpen || !contentRef?.isConnected || !focusFellToBody()) return;
		if (items.has(id)) keyboardNav.focusById(id);
		else keyboardNav.focusContainer();
	}

	let activeChild: MenuContext | null = null;
	const submenuIntent = createSubmenuIntent(() => activeChild);

	function notifyChildOpen(child: MenuContext) {
		if (activeChild && activeChild !== child) {
			activeChild.close('sibling-open');
		}
		activeChild = child;
	}

	function notifyChildClose(child: MenuContext) {
		if (activeChild === child) {
			activeChild = null;
			submenuIntent.cancel();
		}
	}

	function closeActiveChild() {
		submenuIntent.cancel();
		if (!activeChild) return;
		const child = activeChild;
		activeChild = null;
		child.close('sibling-open');
	}

	function trackPointer(x: number, y: number) {
		submenuIntent.track(x, y);
	}

	function highlightItemFromPointer(
		id: string | number,
		x: number,
		y: number,
		pointerType?: string
	) {
		submenuIntent.request(
			{ x, y },
			() => {
				closeActiveChild();
				keyboardNav.focusById(id);
			},
			pointerType
		);
	}

	function clearHighlightFromPointer(id: string | number) {
		submenuIntent.cancel();
		if (isHighlighted(id)) keyboardNav.setCurrentId(null);
	}

	function cancelPendingHighlight() {
		submenuIntent.cancel();
	}

	function isHighlighted(id: string | number) {
		return highlighted !== null && String(highlighted) === String(id);
	}

	const ctx: MenuContext = {
		get closeReason() {
			return closeReason;
		},
		set closeReason(reason) {
			closeReason = reason;
		},
		get isOpen() {
			return isOpen;
		},
		get triggerRef() {
			return options.getTriggerRef();
		},
		get contentRef() {
			return contentRef;
		},
		get anchorPoint() {
			return anchorPoint;
		},
		get isContextMenu() {
			return isContextMenu;
		},
		get loop() {
			return options.getLoop();
		},
		get typeahead() {
			return options.getTypeahead();
		},
		get closeOnSelect() {
			return options.getCloseOnSelect();
		},
		layer: options.layer,
		parent: options.parent,
		keyboardNav,
		setTriggerRef,
		setContentRef,
		setAnchorPoint,
		setContextMenu,
		toggle,
		open: openMenu,
		close: closeMenu,
		onOpenChange: handleOpenChange,
		requestOpenFocus,
		consumeOpenFocus,
		registerItem,
		unregisterItem,
		isHighlighted,
		selectItem,
		get activeChild() {
			return activeChild;
		},
		notifyChildOpen,
		notifyChildClose,
		closeActiveChild,
		trackPointer,
		highlightItemFromPointer,
		clearHighlightFromPointer,
		cancelPendingHighlight
	};

	function destroy() {
		clearPendingTriggerCloseFocus();
		cleanupTriggerBlurListener?.();
	}

	return { ctx, destroy };
}
