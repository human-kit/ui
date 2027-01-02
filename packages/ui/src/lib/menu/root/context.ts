import { setContext, getContext } from 'svelte';
import type { KeyboardNavigationReturn } from '../../primitives/keyboard-navigation.js';

export type MenuCanonicalCloseReason =
	'escape-key' | 'outside-press' | 'focus-out' | 'item-select' | 'imperative-action' | 'none';

export type MenuCloseReason = MenuCanonicalCloseReason;

/**
 * Close reasons accepted internally by `MenuContext.close`. These never reach consumers —
 * both are observed as the canonical `'imperative-action'` (the public union is unchanged):
 * - `'sibling-open'`: a submenu displaced by hovering a sibling item/trigger. Never refocuses
 *   the closed submenu's trigger (focus belongs to the hovered sibling).
 * - `'submenu-back'`: a submenu dismissed with ArrowLeft (back to the parent menu). DOES
 *   refocus the submenu trigger, exactly like an Escape — but without lying to consumers by
 *   reporting `'escape-key'` for a key that wasn't Escape.
 */
export type MenuInternalCloseReason = MenuCloseReason | 'sibling-open' | 'submenu-back';

export type MenuOpenReason = 'trigger-press' | 'imperative-action' | 'none';

export type MenuChangeReason = MenuOpenReason | MenuCloseReason;

/** Where focus should land when the menu content opens. */
export type MenuOpenFocusIntent = 'first' | 'last';

/** A viewport point (`clientX`/`clientY`) the content can be anchored to instead of an element. */
export type MenuAnchorPoint = { x: number; y: number };

export type MenuOpenChangeDetails = {
	reason: MenuChangeReason;
	event?: Event;
	cancel: () => void;
	isCanceled: boolean;
};

/** Metadata stored for each registered menu item, used for selection and typeahead. */
export type MenuItemData = {
	/** Text used for typeahead matching (falls back to textContent). */
	textValue?: string;
	/** The item's DOM element. */
	element?: HTMLElement;
	/** Disables the item. */
	disabled?: boolean;
	/** The component calls it when the user activates the item. */
	onSelect?: (event?: Event) => void;
	/** Per-item override for the Root `closeOnSelect` default. */
	closeOnSelect?: boolean;
	/** Tells the item that it gets the highlight, or that it loses it. */
	onHighlight?: (isHighlighted: boolean) => void;
};

/**
 * Context shared between Menu components (Root, Trigger, Content, Item, ...).
 * Each Menu / Submenu level provides its own context instance.
 */
