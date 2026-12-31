import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type {
	SortableAccepts,
	SortableAnnouncementDetails,
	SortableKey,
	SortableRootContext
} from '../sortable/root/context.js';
import type { SortableDropAnimation, SortableItemRenderState } from '../sortable/types.js';
import type {
	KanbanColumnData,
	KanbanDragEndDetails,
	KanbanDragStartDetails,
	KanbanMoveDetails
} from './root/context.js';

export type KanbanRootProps<C = unknown> = {
	/** A stable id, from which the component makes its internal ARIA ids. Give one on a server. */
	id?: string;
	/**
	 * The columns of the board, each with its `id` and its `cards`. When you bind it, the component
	 * writes each move into it. Give one `Kanban.Column` for each column and one `Kanban.Card` for
	 * each card, in the same order.
	 */
	columns?: KanbanColumnData<C>[];
	/** The key of a card: the `id` of its `Kanban.Card`. The default reads `id`. */
	getCardKey?: (card: C) => SortableKey;
	/**
	 * Give your own code full control of the columns. The component stops to write a move into
	 * `columns`, and it reports the move only through `onMove`. `applyKanbanMove` applies it.
	 */
	controlledColumns?: boolean;
	/**
	 * The component calls it when a card or a column moves. `kind` tells which. The call comes
	 * before the document changes.
	 */
	onMove?: (details: KanbanMoveDetails) => void;
	/** The component calls it when the user picks up a card or a column. */
	onDragStart?: (details: KanbanDragStartDetails) => void;
	/** The component calls it when a drag ends, with a drop or with a cancel. */
	onDragEnd?: (details: KanbanDragEndDetails) => void;
	/** Disables each drag. The cards and the columns stay in the tab order. */
	disabled?: boolean;
	/** How far a mouse or a pen must move, in pixels, before a drag starts. The default is 5. */
	dragThreshold?: number;
	/**
	 * How long a finger must stay on a card or a column header, in milliseconds, before a drag
	 * starts. A swipe before that time scrolls the board. The default is 250.
	 * On a button or a link in a card, the drag also waits for a move, thus a slow tap clicks.
	 */
	touchDelay?: number;
	/** Scrolls the board and the columns when the pointer comes near an edge. The default is on. */
	autoScroll?: boolean;
	/** Vibrates the device for a short time when a finger picks up a card. The default is off. */
	haptics?: boolean;
	/** Slides the cards and the columns to their new places after a drop. The default is off. */
	dropAnimation?: SortableDropAnimation;
	/** The text that tells a screen reader how to move a card with the keyboard. */
	instructions?: string;
	/** Makes the text of an announcement, as on `Sortable.Root`. */
	getAnnouncement?: (details: SortableAnnouncementDetails) => string | null | undefined;
	/** The content: the board, and an overlay. */
	children?: Snippet;
	/** The CSS class names of the root element. */
	class?: string;
	/** A bindable reference to the root element. */
	element?: HTMLDivElement | null;
	/** A bindable reference to the Sortable context, for a composition of your own. */
	context?: SortableRootContext;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id'>;

export type KanbanBoardProps = {
	/** The text of the board: its accessible name, and the name in the announcements of a column. */
	label?: string;
	/** The accessible name of the board, when you give no `label`. */
	'aria-label'?: string;
	/** The id of the element that gives the board its name, for example a heading. */
	'aria-labelledby'?: string;
	/** The content: the columns. */
	children?: Snippet;
	/** The CSS class names of the board. Give it `overflow-x: auto` for a board that scrolls. */
	class?: string;
	/** A bindable reference to the board element. */
	element?: HTMLDivElement | null;
} & Omit<
	HTMLAttributes<HTMLDivElement>,
	'class' | 'children' | 'id' | 'role' | 'aria-label' | 'aria-labelledby'
>;

export type KanbanColumnRenderState = SortableItemRenderState & {
	/** The count of cards in the column. */
	count: number;
	/** The most cards in the column, or undefined. */
	maxCards: number | undefined;
	/** Whether the column holds `maxCards` cards: it takes no card from a different column. */
	full: boolean;
	locked: boolean;
	/** Whether a dragged card is over the column, also when the column refuses it. */
	over: boolean;
	/** Whether a drop puts the dragged card in the column. */
	dropTarget: boolean;
};

export type KanbanColumnProps = {
	/** The id of the column: the `id` of its entry in `columns`. */
	id: SortableKey;
	/** The text of the column: the name of its card list and of its header, and in the announcements. */
	label: string;
	/** The cards that the column takes from other columns: an array of card types, or a function. */
	accepts?: SortableAccepts;
	/** The most cards in the column, a limit of the work in progress. A full column takes no card. */
	maxCards?: number;
	/**
	 * Locks the column: its cards do not move, it takes no card, and the user cannot drag the
	 * column. Other columns can still move past it.
	 */
	locked?: boolean;
	/**
	 * The content: a header and a card list. As a snippet with one argument, it receives the render
	 * state: the state of a `Sortable.Item`, and `count`, `maxCards`, `full`, `locked`, `over` and
	 * `dropTarget`.
	 */
	children?: Snippet<[KanbanColumnRenderState]> | Snippet;
	/** The CSS class names of the column. */
	class?: string;
	/** A bindable reference to the column element. */
	element?: HTMLDivElement | null;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id' | 'role'>;

export type KanbanColumnHeaderProps = {
	/** The accessible name of the header. The default is "Move" and the label of the column. */
	'aria-label'?: string;
	/** The content, for example the title and the count of cards. */
	children?: Snippet;
	/** The CSS class names of the header. */
	class?: string;
	/** A bindable reference to the header element. */
	element?: HTMLDivElement | null;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'role' | 'aria-label'>;

export type KanbanCardListProps = {
	/** The accessible name of the list. The default is the label of the column. */
	label?: string;
	/** The accessible name of the list, in place of `label`. */
	'aria-label'?: string;
	/** The id of the element that gives the list its name. */
	'aria-labelledby'?: string;
	/** The content: the cards. */
	children?: Snippet;
	/** The CSS class names of the list. */
	class?: string;
	/** A bindable reference to the list element. */
	element?: HTMLDivElement | null;
} & Omit<
	HTMLAttributes<HTMLDivElement>,
	'class' | 'children' | 'id' | 'role' | 'aria-label' | 'aria-labelledby'
>;

export type KanbanCardProps = {
	/** The key of the card. Each card of the board has a different key. */
	id: SortableKey;
	/** The type of the card, for the `accepts` of a column. */
	type?: string;
	/** Stops the drag of this card. The card stays in the tab order. */
	disabled?: boolean;
	/** The text of the card, for the announcements, the handle and the move targets. */
	label?: string;
	/** The content. As a snippet with one argument, it receives the render state of the item. */
	children?: Snippet<[SortableItemRenderState]> | Snippet;
	/** The CSS class names of the card. */
	class?: string;
	/** A bindable reference to the card element. */
	element?: HTMLDivElement | null;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children' | 'id' | 'role'>;

export type KanbanOverlayRenderState = {
	/** `card` or `column`: the kind of the drag. */
	kind: 'card' | 'column';
	/** The key of the card, or the id of the column. */
	id: SortableKey;
	/** The column of the card, or the column itself. */
	columnId: SortableKey;
	/** Whether a drop now moves the card or the column. */
	canDrop: boolean;
};

export type KanbanOverlayProps = {
	/**
	 * What the overlay shows. It receives `kind`, `id`, `columnId` and `canDrop`. Without it, the
	 * overlay holds a copy of the element of the card or of the column, with `data-sortable-copy`
	 * on the copy.
	 */
	children?: Snippet<[KanbanOverlayRenderState]>;
	/** The CSS class names of the overlay. */
	class?: string;
} & Omit<HTMLAttributes<HTMLDivElement>, 'class' | 'children'>;
