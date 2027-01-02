import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.Card', () => {
	it('is a sortable item of its column', async () => {
		await render(KanbanTest);

		const card = byTestId('card-a');
		expect(card.getAttribute('role')).toBe('listitem');
		expect(card.getAttribute('data-kanban-card')).toBe('true');
		expect(card.getAttribute('aria-roledescription')).toBe('sortable item');
		expect(card.getAttribute('tabindex')).toBe('0');
		expect(byTestId('card-b').getAttribute('tabindex')).toBe('-1');
	});

	it('does not move when it is disabled', async () => {
		await render(KanbanTest, {
			columns: [
				{
					id: 'todo',
					title: 'To do',
					cards: [
						{ id: 'a', title: 'Alpha', disabled: true },
						{ id: 'b', title: 'Bravo' }
					]
				}
			]
		});

		byTestId('card-a').focus();
		await userEvent.keyboard(' {ArrowDown} ');
		expect(byTestId('card-a').getAttribute('data-disabled')).toBe('true');
		expect(JSON.parse(byTestId('order').textContent ?? '{}').todo).toEqual(['a', 'b']);
	});
});
