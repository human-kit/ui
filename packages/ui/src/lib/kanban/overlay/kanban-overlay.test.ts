import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	byTestId,
	center,
	firePointer,
	queryTestId,
	startDrag
} from '../../test-utils/sortable.js';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.Overlay', () => {
	it('shows a copy during a pointer drag, and says when a drop moves nothing', async () => {
		render(KanbanTest, {
			withOverlay: true,
			columns: [
				{ id: 'todo', title: 'To do', cards: [{ id: 'a', title: 'Alpha' }] },
				{ id: 'done', title: 'Done', locked: true, cards: [] }
			]
		});

		expect(queryTestId('overlay')).toBeNull();
		const point = center(byTestId('list-done'));
		await startDrag(byTestId('card-a'), point);
		const overlay = byTestId('overlay');
		expect(overlay.getAttribute('data-kanban-overlay')).toBe('true');
		expect(overlay.getAttribute('aria-hidden')).toBe('true');
		// The locked column refuses the card.
		expect(byTestId('overlay-content').getAttribute('data-can-drop')).toBe('false');
		expect(byTestId('card-a').getAttribute('data-placeholder')).toBe('true');
		firePointer(byTestId('card-a'), 'pointerup', point);
		await tick();
		expect(queryTestId('overlay')).toBeNull();
	});

	it('leaves no card marked after a drop when the overlay is only there during the drag', async () => {
		render(KanbanTest, { withOverlay: true, overlayOnlyInDrag: true });

		const point = center(byTestId('list-done'));
		await startDrag(byTestId('card-a'), point);
		expect(byTestId('card-a').getAttribute('data-placeholder')).toBe('true');
		firePointer(byTestId('card-a'), 'pointerup', point);
		await tick();

		expect(queryTestId('overlay')).toBeNull();
		expect(byTestId('card-a').closest('[data-testid="list-done"]')).not.toBeNull();
		expect(byTestId('card-a').hasAttribute('data-dragging')).toBe(false);
		expect(byTestId('card-a').hasAttribute('data-placeholder')).toBe(false);
	});
});
