// @vitest-environment node

import { describe, expect, it } from 'vitest';
import {
	applySortableMove,
	containsPoint,
	defaultGetItemKey,
	getEdgeScrollSpeed,
	getIndicatorGeometry,
	getInsertionIndex,
	type SortableRect
} from './sortable-utils.js';

function rect(left: number, top: number, width: number, height: number): SortableRect {
	return { left, top, width, height, right: left + width, bottom: top + height };
}

const column = [rect(0, 0, 100, 40), rect(0, 50, 100, 40), rect(0, 100, 100, 40)];
const row = [rect(0, 0, 40, 30), rect(50, 0, 40, 30), rect(100, 0, 40, 30)];

describe('getInsertionIndex', () => {
	it('counts the items whose middle is before the pointer', () => {
		expect(getInsertionIndex({ x: 50, y: 5 }, column, 'vertical')).toBe(0);
		expect(getInsertionIndex({ x: 50, y: 25 }, column, 'vertical')).toBe(1);
		expect(getInsertionIndex({ x: 50, y: 95 }, column, 'vertical')).toBe(2);
		expect(getInsertionIndex({ x: 50, y: 500 }, column, 'vertical')).toBe(3);
		expect(getInsertionIndex({ x: 50, y: 5 }, [], 'vertical')).toBe(0);
	});

	it('reads the horizontal axis, and the text direction', () => {
		expect(getInsertionIndex({ x: 75, y: 0 }, row, 'horizontal')).toBe(2);
		const rtlRow = [rect(100, 0, 40, 30), rect(50, 0, 40, 30), rect(0, 0, 40, 30)];
		expect(getInsertionIndex({ x: 60, y: 0 }, rtlRow, 'horizontal', true)).toBe(2);
		expect(getInsertionIndex({ x: 130, y: 0 }, rtlRow, 'horizontal', true)).toBe(0);
	});
});

describe('getIndicatorGeometry', () => {
	const content = rect(0, 0, 100, 300);

	it('puts the line in the middle of the gap, or at an edge', () => {
		expect(getIndicatorGeometry(1, column, content, 'vertical')).toEqual({
			x: 0,
			y: 45,
			size: 100,
			orientation: 'vertical'
		});
		expect(getIndicatorGeometry(0, column, content, 'vertical').y).toBe(0);
		expect(getIndicatorGeometry(3, column, content, 'vertical').y).toBe(140);
		expect(getIndicatorGeometry(0, [], rect(10, 20, 80, 50), 'vertical')).toEqual({
			x: 10,
			y: 20,
			size: 80,
			orientation: 'vertical'
		});
	});

	it('draws a vertical line in a row, from left to right and from right to left', () => {
		expect(getIndicatorGeometry(1, row, content, 'horizontal')).toMatchObject({
			x: 45,
			y: 0,
			size: 30
		});
		expect(getIndicatorGeometry(3, row, content, 'horizontal').x).toBe(140);
		const rtlRow = [rect(100, 0, 40, 30), rect(50, 0, 40, 30)];
		expect(getIndicatorGeometry(1, rtlRow, content, 'horizontal', true).x).toBe(95);
		expect(getIndicatorGeometry(0, rtlRow, content, 'horizontal', true).x).toBe(140);
		expect(getIndicatorGeometry(2, rtlRow, content, 'horizontal', true).x).toBe(50);
		expect(getIndicatorGeometry(0, [], content, 'horizontal', true).x).toBe(100);
	});
});

describe('getEdgeScrollSpeed', () => {
	it('is 0 in the middle, and grows toward each edge', () => {
		expect(getEdgeScrollSpeed(200, 0, 400, 50, 10)).toBe(0);
		expect(getEdgeScrollSpeed(0, 0, 400, 50, 10)).toBe(-10);
		expect(getEdgeScrollSpeed(25, 0, 400, 50, 10)).toBe(-5);
		expect(getEdgeScrollSpeed(400, 0, 400, 50, 10)).toBe(10);
		expect(getEdgeScrollSpeed(900, 0, 400, 50, 10)).toBe(10);
	});

	it('makes the zone smaller in a small container', () => {
		expect(getEdgeScrollSpeed(30, 0, 100, 50, 10)).toBe(0);
		expect(getEdgeScrollSpeed(10, 0, 100, 50, 10)).toBe(-6);
		expect(getEdgeScrollSpeed(5, 0, 0, 50, 10)).toBe(0);
	});
});

