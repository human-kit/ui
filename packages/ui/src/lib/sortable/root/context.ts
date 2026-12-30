import { getContext, setContext } from 'svelte';
import type { SortableIndicatorGeometry } from './sortable-utils.js';

/** The id of an item or of a list. */
export type SortableKey = string | number;

export type SortableOrientation = 'vertical' | 'horizontal';

/**
 * How a move started: a drag with a pointer or with the keyboard, or a choice in a menu of move
 * targets (`Sortable.MoveTargets`).
 */
export type SortableMoveReason = 'pointer' | 'keyboard' | 'menu';

/** A place in a list. The index counts the items of the list without the moved item. */
export type SortablePosition = { listId: SortableKey; index: number };

export type SortableMoveDetails = {
	/** The id of the item that moved. */
	itemId: SortableKey;
	/** Where the item was. */
	from: SortablePosition;
	/** Where the item goes: its index in the list after the move. */
	to: SortablePosition;
	reason: SortableMoveReason;
	event?: Event;
};

export type SortableDragStartDetails = {
	itemId: SortableKey;
	from: SortablePosition;
	reason: SortableMoveReason;
	event?: Event;
};

export type SortableDragEndDetails = {
	itemId: SortableKey;
	from: SortablePosition;
	/** Where the item went, or null when the drag did not move it. */
	to: SortablePosition | null;
	reason: SortableMoveReason;
	/** `drop` when the user dropped the item, `cancel` when the user cancelled the drag. */
	outcome: 'drop' | 'cancel';
	/**
	 * The last rect of the item on the screen, in viewport coordinates, before the document
	 * changes: the rect of the `Sortable.Overlay` in a pointer drag with an overlay, else the rect
	 * of the item with its drag offset. Animate the item from there to its new place. A cancel
	 * gives it too, for the way back. Null for a move without a drag (`moveItem`), and when the
	 * item is not in the document.
	 */
	dropRect: DOMRect | null;
	event?: Event;
};

/** What a list knows about an item that comes to it, for `accepts`. */
export type SortableItemInfo = {
	id: SortableKey;
	/** The `type` of the item, or undefined. */
	type: string | undefined;
	/** The list the item comes from. */
	listId: SortableKey;
};

/** The types of item that a list takes, or a function that decides. */
export type SortableAccepts = readonly string[] | ((item: SortableItemInfo) => boolean);

export type SortableAnnouncementType = 'start' | 'over' | 'drop' | 'cancel';

/** The data of one announcement, for `getAnnouncement`. */
export type SortableAnnouncementDetails = {
	/**
	 * - `start`: the user picked up an item.
	 * - `over`: the item has a new target with the keyboard.
	 * - `drop`: the user dropped the item.
	 * - `cancel`: the drag stopped, and the item is back at its first position.
	 */
	type: SortableAnnouncementType;
	itemId: SortableKey;
	/** The text of the item. */
	itemLabel: string;
	/** The list of the position. */
	listId: SortableKey;
	/** The text of the list, or an empty string. */
	listLabel: string;
	/** The position in the list, from 1. */
	position: number;
	/** The count of items in the list with the moved item. */
	size: number;
	reason: SortableMoveReason;
};

/** An item, as its list knows it. */
export type SortableItemRegistration = {
	id: SortableKey;
	/** The item element. */
	element: () => HTMLElement | null;
	/** The element that takes the focus and starts a drag: the handle, or the item. */
	source: () => HTMLElement | null;
	readonly disabled: boolean;
	readonly type: string | undefined;
	/** The text of the item, for the announcements. */
	label: () => string;
};

/** A list, as the root knows it. */
export type SortableListRegistration = {
	id: SortableKey;
	element: () => HTMLElement | null;
	readonly orientation: SortableOrientation;
	readonly disabled: boolean;
	readonly maxItems: number | undefined;
	accepts: (item: SortableItemInfo) => boolean;
	label: () => string;
	/** The items in the order of the document. */
	getItems: () => SortableItemRegistration[];
	getItem: (id: SortableKey) => SortableItemRegistration | undefined;
	/** Whether the list has a bound `items` array that the root can write. */
	readonly hasItems: boolean;
	/** Takes an item out of the bound array, and returns it. */
	takeItem: (id: SortableKey) => { value: unknown } | undefined;
	/** Puts an item into the bound array. */
	insertItem: (value: unknown, index: number) => void;
	/** Makes the item the tab stop of the list. */
	setActiveItem: (id: SortableKey) => void;
};

