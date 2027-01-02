import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.ColumnHeader', () => {
	it('is the handle of its column, with one tab stop for the board', async () => {
		const screen = await render(KanbanTest);

		const header = screen.getByRole('button', { name: 'Move Doing' }).element() as HTMLElement;
		expect(header).toBe(byTestId('header-doing'));
		expect(header.getAttribute('data-kanban-column-header')).toBe('true');
		expect(header.getAttribute('tabindex')).toBe('-1');
		expect(byTestId('header-todo').getAttribute('tabindex')).toBe('0');
		expect(header.getAttribute('aria-describedby')).toBeTruthy();

		byTestId('header-todo').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(header);
		expect(header.getAttribute('data-focus-visible')).toBe('true');
	});
});