describe('applySortableMove', () => {
	const lists = { todo: [{ id: 'a' }, { id: 'b' }, { id: 'c' }], done: [{ id: 'x' }] };

	it('moves an item in one list', () => {
		const next = applySortableMove(lists, {
			itemId: 'a',
			from: { listId: 'todo', index: 0 },
			to: { listId: 'todo', index: 2 }
		});
		expect(next.todo.map((item) => item.id)).toEqual(['b', 'c', 'a']);
		expect(lists.todo.map((item) => item.id)).toEqual(['a', 'b', 'c']);
	});

	it('moves an item to another list', () => {
		const next = applySortableMove(lists, {
			itemId: 'b',
			from: { listId: 'todo', index: 1 },
			to: { listId: 'done', index: 0 }
		});
		expect(next.todo.map((item) => item.id)).toEqual(['a', 'c']);
		expect(next.done.map((item) => item.id)).toEqual(['b', 'x']);
	});

	it('reads the key with getKey, and leaves the lists when it does not find the item', () => {
		const names = { left: ['one', 'two'], right: [] as string[] };
		const moved = applySortableMove(
			names,
			{ itemId: 'two', from: { listId: 'left', index: 1 }, to: { listId: 'right', index: 5 } },
			(name) => name
		);
		expect(moved).toEqual({ left: ['one'], right: ['two'] });
		const same = applySortableMove(names, {
			itemId: 'none',
			from: { listId: 'left', index: 0 },
			to: { listId: 'right', index: 0 }
		});
		expect(same).toEqual(names);
		expect(
			applySortableMove(names, {
				itemId: 'one',
				from: { listId: 'nowhere', index: 0 },
				to: { listId: 'right', index: 0 }
			})
		).toEqual(names);
	});
});

describe('small helpers', () => {
	it('finds a point in a rect, with the edges in it', () => {
		const box = rect(10, 10, 100, 50);
		expect(containsPoint(box, { x: 10, y: 10 })).toBe(true);
		expect(containsPoint(box, { x: 110, y: 60 })).toBe(true);
		expect(containsPoint(box, { x: 9, y: 30 })).toBe(false);
		expect(containsPoint(box, { x: 50, y: 61 })).toBe(false);
	});

	it('reads the key of an item', () => {
		expect(defaultGetItemKey('a')).toBe('a');
		expect(defaultGetItemKey(3)).toBe(3);
		expect(defaultGetItemKey({ id: 'b', title: 'B' })).toBe('b');
	});

	it('returns a copy when a move names an unknown list or item', () => {
		const lists = { a: ['x', 'y'], b: ['z'] };
		const unknownList = applySortableMove(lists, {
			itemId: 'x',
			from: { listId: 'a', index: 0 },
			to: { listId: 'c', index: 0 }
		});
		expect(unknownList).toEqual(lists);
		expect(unknownList).not.toBe(lists);
		const unknownItem = applySortableMove(lists, {
			itemId: 'q',
			from: { listId: 'a', index: 0 },
			to: { listId: 'b', index: 0 }
		});
		expect(unknownItem).toEqual(lists);
	});

	it('clamps the target index and uses a custom key', () => {
		const lists = { a: [{ key: 1 }, { key: 2 }], b: [{ key: 3 }] };
		const next = applySortableMove(
			lists,
			{ itemId: 1, from: { listId: 'a', index: 0 }, to: { listId: 'b', index: 9 } },
			(item) => item.key
		);
		expect(next).toEqual({ a: [{ key: 2 }], b: [{ key: 3 }, { key: 1 }] });
		expect(lists.a).toHaveLength(2);
	});
});
