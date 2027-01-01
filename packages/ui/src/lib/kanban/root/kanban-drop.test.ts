import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import { byTestId, firePointer, type Point } from '../../test-utils/sortable.js';
import KanbanDropTest from './kanban-drop-test.svelte';

/**
 * Where a card lands at the end of a column: under it, past its last card, in the room that
 * opens, and with the pointer far from the middle of the card. The cards are 40px high with a
 * gap of 8px, and the grab is from the top of the card.
 */

const rect = (id: string) => byTestId(id).getBoundingClientRect();
const order = (): Record<string, string[]> => JSON.parse(byTestId('order').textContent ?? '{}');

/** The list of the target, and the card that the drop goes next to. */
function target(): string {
	const lists = [...document.querySelectorAll<HTMLElement>('[data-drop-target]')]
		.map((node) => node.dataset.testid ?? '')
		.filter((id) => id.startsWith('list-'));
	const edges = [...document.querySelectorAll<HTMLElement>('[data-drop-position]')].map(
		(node) => `${node.dataset.dropPosition} ${node.dataset.testid}`
	);
	return [...lists, ...edges].join(', ');
}

/** Drags a card with the mouse, from `grab` under its top. The drag stays open. */
async function drag(cardId: string, grab: number) {
	const card = byTestId(`card-${cardId}`);
	const box = card.getBoundingClientRect();
	const start = { x: box.left + box.width / 2, y: box.top + grab };
	let last: Point = start;
	firePointer(card, 'pointerdown', start);
	firePointer(card, 'pointermove', { x: start.x, y: start.y + 8 });
	return {
		start,
		async to(point: Point) {
			last = point;
			firePointer(card, 'pointermove', point);
			await tick();
		},
		async drop() {
			firePointer(card, 'pointerup', last);
			await tick();
		}
	};
}

describe.each(['ltr', 'rtl'] as const)('Kanban, the end of a column (%s)', (dir) => {
	it('aims at the cards where a centered board has them now', async () => {
		const onMove = vi.fn();
		await render(KanbanDropTest, { dir, height: 500, onMove });
		const top = rect('board').top;
		const card = await drag('d', 20);
		const list = () => rect('list-todo');
		const x = list().left + list().width / 2;
		// The tallest column gets one card more, thus the board goes up by half a step.
		await card.to({ x, y: list().top + 40 });
		await expect.poll(() => rect('board').top).toBeCloseTo(top - 24, 0);
		// Just past the middle of "c", where the board has it now.
		await card.to({ x, y: list().top + 8 + 2 * 48 + 30 });
		await card.drop();
		expect(onMove.mock.calls[0][0].to).toEqual({ columnId: 'todo', index: 3 });
	});

	it('takes a card under a short column, not to the taller column next to it', async () => {
		await render(KanbanDropTest, { dir });
		const card = await drag('c', 20);
		const column = rect('column-doing');
		// Off the middle of its column, thus the floating card covers a part of the source too.
		const side = dir === 'ltr' ? -40 : 40;
		await card.to({ x: column.left + column.width / 2 + side, y: column.bottom + 40 });
		expect(target()).toBe('list-doing, after card-d');
		await card.drop();
		expect(order().doing).toEqual(['d', 'c']);
	});

	it('gives the end to a pointer past the middle of the last card', async () => {
		const onMove = vi.fn();
		await render(KanbanDropTest, { dir, onMove });
		const card = await drag('a', 36);
		const last = rect('card-d');
		// The middle of the floating card is still above the middle of the last card.
		await card.to({ x: last.left + last.width / 2, y: last.bottom - 6 });
		expect(target()).toBe('list-doing, after card-d');
		await card.drop();
		expect(order().doing).toEqual(['d', 'a']);
		expect(onMove.mock.calls[0][0].to).toEqual({ columnId: 'doing', index: 1 });
	});

	it('keeps the target under the column while the pointer is there', async () => {
		await render(KanbanDropTest, { dir });
		const card = await drag('d', 4);
		const column = rect('column-todo');
		const last = rect('card-c');
		// The finger is just under the column, and the card hangs below it.
		await card.to({ x: last.left + last.width / 2, y: column.bottom + 8 });
		expect(target()).toBe('list-todo, after card-c');
		await card.drop();
		expect(order().todo).toEqual(['a', 'b', 'c', 'd']);
	});

	it('keeps the target in the room that the column opened', async () => {
		await render(KanbanDropTest, { dir });
		const card = await drag('d', 20);
		const before = rect('column-todo');
		const x = before.left + before.width / 2;
		await card.to({ x, y: rect('card-c').bottom - 6 });
		expect(rect('column-todo').height).toBeCloseTo(before.height + 48, 0);
		await card.to({ x, y: before.bottom + 30 });
		expect(target()).toBe('list-todo, after card-c');
		await card.drop();
		expect(order().todo).toEqual(['a', 'b', 'c', 'd']);
	});
});

