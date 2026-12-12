// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import KanbanTest from './kanban-test.svelte';

function getTag(source: string, marker: string) {
	const markerIndex = source.indexOf(marker);
	if (markerIndex === -1) return '';
	const tagStart = source.lastIndexOf('<', markerIndex);
	const tagEnd = source.indexOf('>', markerIndex);
	if (tagStart === -1 || tagEnd === -1) return '';
	return source.slice(tagStart, tagEnd + 1);
}

describe('Kanban SSR', () => {
	it('renders the board, the columns, the headers and the cards before hydration', () => {
		const { body } = render(KanbanTest);

		const board = getTag(body, 'data-testid="board"');
		expect(board).toContain('role="list"');
		expect(board).toContain('aria-label="Sprint"');
		expect(board).toContain('data-orientation="horizontal"');
		expect(board).toContain('data-kanban-board="true"');
		const column = getTag(body, 'data-testid="column-todo"');
		expect(column).toContain('role="listitem"');
		expect(column).toContain('data-kanban-column="true"');
		expect(column).toContain('data-column-id="todo"');
		// The header is the handle: the column itself is not a tab stop.
		expect(column).not.toContain('tabindex');
		const header = getTag(body, 'data-testid="header-todo"');
		expect(header).toContain('role="button"');
		expect(header).toContain('aria-label="Move To do"');
		expect(header).toContain('tabindex="0"');
		expect(header).not.toContain('touch-action: none');
		expect(getTag(body, 'data-testid="header-doing"')).toContain('tabindex="-1"');
		const list = getTag(body, 'data-testid="list-todo"');
		expect(list).toContain('role="list"');
		expect(list).toContain('aria-label="To do"');
		expect(list).toContain('data-orientation="vertical"');
		const card = getTag(body, 'data-testid="card-a"');
		expect(card).toContain('role="listitem"');
		expect(card).toContain('tabindex="0"');
		expect(card).toContain('aria-roledescription="sortable item"');
		expect(card).toContain('data-kanban-card="true"');
		expect(body).toContain('1/2');
	});

	it('renders a full column, a locked column and the card handles', () => {
		const { body } = render(KanbanTest, {
			props: {
				withHandles: true,
				columns: [
					{
						id: 'doing',
						title: 'Doing',
						maxCards: 1,
						cards: [{ id: 'd', title: 'Delta' }]
					},
					{ id: 'done', title: 'Done', locked: true, cards: [{ id: 'e', title: 'Echo' }] }
				]
			}
		});

		const doing = getTag(body, 'data-testid="column-doing"');
		expect(doing).toContain('data-full="true"');
		expect(body).toContain('1/1 full');
		const done = getTag(body, 'data-testid="column-done"');
		expect(done).toContain('data-locked="true"');
		expect(getTag(body, 'data-testid="header-done"')).toContain('aria-disabled="true"');
		expect(getTag(body, 'data-testid="list-done"')).toContain('data-disabled="true"');
		const handle = getTag(body, 'data-testid="handle-d"');
		expect(handle).toContain('role="button"');
		expect(handle).toContain('aria-label="Move Delta"');
		expect(handle).toContain('data-kanban-card-handle="true"');
		expect(handle).toContain('touch-action: none');
	});

	it('renders the move targets trigger, and no overlay', () => {
		const { body } = render(KanbanTest, { props: { withMenus: true, withOverlay: true } });

		expect(body).toContain('aria-label="Move options for Alpha"');
		expect(body).not.toContain('data-kanban-overlay');
	});
});
