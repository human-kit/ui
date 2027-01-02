import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import { byTestId, firePointer } from '../../test-utils/sortable.js';
import Harness from './sortable-moving-test.svelte';

// The frame centers the lists, thus a list that grows or shrinks during a drag also moves. The
// items are 40px tall with a gap of 8px: one step is 48px. The lists have a transition of 120ms.

type Point = { x: number; y: number };

const lists = { first: ['a', 'b', 'c'], second: ['x', 'y', 'z'] };
const item = (id: string) => byTestId(`item-${id}`);
const box = (id: string) => item(id).getBoundingClientRect();
const list = (id: string) => byTestId(`list-${id}`).getBoundingClientRect();
const middle = (rect: DOMRect): Point => ({
	x: rect.left + rect.width / 2,
	y: rect.top + rect.height / 2
});
/** The end of the transition of a list. */
const settle = () => wait(220);

const indicator = () =>
	document.querySelector<HTMLElement>('[data-sortable-drop-indicator="true"]');
const index = () => Number(indicator()?.getAttribute('data-index'));

/** A drag of an item by its middle with synthetic events, which all browsers have. */
function hold(id: string) {
	const node = item(id);
	const at = middle(box(id));
	firePointer(node, 'pointerdown', at);
	firePointer(node, 'pointermove', { x: at.x, y: at.y + 8 });
	return {
		/** Moves in small steps, as a hand does, and lets the lists settle. */
		async to(point: Point) {
			const from = { ...at };
			const steps = Math.max(1, Math.ceil(Math.hypot(point.x - from.x, point.y - from.y) / 8));
			for (let step = 1; step <= steps; step++) {
				at.x = from.x + ((point.x - from.x) * step) / steps;
				at.y = from.y + ((point.y - from.y) * step) / steps;
				firePointer(node, 'pointermove', at);
				await tick();
			}
			await settle();
		},
		async drop() {
			firePointer(node, 'pointerup', at);
			await tick();
		},
		cancel: () => firePointer(node, 'pointercancel', at)
	};
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('lists that move during a drag', () => {
	it('keeps the line between the items of a list that moved up as it grew', async () => {
		await render(Harness, { ...lists, row: true, indicator: true });
		const top = list('first').top;
		const held = hold('y');
		const x = middle(box('b')).x;
		await held.to({ x, y: middle(box('b')).y });
		// One step longer, thus half a step higher in the frame.
		expect(list('first').top).toBeCloseTo(top - 24, 0);
		// On to the next place: the line is between the items, not where they were.
		await held.to({ x, y: list('first').top + 2 * 48 + 30 });
		expect(index()).toBe(3);
		const line = indicator()!.getBoundingClientRect().top;
		// Under the last item.
		expect(line).toBeCloseTo(list('first').top + 2 * 48 + 40, 0);
		held.cancel();
	});

	it('aims at the places where the lists are now, after a list above grew', async () => {
		const onMove = vi.fn();
		await render(Harness, { ...lists, onMove });
		const second = list('second').top;
		const held = hold('y');
		const x = middle(box('y')).x;
		// Up into the end of the first list. It grows by one step, and the frame centers the two
		// lists again: the first goes up by half a step and the second down by half a step.
		await held.to({ x, y: list('first').bottom - 6 });
		expect(list('second').top).toBeCloseTo(second + 24, 0);
		// Just past the middle of "c", where it shows now.
		const past = middle(box('c')).y + 5;
		await held.to({ x, y: past });
		expect(middle(box('y')).y).toBeCloseTo(past, 0);
		await held.drop();
		expect(onMove.mock.calls[0][0].to).toEqual({ listId: 'first', index: 3 });
	});

	it('goes on from the places where the lists are after content above them grew', async () => {
		const onMove = vi.fn();
		await render(Harness, { first: ['a', 'b', 'c', 'd'], onMove });
		const held = hold('a');
		const x = middle(box('a')).x;
		await held.to({ x, y: middle(box('a')).y });
		byTestId('banner-grow').click();
		await tick();
		// The place of "c" now, 30px lower than at the pick-up.
		// Just above the middle of "c": between "b" and "c".
		await held.to({ x, y: middle(box('c')).y - 10 });
		await held.drop();
		expect(onMove.mock.calls[0][0].to.index).toBe(1);
	});

	it('does not move a list that leaves the page to the corner of the window', async () => {
		const onMove = vi.fn();
		await render(Harness, { ...lists, row: true, onMove });
		const held = hold('a');
		await held.to({ x: middle(box('a')).x, y: middle(box('a')).y });
		byTestId('list-second').style.display = 'none';
		await settle();
		// Over no list, where a rect of zeros would put the hidden one.
		await held.to({ x: 30, y: 45 });
		await held.drop();
		expect(onMove).not.toHaveBeenCalled();
	});

	it('keeps the places of a right-to-left list that gets wider to the left', async () => {
		const onMove = vi.fn();
		await render(Harness, { first: ['a', 'b'], second: ['x', 'y', 'z'], horizontal: true, onMove });
		const right = list('second').right;
		const width = list('second').width;
		const held = hold('a');
		// The places at rest, which do not change: the list grows away from them.
		const between = { x: box('x').left - 4, y: middle(box('x')).y };
		const next = { x: box('y').left - 4, y: between.y };
		await held.to(between);
		// One step of 68px longer, from the same right edge.
		expect(list('second').right).toBeCloseTo(right, 0);
		expect(list('second').width).toBeCloseTo(width + 68, 0);
		await held.to(next);
		await held.drop();
		expect(onMove.mock.calls[0][0].to).toEqual({ listId: 'second', index: 2 });
	});

	it('starts the drop animation where the item shows, and ends it at its place', async () => {
		await render(Harness, { ...lists, row: true });
		const held = hold('y');
		await held.to(middle(box('b')));
		const shown = box('y');
		await held.drop();
		const slides = () =>
			item('y')
				.getAnimations()
				.filter((motion) => motion.constructor === Animation);
		await expect.poll(() => slides().length).toBe(1);
		const motions = slides();
		motions[0].pause();
		motions[0].currentTime = 0;
		expect(box('y').top).toBeCloseTo(shown.top, 0);
		motions[0].finish();
		await settle();
		expect(box('y').top).toBeCloseTo(list('first').top + 48, 0);
	});

	it('puts the item and the line of a keyboard drag at the room that shows', async () => {
		await render(Harness, { ...lists, row: true, indicator: true });
		const node = item('y');
		node.focus();
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{ArrowLeft}');
		await settle();
		const room = list('first').top + index() * 48;
		expect(box('y').top).toBeCloseTo(room, 0);
		expect(indicator()!.getBoundingClientRect().top).toBeCloseTo(room - 4, 0);
		await userEvent.keyboard('{Escape}');
	});

	it.skipIf(server.browser !== 'chromium')('follows the lists under a real finger', async () => {
		const onMove = vi.fn();
		await render(Harness, { ...lists, onMove });
		const finger = createFinger();
		await finger.down(item('y'));
		await wait(300);
		const x = middle(box('y')).x;
		await finger.moveTo({ x, y: list('first').bottom - 6 }, 16);
		await settle();
		const past = middle(box('c')).y + 5;
		await finger.moveTo({ x, y: past });
		await settle();
		expect(middle(box('y')).y).toBeCloseTo(past, 0);
		await finger.up();
		await expect.poll(() => onMove.mock.calls[0]?.[0].to).toEqual({ listId: 'first', index: 3 });
	});
});