/** The state of a drag, from the pick-up to the drop or the cancel. */
export type SortableDragState = {
	itemId: SortableKey;
	from: SortablePosition;
	reason: SortableMoveReason;
	/** Where a drop puts the item, or null when there is no valid target. */
	target: SortablePosition | null;
	/** The list under the pointer, also when it refuses the item. */
	overListId: SortableKey | null;
	/** The line where the item lands, in viewport coordinates. */
	indicator: SortableIndicatorGeometry | null;
	/** The item next to the line, and its side, for `data-drop-position`. */
	edge: { itemId: SortableKey; side: 'before' | 'after' } | null;
};

/**
 * Context shared between Sortable.Root and its parts.
 */
export type SortableRootContext = {
	/** The id of the root element. Every ARIA id of the parts is made from it. */
	rootId: string;
	/** The id of the element with the keyboard instructions, for `aria-describedby`. */
	instructionsId: string;
	readonly isDisabled: boolean;
	/** The drag, or null. */
	readonly drag: SortableDragState | null;
	/** Whether the drag follows a pointer. False for a keyboard drag. */
	readonly isPointerDrag: boolean;
	/** Whether a `Sortable.Overlay` is in the root. */
	readonly hasOverlay: boolean;
	/** The text of the role of an item, for `aria-roledescription`. */
	readonly itemRoleDescription: string;
	/** The default name of a handle, for an item label. */
	getHandleLabel: (itemLabel: string) => string;
	registerList: (list: SortableListRegistration) => () => void;
	/** Registers an overlay. `paint` writes the position of the pointer on it. */
	registerOverlay: (element: () => HTMLElement | null) => {
		paint: () => void;
		unregister: () => void;
	};
	/** Answers a press on the element that starts a drag. */
	pressSource: (
		event: PointerEvent,
		listId: SortableKey,
		itemId: SortableKey,
		options: { handle: boolean; delayTouch?: boolean }
	) => void;
	/** Answers a key on the element that starts a drag. Returns whether it used the key. */
	keySource: (event: KeyboardEvent, listId: SortableKey, itemId: SortableKey) => boolean;
	/** Answers a click without a pointer, for example from a screen reader. */
	clickSource: (event: MouseEvent, listId: SortableKey, itemId: SortableKey) => void;
	/** Answers the loss of the focus by the element that starts a drag. */
	blurSource: (event: FocusEvent, itemId: SortableKey) => void;
	/** Starts a keyboard drag of an item. Returns whether the drag started. */
	pickUp: (itemId: SortableKey, event?: Event) => boolean;
	/** Drops the item of the drag at its target. */
	drop: (event?: Event) => void;
	/** Stops the drag, and keeps the item at its first position. */
	cancel: (event?: Event) => void;
	/**
	 * Moves an item to a position without a drag, for a menu of your own. It obeys `accepts`,
	 * `maxItems` and `disabled`. A move is a drop: the root calls `onMove` and then `onDragEnd`,
	 * it says the move, and the item takes the focus. Returns whether the item moved.
	 */
	moveItem: (itemId: SortableKey, to: SortablePosition, reason: SortableMoveReason) => boolean;
	/** Whether a list takes an item. */
	canDrop: (itemId: SortableKey, listId: SortableKey) => boolean;
	/** The lists, in the order of the document. */
	getLists: () => SortableListRegistration[];
	/** The distances in pixels that an item moves to show the target. */
	getShift: (itemId: SortableKey) => SortableShift;
	/** How many pixels longer a list is with the target, along its axis. */
	getListShift: (listId: SortableKey) => number;
	/** How many pixels taller a list is with the target. */
	getListGrowth: (listId: SortableKey) => number;
	/** Says a message in the polite live region. */
	announce: (message: string) => void;
	/** The id of an item that waits for the focus after a move, or null. */
	readonly pendingFocusId: SortableKey | null;
	/**
	 * The count of moves since the mount. It changes after the document shows a move. Read it in a
	 * `$derived` that reads the order of the items: the order of the document is not reactive.
	 */
	readonly moveCount: number;
	/** Gives the focus to the item that waits for it, if the item is in the document. */
	restoreFocus: () => void;
};

