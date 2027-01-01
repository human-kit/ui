import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { createFinger } from '../../test-utils/real-input.js';
import {
	byTestId,
	center,
	firePointer,
	isPaintedOnTop,
	queryTestId,
	startDrag,
	wait
} from '../../test-utils/sortable.js';
import KanbanDropTest from '../root/kanban-drop-test.svelte';
import KanbanTest from '../root/kanban-test.svelte';

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Kanban.Overlay', () => {
	it('shows a copy during a pointer drag, and says when a drop moves nothing', async () => {
		await render(KanbanTest, {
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
		await render(KanbanTest, { withOverlay: true, overlayOnlyInDrag: true });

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
		await render(KanbanTest, { withOverlay: true, columnZIndex: 10, touchDelay: 20 });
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

/** The size and the place of each element of a column or a card, from its corner. */
function layout(node: Element) {
	const origin = node.getBoundingClientRect();
	return [node, ...node.querySelectorAll('*')].map((element) => {
		const rect = element.getBoundingClientRect();
		return [rect.left - origin.left, rect.top - origin.top, rect.width, rect.height].map(
			Math.round
		);
	});
}

describe('Kanban.Overlay without children', () => {
	async function lift(props: Record<string, unknown>, id: string) {
		await render(KanbanDropTest, props);
		const handle = byTestId(id.startsWith('card') ? id : id.replace('column', 'header'));
		const node = byTestId(id);
		const atRest = layout(node);
		const board = layout(byTestId('board'));
		await startDrag(handle, center(handle, 30, 0));
		const overlay = byTestId('overlay');
		const copy = overlay.firstElementChild!.firstElementChild!;
		return { handle, node, atRest, board, overlay, copy };
	}

	it.each([
		['a column', 'column-todo', {}],
		['an empty column', 'column-done', {}],
		['a stretched column', 'column-doing', { align: 'stretch' }],
		['a column with a list that scrolls', 'column-todo', { listHeight: 100 }],
		['a card', 'card-b', {}]
	])('holds a copy of %s at its size, and the board keeps its layout', async (_, id, props) => {
		const { handle, node, atRest, board, overlay, copy } = await lift(props, id);

		expect(layout(copy)).toEqual(atRest);
		expect(layout(overlay)[0].slice(2)).toEqual(atRest[0].slice(2));
		// The place of the item stays, and no other column changes.
		expect(layout(node)).toEqual(atRest);
		expect(layout(byTestId('board'))).toEqual(board);
		firePointer(handle, 'pointerup', center(handle));
		await tick();
		expect(queryTestId('overlay')).toBeNull();
	});

	it('keeps the scroll of a column', async () => {
		await render(KanbanDropTest, { listHeight: 100 });
		byTestId('list-todo').scrollTop = 40;
		const handle = byTestId('header-todo');
		await startDrag(handle, center(handle, 30, 0));
		const list = byTestId('overlay').querySelector('[data-kanban-card-list]')!;
		// Firefox keeps fractions of a pixel.
		expect(list.scrollTop).toBeCloseTo(40, 0);
		firePointer(handle, 'pointerup', center(handle));
	});

	it.skipIf(server.browser !== 'chromium')('keeps the column under a real finger', async () => {
		await render(KanbanDropTest, {});
		const column = byTestId('column-todo');
		const atRest = layout(column);
		const finger = createFinger();
		await finger.down(byTestId('header-todo'));
		await wait(300);
		await finger.move(60, 30);
		const copy = byTestId('overlay').firstElementChild!.firstElementChild!;
		// Fractions of a pixel move with the finger, thus sizes only.
		const sizes = (boxes: number[][]) => boxes.map((box) => box.slice(2));
		expect(sizes(layout(copy))).toEqual(sizes(atRest));
		await finger.up();
	});
});
