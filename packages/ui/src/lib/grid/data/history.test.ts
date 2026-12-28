import { describe, expect, it, vi } from 'vitest';
import { createHistory, setPatch } from './history.js';

describe('createHistory', () => {
	it('goes back and forward through changes and groups', () => {
		const row = { total: 1, name: 'a' };
		const onChange = vi.fn();
		const history = createHistory({ onChange });
		history.run(setPatch(row, 'total', 2));
		history.group(() => {
			history.run(setPatch(row, 'total', 3));
			history.group(() => history.run(setPatch(row, 'name', 'b')));
			history.run(setPatch(row, 'total', 4));
		});
		expect(onChange).toHaveBeenCalledTimes(2);
		expect(history.undo()).toBe(true);
		expect(row).toEqual({ total: 2, name: 'a' });
		history.undo();
		expect(row.total).toBe(1);
		expect(history.undo()).toBe(false);
		expect([history.canUndo, history.canRedo]).toEqual([false, true]);
		history.redo();
		history.redo();
		expect(row).toEqual({ total: 4, name: 'b' });
	});

	it('forgets the redo steps after a new change, and the oldest steps at the limit', () => {
		const row = { v: 0 };
		const history = createHistory({ limit: 2 });
		for (const v of [1, 2, 3]) history.run(setPatch(row, 'v', v));
		history.undo();
		history.undo();
		expect(history.undo()).toBe(false);
		expect(row.v).toBe(1);
		history.run(setPatch(row, 'v', 9));
		expect(history.redo()).toBe(false);
		history.clear();
		expect(history.canUndo).toBe(false);
	});

	it('keeps the changes of a group that failed, and ignores changes during an undo', () => {
		const row = { v: 0 };
		const history = createHistory();
		expect(() =>
			history.group(() => {
				history.run(setPatch(row, 'v', 1));
				throw new Error('stop');
			})
		).toThrow('stop');
		history.push({ undo: () => history.run(setPatch(row, 'v', 7)), redo: () => {} });
		history.undo();
		history.undo();
		expect(row.v).toBe(0);
		expect(history.canUndo).toBe(false);
	});
});