const SORTABLE_KEY = Symbol('sortable');

export function setSortableRootContext(ctx: SortableRootContext) {
	setContext(SORTABLE_KEY, ctx);
}

export function getSortableRootContext(): SortableRootContext | undefined {
	return getContext<SortableRootContext>(SORTABLE_KEY);
}

export function useSortableRootContext(part: string): SortableRootContext {
	const ctx = getSortableRootContext();
	if (!ctx) {
		throw new Error(`${part} must be used inside a Sortable.Root`);
	}
	return ctx;
}

// What an item shows of a drag, as bits of one number: a state per boolean is memory and mount
// time on every item of a long list.
export const ITEM_DRAGGING = 1;
export const ITEM_PLACEHOLDER = 2;
export const ITEM_DROP_BEFORE = 4;
export const ITEM_DROP_AFTER = 8;

/**
 * The move of an item that shows the target: one step `along` its list, and the exact move on the
 * two axes, which differs in a list that wraps.
 */
export type SortableShift = { along: number; x: number; y: number };

/**
 * A `Sortable.Item`, as its list and the root know it. The root and the list write the state of
 * an item on it, thus an item does not read the drag: a change of the drag reaches only the
 * items that show it. Internal: `SortableItemRegistration` is the public type.
 */
export type SortableItemPart = SortableItemRegistration & {
	/** Writes what the item shows of the drag: `ITEM_*` bits, and its shift in pixels. */
	setDrag: (bits: number, shift: SortableShift) => void;
	setTabStop: (tabStop: boolean) => void;
};

/** A `Sortable.List`, as the root knows it. Internal. */
export type SortableListPart = SortableListRegistration & {
	/** The items of the list, in no order. */
	parts: () => Iterable<SortableItemPart>;
};

/** The root, as a `Sortable.List` knows it. Internal. */
export type SortableRootPart = SortableRootContext & {
	/** Writes the state of the drag on an item that registers. */
	syncItem: (item: SortableItemPart) => void;
	/** The element of the item of the drag, for the copy of the overlay. */
	dragElement: () => HTMLElement | null;
};

/** Context shared between Sortable.List and its items. */
export type SortableListContext = {
	readonly id: SortableKey;
	readonly orientation: SortableOrientation;
	readonly isDisabled: boolean;
	registerItem: (item: SortableItemPart) => () => void;
	/**
	 * Whether a new item is the source of its drag, before its content renders: what the last
	 * item was. The items write it. A wrong guess costs one more write of the attributes of the
	 * item.
	 */
	guessSource: boolean;
	setActiveItem: (id: SortableKey) => void;
};

const SORTABLE_LIST_KEY = Symbol('sortable-list');

export function setSortableListContext(ctx: SortableListContext) {
	setContext(SORTABLE_LIST_KEY, ctx);
}

export function useSortableListContext(part: string): SortableListContext {
	const ctx = getContext<SortableListContext>(SORTABLE_LIST_KEY);
	if (!ctx) {
		throw new Error(`${part} must be used inside a Sortable.List`);
	}
	return ctx;
}

/** Context shared between Sortable.Item and its handle. */
export type SortableItemContext = {
	readonly id: SortableKey;
	/** The id of the item element. */
	readonly elementId: string;
	/** The `label` of the item, or an empty string. */
	readonly text: string;
	readonly disabled: boolean;
	readonly isDragging: boolean;
	readonly isTabStop: boolean;
	registerHandle: (element: () => HTMLElement | null) => () => void;
	/** The handle reports its focus, for the data attributes of the item. */
	setSourceFocus: (focused: boolean, focusVisible: boolean) => void;
};

const SORTABLE_ITEM_KEY = Symbol('sortable-item');

export function setSortableItemContext(ctx: SortableItemContext) {
	setContext(SORTABLE_ITEM_KEY, ctx);
}

export function getSortableItemContext(): SortableItemContext | undefined {
	return getContext<SortableItemContext>(SORTABLE_ITEM_KEY);
}

export function useSortableItemContext(part: string): SortableItemContext {
	const ctx = getContext<SortableItemContext>(SORTABLE_ITEM_KEY);
	if (!ctx) {
		throw new Error(`${part} must be used inside a Sortable.Item`);
	}
	return ctx;
}
