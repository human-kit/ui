import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { byTestId, center, firePointer, startDrag } from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.CardList', () => {
	it('is a vertical list named after its column', async () => {
		const screen = await render(KanbanTest);

		const list = screen.getByRole('list', { name: 'Done' }).element();
		expect(list).toBe(byTestId('list-done'));
		expect(list.getAttribute('data-orientation')).toBe('vertical');
		expect(list.getAttribute('data-kanban-card-list')).toBe('true');
	});

	it('grows by --sortable-list-shift when it takes a card', async () => {
		await render(KanbanTest);

		const point = center(byTestId('list-done'));
		await startDrag(byTestId('card-a'), point);
		const step = byTestId('card-a').getBoundingClientRect().height + 8;
		expect(byTestId('list-done').style.getPropertyValue('--sortable-list-shift')).toBe(`${step}px`);
		expect(byTestId('list-todo').style.getPropertyValue('--sortable-list-shift')).toBe(
			`${-step}px`
		);
		expect(byTestId('list-done').getAttribute('data-drop-target')).toBe('true');
		firePointer(byTestId('card-a'), 'pointerup', point);
		await tick();
	});
});