export type MenuContext = {
	/** Reason why the menu last closed. */
	closeReason: MenuCanonicalCloseReason;
	/** Whether the menu is open. */
	isOpen: boolean;
	/** Reference to the trigger element. */
	triggerRef: HTMLElement | null;
	/** Reference to the content (role="menu") element. */
	contentRef: HTMLElement | null;

	/**
	 * Viewport point the content should be anchored to, or `null` to anchor to the
	 * trigger element. Set by `Menu.ContextTrigger` from the pointer that opened the
	 * menu; a keyboard open clears it so the panel lands on the surface itself
	 * rather than wherever the pointer happened to be.
	 */
	anchorPoint: MenuAnchorPoint | null;
	/** Whether this menu is opened as a context menu (right click / long press). */
	isContextMenu: boolean;

	/**
	 * At the last item, the arrow keys move the focus to the first item, and at the first item, to
	 * the last one.
	 */
	loop: boolean;
	/** Whether typeahead is enabled. */
	typeahead: boolean;
	/** Default `closeOnSelect` for items that don't override it. */
	closeOnSelect: boolean;

	/** Depth of this menu in a submenu chain (0 for the root menu). */
	layer: number;
	/** Parent menu context, or null for the root menu. */
	parent: MenuContext | null;

	/** Keyboard navigation controller shared with Content + Items. */
	keyboardNav: KeyboardNavigationReturn;

	/** Set the trigger ref (used by Trigger / SubmenuTrigger). */
	setTriggerRef: (el: HTMLElement | null) => void;
	/** Set the content ref (used by Content). */
	setContentRef: (el: HTMLElement | null) => void;
	/** Anchors the content to a viewport point, or back to the trigger with `null`. */
	setAnchorPoint: (point: MenuAnchorPoint | null) => void;
	/** Declares this menu a context menu (used by ContextTrigger on mount/unmount). */
	setContextMenu: (value: boolean) => void;

	/** Toggle the menu open state. */
	toggle: (reason?: MenuOpenReason, event?: Event) => void;
	/** Open the menu. */
	open: (reason?: MenuOpenReason, event?: Event) => void;
	/** Close the menu and return focus to the trigger. */
	close: (reason?: MenuInternalCloseReason, event?: Event) => void;
	/** Called when the open state changes. */
	onOpenChange: (open: boolean, details: MenuOpenChangeDetails) => void;

	/** Requests where focus should land when the content next opens. */
	requestOpenFocus: (intent: MenuOpenFocusIntent) => void;
	/** Reads and clears the pending open-focus intent. */
	consumeOpenFocus: () => MenuOpenFocusIntent | null;

	/** Registers (or updates) an item. */
	registerItem: (id: string | number, data: MenuItemData) => void;
	/** Unregisters an item. */
	unregisterItem: (id: string | number, data?: MenuItemData) => void;
	/**
	 * Whether the given item is currently highlighted (virtually focused).
	 *
	 * NOTE: this is a one-off, NON-reactive snapshot of `keyboardNav.state.focusedId` at call
	 * time — calling it inside a `$derived`/`$effect` will not re-run when the highlight moves.
	 * For reactive highlighting, give an `onHighlight` to `registerItem` (as `Menu.Item` does), or
	 * subscribe to the `keyboardNav.state.focusedId` store.
	 */
	isHighlighted: (id: string | number) => boolean;
	/** Activates an item: runs its `onSelect` and closes unless overridden. */
	selectItem: (id: string | number, event?: Event) => void;

	/** The currently open child submenu context, if any. */
	activeChild: MenuContext | null;
	/** Notifies this menu that a child submenu opened (closes any previous one). */
	notifyChildOpen: (child: MenuContext) => void;
	/** Notifies this menu that a child submenu closed. */
	notifyChildClose: (child: MenuContext) => void;
	/** Closes the currently open child submenu, if any. */
	closeActiveChild: () => void;

	/** Records pointer movement over the content (drives submenu "safe triangle" intent). */
	trackPointer: (x: number, y: number) => void;
	/** Highlights an item from a pointer hover, deferring the close of an open submenu while
	 *  a mouse pointer is travelling toward it. */
	highlightItemFromPointer: (
		id: string | number,
		x: number,
		y: number,
		pointerType?: string
	) => void;
	/** Takes the highlight off an item when a finger leaves it. A finger has no hover: the
	 *  highlight that its press gave must not stay once the finger is gone. */
	clearHighlightFromPointer: (id: string | number) => void;
	/** Cancels a pending deferred highlight (pointer reached the submenu). */
	cancelPendingHighlight: () => void;
};

/**
 * Closes a menu and each menu above it, the deepest one first. `close` acts on one level, thus
 * every close of the whole menu goes through here. A level that refuses does not stop the others.
 */
export function closeMenuChain(menu: MenuContext, reason: MenuCloseReason, event?: Event) {
	for (let level: MenuContext | null = menu; level; level = level.parent) {
		level.close(reason, event);
	}
}

const MENU_CONTEXT_KEY = Symbol('menu');

export function setMenuContext(ctx: MenuContext) {
	setContext(MENU_CONTEXT_KEY, ctx);
}

export function getMenuContext(): MenuContext | undefined {
	return getContext<MenuContext>(MENU_CONTEXT_KEY);
}

export function useMenuContext(part: string): MenuContext {
	const ctx = getMenuContext();
	if (!ctx) {
		throw new Error(`${part} must be used inside a Menu.Root`);
	}
	return ctx;
}
