import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type {
	SortableAccepts,
	SortableAnnouncementDetails,
	SortableDragEndDetails,
	SortableDragStartDetails,
	SortableKey,
	SortableMoveDetails,
	SortableOrientation,
	SortableRootContext
} from './root/context.js';
import type { SortableMoveTarget } from './move-targets/move-targets.js';

/** The options of `dropAnimation`. */
export type SortableDropAnimationOptions = {
	/** The duration in milliseconds. The default is 200. */
	duration?: number;
	/** The CSS easing. The default is `cubic-bezier(0.23, 1, 0.32, 1)`. */
	easing?: string;
};

export type SortableDropAnimation = boolean | SortableDropAnimationOptions;

export type SortableRootProps = {
	/** A stable id, from which the component makes its internal ARIA ids. Give one on a server. */
	id?: string;
	/**
	 * The component calls it when an item moves: at a drop on a new position, or at a call of
	 * `moveItem` on the context. It does not call it for a drop at the first position.
	 *
	 * The call comes before the document changes. Read the positions of the items here, and again
	 * after `await tick()`, to animate the move yourself.
	 */
	onMove?: (details: SortableMoveDetails) => void;
	/** The component calls it when the user picks up an item. */
	onDragStart?: (details: SortableDragStartDetails) => void;
	/**
	 * The component calls it when a drag ends, with a drop or with a cancel. A release outside the
	 * lists, or over a list that refuses the item, is a cancel. A call of `moveItem` on the context,
	 * for example from `Sortable.MoveTargets`, ends with a drop too. The call comes before the
	 * document changes, as for `onMove`.
	 */
	onDragEnd?: (details: SortableDragEndDetails) => void;
	/**
	 * Give your own code full control of the items. The component stops to write a move into the
	 * bound `items` of the lists, and it reports the move only through `onMove`.
	 */
	controlledItems?: boolean;
	/** Disables each drag. The items stay in the tab order. */
	disabled?: boolean;
	/**
	 * How far a mouse, a pen or a handle must move, in pixels, before a drag starts. A shorter
	 * press is a click. The default is 5.
	 */
	dragThreshold?: number;
	/**
	 * How long a finger must stay on an item without a handle, in milliseconds, before a drag
	 * starts. A swipe before that time scrolls the page. A handle does not wait. The default is 250.
	 * On a button or a link in the item, the drag also waits for a move, thus a slow tap clicks.
	 */
	touchDelay?: number;
	/**
	 * Scrolls the nearest container, and then the window, when the pointer comes near an edge
	 * during a drag. Only a container around the lists, or around the item of the drag, scrolls.
	 * The default is on.
	 */
	autoScroll?: boolean;
	/**
	 * Vibrates the device for a short time when a finger picks up an item. It does nothing in a
	 * browser without the Vibration API, and some browsers vibrate only after a first tap on the
	 * page. The default is off.
	 */
	haptics?: boolean;
	/**
	 * Slides the items from where they were shown to their new places after a drop, a cancel or a
	 * move from a menu. Give `true` for 200 ms, or the duration in milliseconds and the easing.
	 * It animates only the items on the screen, with `transform`, and it does nothing with
	 * `prefers-reduced-motion`. A new drag, or a new move, stops it at once. The default is off.
	 */
	dropAnimation?: SortableDropAnimation;
	/**
	 * The text that tells a screen reader how to move an item with the keyboard. The default is a
	 * text in the locale.
	 */
	instructions?: string;
	/**
	 * Makes the text of an announcement. Return a string to say it, null or an empty string to
	 * say nothing, and undefined to say the default text.
	 */
	getAnnouncement?: (details: SortableAnnouncementDetails) => string | null | undefined;
	/** The content: the lists. */
	children?: Snippet;
	/** The CSS class names of the root element. */
	class?: string;
	/** A bindable reference to the root element. */
	element?: HTMLDivElement | null;
	/** A bindable reference to the context, for a composition of your own. */
	context?: SortableRootContext;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id'>;

export type SortableListProps<T = unknown> = {
	/** The id of the list. A move reports it in `from` and `to`. */
	id: SortableKey;
	/**
	 * The data of the list, in the order of the items. When you bind it, the component writes
	 * each move into it. Give one `Sortable.Item` for each entry, in the same order.
	 */
	items?: T[];
	/** The key of an entry of `items`: the `id` of its `Sortable.Item`. The default reads `id`. */
	getItemKey?: (item: T) => SortableKey;
	/** The direction of the items. The arrow keys and the drop line follow it. The default is vertical. */
	orientation?: SortableOrientation;
	/**
	 * The items that the list takes from other lists: an array of item types, or a function. An
	 * array refuses an item without a `type`. The list always takes its own items back.
	 */
	accepts?: SortableAccepts;
	/** The most items the list holds. A list that is full refuses items from other lists. */
	maxItems?: number;
	/** Disables the list. Its items do not move, and it takes no item. */
	disabled?: boolean;
	/** The text of the list: its accessible name, and the name in the announcements. */
	label?: string;
	/** The accessible name of the list, when you give no `label`. */
	'aria-label'?: string;
	/** The id of the element that gives the list its name, for example a heading. */
	'aria-labelledby'?: string;
	/** The content: the items and the drop indicator. */
	children?: Snippet;
	/** The CSS class names of the list. */
	class?: string;
	/** A bindable reference to the list element. */
	element?: HTMLDivElement | null;
} & Omit<
	HTMLAttributes<HTMLDivElement>,
	'class' | 'children' | 'id' | 'role' | 'aria-label' | 'aria-labelledby'
>;

export type SortableItemRenderState = {
	/** Whether the user drags this item. */
	dragging: boolean;
	/** Whether the item stays at its place while an overlay follows the pointer. */
	placeholder: boolean;
	/** Whether the element that starts a drag has the focus. */
	focused: boolean;
	/** Whether that focus must show, for the keyboard. */
	focusVisible: boolean;
	disabled: boolean;
};

export type SortableItemProps = {
	/** The id of the item. A move reports it in `itemId`. */
	id: SortableKey;
	/** The type of the item, for the `accepts` of a list. */
	type?: string;
	/** Stops the drag of this item. The item stays in the tab order. */
	disabled?: boolean;
	/**
	 * The text of the item, for the announcements and for the name of its handle. The default is
	 * the text in the item.
	 */
	label?: string;
	/**
	 * The content. As a snippet with one argument, it receives the render state: `dragging`,
	 * `placeholder`, `focused`, `focusVisible` and `disabled`.
	 */
	children?: Snippet<[SortableItemRenderState]> | Snippet;
	/** The CSS class names of the item. */
	class?: string;
	/** A bindable reference to the item element. */
	element?: HTMLDivElement | null;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id' | 'role'>;

export type SortableHandleProps = {
	/** The accessible name of the handle. The default is "Move" and the `label` of the item. */
	'aria-label'?: string;
	/**
	 * Makes a finger wait for the `touchDelay` of the root on the handle, as on an item without a
	 * handle. A swipe on the handle then scrolls the page. Use it for a large handle, for example
	 * the header of a column. The default is off: a drag from a handle starts at once.
	 */
	delayTouch?: boolean;
	/** The content, for example an icon. */
	children?: Snippet;
	/** The CSS class names of the handle. */
	class?: string;
	/** A bindable reference to the handle element. */
	element?: HTMLDivElement | null;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-label'>;

export type SortableDropIndicatorProps = {
	/** The content of the line, for example a dot at its start. */
	children?: Snippet;
	/** The CSS class names of the line. */
	class?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

export type SortableOverlayRenderState = {
	/** The id of the item of the drag. */
	itemId: SortableKey;
	/** The id of the list the item comes from. */
	listId: SortableKey;
	/** Whether a drop now moves the item: the pointer is on a list that takes it. */
	canDrop: boolean;
};

export type SortableOverlayProps = {
	/**
	 * What the overlay shows. It receives the render state: `itemId`, `listId` and `canDrop`.
	 * Without it, the overlay holds a copy of the element of the item, with `data-sortable-copy`
	 * on the copy.
	 */
	children?: Snippet<[SortableOverlayRenderState]>;
	/** The CSS class names of the overlay. */
	class?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;

export type SortableMoveTargetsRenderState = {
	/**
	 * The places the item can move to, in a fixed order: back one step, forward one step, the
	 * start, the end, and each other list that takes the item. Each has a `label` in the locale, a
	 * `disabled` state and a `move` function.
	 */
	targets: SortableMoveTarget[];
	/** The text of the item. */
	itemLabel: string;
	/** A name in the locale for the button that opens the targets, for example "Move options for Apple". */
	triggerLabel: string;
};

export type SortableMoveTargetsProps = {
	/** The id of the item to move. The default is the `Sortable.Item` around the part. */
	itemId?: SortableKey;
	/** Where a move to a different list puts the item. The default is `end`. */
	listPosition?: 'start' | 'end';
	/**
	 * The content. It receives the render state: `targets`, `itemLabel` and `triggerLabel`. Make
	 * one menu item, or one button, for each target.
	 */
	children?: Snippet<[SortableMoveTargetsRenderState]>;
};
