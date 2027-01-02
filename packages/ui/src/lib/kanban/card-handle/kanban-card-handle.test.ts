import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { below, byTestId, dragTo } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.CardHandle', () => {
	it('is the only part of the card that starts a drag', async () => {
		const screen = await render(KanbanTest, { withHandles: true });

		const handle = screen.getByRole('button', { name: 'Move Alpha' }).element();
		expect(handle).toBe(byTestId('handle-a'));
		expect(handle.getAttribute('data-kanban-card-handle')).toBe('true');
		expect(byTestId('card-a').hasAttribute('tabindex')).toBe(false);

		await dragTo(byTestId('handle-a'), below(byTestId('card-d')));
		expect(JSON.parse(byTestId('order').textContent ?? '{}').doing).toEqual(['d', 'a']);
	});
});
