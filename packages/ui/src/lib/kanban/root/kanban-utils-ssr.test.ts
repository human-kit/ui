// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { applyKanbanMove } from './kanban-utils.js';

const board = () => [
	{ id: 'todo', title: 'To do', cards: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] },
	{ id: 'doing', title: 'Doing', cards: [{ id: 'd' }] },
	{ id: 'done', title: 'Done', cards: [] as { id: string }[] }
];

const ids = (columns: ReturnType<typeof board>) =>
	Object.fromEntries(columns.map((column) => [column.id, column.cards.map((card) => card.id)]));

describe('applyKanbanMove', () => {
	it('moves a card in its column', () => {
		const columns = board();
		const next = applyKanbanMove(columns, {
			kind: 'card',
			cardId: 'a',
			from: { columnId: 'todo', index: 0 },
			to: { columnId: 'todo', index: 2 },
			reason: 'pointer'
		});

		expect(ids(next).todo).toEqual(['b', 'c', 'a']);
		// The input does not change, and an untouched column stays the same object.
		expect(ids(columns).todo).toEqual(['a', 'b', 'c']);
		expect(next[1]).toBe(columns[1]);
		expect(next[0].title).toBe('To do');
	});

	it('moves a card to another column, and clamps the index', () => {
		const next = applyKanbanMove(board(), {
			kind: 'card',
			cardId: 'b',
			from: { columnId: 'todo', index: 1 },
			to: { columnId: 'done', index: 9 },
			reason: 'keyboard'
		});

		expect(ids(next)).toEqual({ todo: ['a', 'c'], doing: ['d'], done: ['b'] });
	});

	it('moves a column', () => {
		const columns = board();
		const next = applyKanbanMove(columns, {
			kind: 'column',
			columnId: 'todo',
			from: { index: 0 },
			to: { index: 2 },
			reason: 'menu'
		});

		expect(next.map((column) => column.id)).toEqual(['doing', 'done', 'todo']);
		expect(next[2]).toBe(columns[0]);
	});

	it('uses getCardKey, and changes nothing for an unknown card or column', () => {
		const columns = [
			{ id: 1, cards: [{ key: 'x' }, { key: 'y' }] },
			{ id: 2, cards: [] as { key: string }[] }
		];
		const move = {
			kind: 'card' as const,
			cardId: 'y',
			from: { columnId: 1, index: 1 },
			to: { columnId: 2, index: 0 },
			reason: 'pointer' as const
		};

		const next = applyKanbanMove(columns, move, (card: { key: string }) => card.key);
		expect(next[1].cards).toEqual([{ key: 'y' }]);
		expect(
			applyKanbanMove(columns, { ...move, cardId: 'nope' }, (card: { key: string }) => card.key)
		).toEqual(columns);
		expect(applyKanbanMove(columns, { ...move, to: { columnId: 9, index: 0 } })).toEqual(columns);
		expect(
			applyKanbanMove(columns, {
				kind: 'column',
				columnId: 9,
				from: { index: 0 },
				to: { index: 1 },
				reason: 'pointer'
			})
		).toEqual(columns);
	});
});