describe('Kanban, the end of a column', () => {
	it('takes a card under the list of a stretched column', async () => {
		await render(KanbanDropTest, { align: 'stretch' });
		const card = await drag('c', 20);
		const column = rect('column-doing');
		await card.to({ x: column.left + 50, y: column.bottom - 10 });
		expect(target()).toBe('list-doing, after card-d');
		await card.drop();
		expect(order().doing).toEqual(['d', 'c']);
	});

	it('takes a card at the start from over the header of a column', async () => {
		await render(KanbanDropTest);
		const card = await drag('c', 20);
		const header = rect('header-doing');
		await card.to({ x: header.left + 50, y: header.top + 16 });
		expect(target()).toBe('list-doing, before card-d');
		await card.drop();
		expect(order().doing).toEqual(['c', 'd']);
	});

	it('cancels a release far under the board', async () => {
		await render(KanbanDropTest);
		const card = await drag('c', 20);
		const column = rect('column-todo');
		await card.to({ x: column.left + column.width / 2, y: column.bottom + 90 });
		expect(target()).toBe('');
		await card.drop();
		expect(order().todo).toEqual(['a', 'b', 'c']);
	});

	it('goes to the end and back one time each, with no flicker', async () => {
		await render(KanbanDropTest);
		const card = await drag('a', 36);
		const last = rect('card-d');
		const x = last.left + last.width / 2;
		const seen: string[] = [];
		const see = () => {
			if (seen.at(-1) !== target()) seen.push(target());
		};
		for (let y = last.top + 8; y <= last.bottom + 20; y++) {
			await card.to({ x, y });
			see();
		}
		expect(seen).toEqual(['list-doing, before card-d', 'list-doing, after card-d']);
		seen.length = 0;
		for (let y = last.bottom + 20; y >= last.top + 8; y--) {
			await card.to({ x, y });
			see();
		}
		expect(seen).toEqual(['list-doing, after card-d', 'list-doing, before card-d']);
		await card.drop();
	});

	it('keeps the place before the last card for a card that is much taller', async () => {
		const tall = (id: string, height: number) => ({ id, title: id, height });
		await render(KanbanDropTest, {
			columns: [
				{ id: 'todo', title: 'To do', cards: [tall('t', 160)] },
				{ id: 'doing', title: 'Doing', cards: [tall('d', 40), tall('e', 40)] }
			]
		});
		// The finger holds the bottom of the card: it is far under the middle of the card.
		const card = await drag('t', 156);
		const first = rect('card-d');
		const x = first.left + first.width / 2;
		const places = new Set<string>();
		for (let y = first.top + 80; y <= first.top + 220; y += 2) {
			await card.to({ x, y });
			places.add(target());
		}
		expect([...places]).toContain('list-doing, before card-e');
		expect([...places]).toContain('list-doing, after card-e');
		await card.drop();
	});

	it('takes a card to an empty column from the space under it', async () => {
		await render(KanbanDropTest);
		const card = await drag('a', 20);
		const column = rect('column-done');
		await card.to({ x: column.left + column.width / 2, y: rect('column-todo').bottom - 10 });
		expect(target()).toBe('list-done');
		await card.drop();
		expect(order().done).toEqual(['a']);
	});

	it('gives the end of a column that scrolls on its own', async () => {
		const cards = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, title: id }));
		await render(KanbanDropTest, {
			listHeight: 150,
			columns: [
				{ id: 'todo', title: 'To do', cards },
				{ id: 'doing', title: 'Doing', cards: [{ id: 'z', title: 'z' }] }
			]
		});
		const card = await drag('z', 20);
		const list = rect('list-todo');
		await card.to({ x: list.left + list.width / 2, y: list.bottom - 4 });
		const node = byTestId('list-todo');
		await expect.poll(() => node.scrollHeight - node.clientHeight - node.scrollTop).toBeLessThan(1);
		await wait(50);
		await card.to({ x: list.left + list.width / 2, y: list.bottom - 3 });
		await card.drop();
		expect(order().todo).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'z']);
	});
});

describe.skipIf(server.browser !== 'chromium')('Kanban, the end of a column, a real finger', () => {
	async function lift(cardId: string, grab: number) {
		const finger = createFinger();
		await finger.down(byTestId(`card-${cardId}`), grab);
		await wait(300);
		return finger;
	}

	it('drops a card under the last card of a column in a board that is scrolled', async () => {
		await render(KanbanDropTest, { boardWidth: 340 });
		byTestId('board').scrollLeft = 60;
		const column = rect('column-doing');
		const finger = await lift('b', 4);
		await finger.moveTo({ x: column.left + 60, y: column.bottom + 6 });
		expect(target()).toBe('list-doing, after card-d');
		expect(byTestId('board').scrollLeft).toBe(60);
		await finger.up();
		await expect.poll(() => order().doing).toEqual(['d', 'b']);
	});
});
