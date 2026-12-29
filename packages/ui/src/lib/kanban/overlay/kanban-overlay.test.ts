import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	byTestId,
	center,
	firePointer,
	isPaintedOnTop,
	queryTestId,
	startDrag,
	wait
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

	it('paints the lifted card of a finger over the columns that have a z-index', async () => {
		render(KanbanTest, { withOverlay: true, columnZIndex: 10, touchDelay: 20 });
		const finger = { pointerType: 'touch', pointerId: 5 };
		const card = byTestId('card-a');
		const start = center(card);
		firePointer(card, 'pointerdown', start, finger);
		await wait(60);
		// Half of the card stays on its column and half is on the next one.
		firePointer(card, 'pointermove', { x: start.x + 90, y: start.y + 20 }, finger);
		await tick();

		const overlay = byTestId('overlay');
		await expect
			.poll(() => overlay.getBoundingClientRect().left - card.getBoundingClientRect().left)
			.toBeGreaterThan(80);
		const lifted = overlay.getBoundingClientRect();
		const y = lifted.top + lifted.height / 2;
		for (const [columnId, x] of [
			['todo', lifted.left + 10],
			['doing', lifted.right - 10]
		] as const) {
			const column = byTestId(`column-${columnId}`).getBoundingClientRect();
			expect(x > column.left && x < column.right, `the point is over ${columnId}`).toBe(true);
			expect(isPaintedOnTop(overlay, { x, y }), `the card shows over ${columnId}`).toBe(true);
		}
		firePointer(card, 'pointercancel', { x: start.x + 90, y }, finger);
	});
});
