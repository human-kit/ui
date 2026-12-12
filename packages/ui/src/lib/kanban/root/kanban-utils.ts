import type { SortableKey } from '../../sortable/root/context.js';
import { defaultGetItemKey } from '../../sortable/root/sortable-utils.js';
import type { KanbanColumnData, KanbanMoveDetails } from './context.js';

/**
 * Applies a move to the columns of a board, for a state that you hold yourself. It returns a new
 * array, and it does not change the columns or the arrays of cards that it receives. A column
 * that the move does not touch stays the same object.
 */
export function applyKanbanMove<C, T extends KanbanColumnData<C>>(
	columns: readonly T[],
	move: KanbanMoveDetails,
	getCardKey: (card: C) => SortableKey = defaultGetItemKey as (card: C) => SortableKey
): T[] {
	const next = columns.slice();
	if (move.kind === 'column') {
		const index = next.findIndex((column) => column.id === move.columnId);
		if (index === -1) return next;
		const [column] = next.splice(index, 1);
		next.splice(Math.max(0, Math.min(move.to.index, next.length)), 0, column);
		return next;
	}

	const fromIndex = next.findIndex((column) => column.id === move.from.columnId);
	const toIndex = next.findIndex((column) => column.id === move.to.columnId);
	if (fromIndex === -1 || toIndex === -1) return next;
	const source = next[fromIndex];
	const cardIndex = source.cards.findIndex((card) => getCardKey(card) === move.cardId);
	if (cardIndex === -1) return next;

	const sourceCards = source.cards.slice();
	const [card] = sourceCards.splice(cardIndex, 1);
	next[fromIndex] = { ...source, cards: sourceCards };
	const target = next[toIndex];
	const targetCards = fromIndex === toIndex ? sourceCards : target.cards.slice();
	targetCards.splice(Math.max(0, Math.min(move.to.index, targetCards.length)), 0, card);
	next[toIndex] = { ...target, cards: targetCards };
	return next;
}
