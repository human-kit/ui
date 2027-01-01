import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId, center, dragTo } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.Board', () => {
	it('is a horizontal list named by its label', async () => {
		const screen = await render(KanbanTest);

		const board = screen.getByRole('list', { name: 'Sprint' }).element();
		expect(board).toBe(byTestId('board'));
		expect(board.getAttribute('data-orientation')).toBe('horizontal');
		expect(board.getAttribute('data-kanban-board')).toBe('true');
		expect(board.querySelectorAll(':scope > [data-kanban-column]')).toHaveLength(3);
	});

	it('never takes a card: a release on the board outside the columns cancels', async () => {
		await render(KanbanTest);

		const board = byTestId('board');
		const rect = board.getBoundingClientRect();
		// The gap between the first two columns is the board itself.
		const gap = byTestId('column-todo').getBoundingClientRect().right + 8;
		await dragTo(byTestId('card-a'), { x: gap, y: rect.top + 60 });

		expect(JSON.parse(byTestId('order').textContent ?? '{}').todo).toEqual(['a', 'b', 'c']);
		expect(center(board).x).toBeGreaterThan(0);
	});
});
