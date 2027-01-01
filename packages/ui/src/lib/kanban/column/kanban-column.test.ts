import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId, center, firePointer, startDrag } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.Column', () => {
	it('is an item of the board with the state of its cards', async () => {
		await render(KanbanTest);

		const column = byTestId('column-doing');
		expect(column.getAttribute('role')).toBe('listitem');
		expect(column.getAttribute('data-kanban-column')).toBe('true');
		expect(column.getAttribute('data-column-id')).toBe('doing');
		expect(column.hasAttribute('data-full')).toBe(false);
		expect(byTestId('count-doing').textContent).toBe('1/2');
	});

	it('shows data-dragging and data-shifted during a column drag', async () => {
		await render(KanbanTest);

		const point = center(byTestId('column-done'));
		await startDrag(byTestId('header-todo'), point);
		expect(byTestId('column-todo').getAttribute('data-dragging')).toBe('true');
		expect(byTestId('column-doing').getAttribute('data-shifted')).toBe('true');
		expect(byTestId('header-todo').getAttribute('data-dragging')).toBe('true');
		firePointer(byTestId('header-todo'), 'pointerup', point);
		await tick();
		expect(byTestId('column-todo').hasAttribute('data-dragging')).toBe(false);
	});
});
