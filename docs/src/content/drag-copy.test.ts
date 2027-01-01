/// <reference types="@vitest/browser-playwright" />
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
// The styles of the site: the size and the layout of the demos are Tailwind classes.
import '../app.css';
import { createFinger, wait } from '../../../packages/ui/src/lib/test-utils/real-input.js';
import { firePointer } from '../../../packages/ui/src/lib/test-utils/sortable.js';
import Board from './kanban/demos/board.svelte';
import Minimal from './kanban/demos/minimal.svelte';
import MoveTo from './sortable/demos/move-to.svelte';

/**
 * What a person sees in the drag of a demo: the lifted item has the size and the content of the
 * item at rest, and a column shows room for a card at its end.
 */

/**
 * The size of each element of an item, in the order of the document: of the layout, as the turn
 * of the lifted copy makes its rects on the screen larger. The shapes in an icon have none.
 */
function sizes(node: Element): number[][] {
	return [node, ...node.querySelectorAll('*')]
		.filter((element) => element instanceof HTMLElement)
		.map((element) => [element.offsetWidth, element.offsetHeight]);
}

const copy = () => document.querySelector('[data-sortable-copy]');
const overlay = () => document.querySelector<HTMLElement>('[data-sortable-overlay]')!;

/** Lifts an item by the element that starts its drag, and compares the copy with it. */
async function lift(source: Element, item: Element) {
	const atRest = sizes(item);
	const rect = source.getBoundingClientRect();
	const start = { x: rect.left + 8, y: rect.top + rect.height / 2 };
	firePointer(source, 'pointerdown', start);
	firePointer(source, 'pointermove', { x: start.x + 4, y: start.y + 8 });
	await expect.poll(copy).not.toBeNull();
	expect(sizes(copy()!)).toEqual(atRest);
	expect(copy()!.textContent).toBe(item.textContent);
	expect([overlay().offsetWidth, overlay().offsetHeight]).toEqual(atRest[0]);
	firePointer(source, 'pointercancel', start);
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('the lifted item of a demo', () => {
	it.each([
		['kanban', Board],
		['minimal kanban', Minimal]
	])('has the size and the content of each column and card: %s', async (_, Demo) => {
		await render(Demo);
		const columns = document.querySelectorAll('[data-kanban-column]:not([data-locked])');
		for (const column of [...columns].slice(0, 2)) {
			await lift(column.querySelector('[role="button"][aria-label^="Move"]')!, column);
		}
		const card = document.querySelector('[data-kanban-card]')!;
		await lift(card, card);
	});

	it('has the size and the content of an item with a menu', async () => {
		await render(MoveTo);
		const item = document.querySelector('[data-sortable-item]')!;
		await lift(item.querySelector('[data-sortable-handle]')!, item);
	});
});

describe.skipIf(server.browser !== 'chromium')('the minimal Kanban demo, a real finger', () => {
	const column = (id: string) => document.querySelector(`[data-column-id="${id}"]`)!;
	const titles = (id: string) =>
		[...column(id).querySelectorAll('[data-kanban-card]')].map((card) => card.textContent!.trim());

	it('shows room under the last card, and drops the card there', async () => {
		await render(Minimal);
		const card = column('todo').querySelector('[data-kanban-card]')!;
		const last = column('doing').querySelector('[data-kanban-card]')!.getBoundingClientRect();
		const finger = createFinger();
		await finger.down(card);
		await wait(300);
		await finger.moveTo({ x: last.left + last.width / 2, y: last.bottom + 4 });
		// The column has room for one more card and its gap under the last one.
		const list = column('doing').querySelector('[data-kanban-card-list]')!;
		await expect
			.poll(() => list.getBoundingClientRect().bottom - last.bottom)
			.toBeGreaterThan(last.height + 8);
		await finger.up();
		await expect.poll(() => titles('doing')).toEqual(['Draw the logo', 'Write the brief']);
	});

	it('keeps the size of a column under the finger', async () => {
		await render(Minimal);
		const atRest = sizes(column('todo'));
		const finger = createFinger();
		await finger.down(column('todo').querySelector('[role="button"]')!);
		await wait(300);
		await finger.move(70, 20);
		expect(sizes(copy()!)).toEqual(atRest);
		await finger.up();
	});
});
