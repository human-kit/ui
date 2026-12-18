import { getContext, setContext } from 'svelte';
import type {
	SortableAccepts,
	SortableKey,
	SortableMoveReason
} from '../../sortable/root/context.js';

/** The data of one column: an id and the cards in their order. Other fields are yours. */
export type KanbanColumnData<C = unknown> = {
	id: SortableKey;
	cards: C[];
};

/** A card moved: in its column, or to a different column. */
export type KanbanCardMoveDetails = {
	kind: 'card';
	/** The key of the card. */
	cardId: SortableKey;
	/** Where the card was. */
	from: { columnId: SortableKey; index: number };
	/** Where the card goes: its index in the column after the move. */
	to: { columnId: SortableKey; index: number };
	reason: SortableMoveReason;
	event?: Event;
};

/** A column moved to a new place on the board. */
export type KanbanColumnMoveDetails = {
	kind: 'column';
	columnId: SortableKey;
	from: { index: number };
	to: { index: number };
	reason: SortableMoveReason;
	event?: Event;
};

export type KanbanMoveDetails = KanbanCardMoveDetails | KanbanColumnMoveDetails;

export type KanbanDragStartDetails = {
	kind: 'card' | 'column';
	/** The key of the card, or the id of the column. */
	id: SortableKey;
	/** The column of the card, or the column itself. */
	columnId: SortableKey;
	reason: SortableMoveReason;
	event?: Event;
};

export type KanbanDragEndDetails = KanbanDragStartDetails & {
	/** `drop` when the user dropped the card or the column, `cancel` when the drag stopped. */
	outcome: 'drop' | 'cancel';
	/** The move of a drop, or null when the drag moved nothing. */
	move: KanbanMoveDetails | null;
	/**
	 * The last rect of the card or the column on the screen, before the document changes: the
	 * rect of the overlay, or of the item. Null for a move without a drag. See
	 * `SortableDragEndDetails`.
	 */
	dropRect: DOMRect | null;
};

/**
 * Context shared between Kanban.Root and its parts.
 */
export type KanbanRootContext = {
	/** The id of the list of columns, in the Sortable root. */
	boardId: string;
	/** The type of a column item, for the `accepts` of the lists. */
	columnType: string;
	/** The id of the Sortable item of a column. A card can have the same key as a column. */
	columnKey: (columnId: SortableKey) => string;
	/** The column of a Sortable item id, or undefined for a card. */
	columnOfKey: (key: SortableKey) => SortableKey | undefined;
	/** The count of cards in a column, from the data. */
	cardCount: (columnId: SortableKey) => number;
};

const KANBAN_KEY = Symbol('kanban');

export function setKanbanRootContext(ctx: KanbanRootContext) {
	setContext(KANBAN_KEY, ctx);
}

export function useKanbanRootContext(part: string): KanbanRootContext {
	const ctx = getContext<KanbanRootContext>(KANBAN_KEY);
	if (!ctx) {
		throw new Error(`${part} must be used inside a Kanban.Root`);
	}
	return ctx;
}

/** Context shared between Kanban.Column and its header and card list. */
export type KanbanColumnContext = {
	readonly id: SortableKey;
	readonly label: string;
	readonly accepts: SortableAccepts | undefined;
	readonly maxCards: number | undefined;
	readonly locked: boolean;
};

const KANBAN_COLUMN_KEY = Symbol('kanban-column');

export function setKanbanColumnContext(ctx: KanbanColumnContext) {
	setContext(KANBAN_COLUMN_KEY, ctx);
}

export function useKanbanColumnContext(part: string): KanbanColumnContext {
	const ctx = getContext<KanbanColumnContext>(KANBAN_COLUMN_KEY);
	if (!ctx) {
		throw new Error(`${part} must be used inside a Kanban.Column`);
	}
	return ctx;
}
