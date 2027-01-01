import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { createFinger, wait } from '../../test-utils/real-input.js';
import { byTestId, firePointer } from '../../test-utils/sortable.js';
import SortableWrapTest from './sortable-wrap-test.svelte';
import { getLines, getWrappedIndex, wrapItems } from './sortable-wrap.js';

type Word = [string, number];
type Point = { x: number; y: number };

// 320px, 304px inside: "patient doctor clinic" fill the first line, "cycle" is on the second.
const words: Word[] = [
	['patient', 90],
	['doctor', 90],
	['clinic', 90],
	['cycle', 90]
];

const item = (id: string) => byTestId(`item-${id}`);
const rect = (id: string) => item(id).getBoundingClientRect();
const order = () => byTestId('order').textContent!.replace(/\s*\|\s*$/, '');
const middle = (box: DOMRect): Point => ({
	x: box.left + box.width / 2,
	y: box.top + box.height / 2
});

/** The place of each item of the page, from the corner of the frame. */
function places() {
	const origin = byTestId('frame').getBoundingClientRect();
	return Object.fromEntries(
		[...document.querySelectorAll<HTMLElement>('[data-sortable-item]')].map((node) => {
			const { left, top } = node.getBoundingClientRect();
			return [node.id, [Math.round(left - origin.left), Math.round(top - origin.top)]];
		})
	);
}

/** Drags an item by its middle to a point, and stays. */
async function drag(id: string, to: Point) {
	const node = item(id);
	const start = middle(rect(id));
	firePointer(node, 'pointerdown', start);
	firePointer(node, 'pointermove', { x: start.x, y: start.y + 8 });
	for (let step = 1; step <= 6; step++) {
		firePointer(node, 'pointermove', {
			x: start.x + ((to.x - start.x) * step) / 6,
			y: start.y + ((to.y - start.y) * step) / 6
		});
	}
	await tick();
	return async () => {
		firePointer(node, 'pointerup', to);
		await tick();
	};
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('the geometry of a list that wraps', () => {
	const box = (left: number, top: number, width = 40, height = 20) => ({
		left,
		top,
		width,
		height,
		right: left + width,
		bottom: top + height
	});

	it('groups the rects in lines, and leaves the dragged one out of the ranges', () => {
		const rects = [box(0, 0), box(50, 0), box(0, 30), box(50, 30), box(0, 60)];
		expect(getLines(rects, 1)).toEqual([
			{ top: 0, bottom: 20, start: 0, end: 1 },
			{ top: 30, bottom: 50, start: 1, end: 3 },
			{ top: 60, bottom: 80, start: 3, end: 4 }
		]);
	});

	it('wraps the items at the width, with the gaps and the alignment', () => {
		const sizes = [
			{ width: 40, height: 20 },
			{ width: 40, height: 30 },
			{ width: 100, height: 20 }
		];
		const layout = { width: 100, columnGap: 10, rowGap: 5, justify: 0.5, align: 1 };
		expect(wrapItems(sizes, layout)).toEqual({
			places: [
				{ x: 5, y: 10 },
				{ x: 55, y: 0 },
				{ x: 0, y: 35 }
			],
			height: 55
		});
	});

	it('gives a hidden item no line and no space', () => {
		const hidden = box(0, 0, 0, 0);
		const rects = [hidden, box(0, 100), box(50, 100), box(0, 130)];
		expect(getLines(rects)).toEqual([
			{ top: 100, bottom: 120, start: 1, end: 3 },
			{ top: 130, bottom: 150, start: 3, end: 4 }
		]);
		const layout = { width: 90, columnGap: 10, rowGap: 5, justify: 0, align: 0 };
		expect(wrapItems([rects[1], hidden, rects[2], rects[3]], layout)).toEqual({
			places: [
				{ x: 0, y: 0 },
				{ x: 50, y: 0 },
				{ x: 50, y: 0 },
				{ x: 0, y: 25 }
			],
			height: 45
		});
	});

	it('gives the end of a line in its free space, and the end of the list under the last one', () => {
		const rects = [box(0, 0), box(50, 0), box(0, 30)];
		const lines = getLines(rects);
		const at = (x: number, y: number, rtl = false) =>
			getWrappedIndex({ x, y }, { x, y }, rects, lines, rtl).index;
		expect(at(200, 10)).toBe(2);
		expect(at(200, 40)).toBe(3);
		expect(at(5, 40)).toBe(2);
		expect(at(5, 90)).toBe(3);
		expect(at(5, -40)).toBe(0);
	});
});

describe.each(['ltr', 'rtl'] as const)('a list that wraps (%s)', (dir) => {
	/** A point after the last item of a line, in the direction of the text. */
	const after = (id: string, gap = 40): Point => {
		const box = rect(id);
		return { x: dir === 'ltr' ? box.right + gap : box.left - gap, y: middle(box).y };
	};

	it('puts an item from the first line after the last one of the second', async () => {
		await render(SortableWrapTest, { words, dir });
		const to = after('cycle');
		const drop = await drag('doctor', to);

		// The gap shows there before the release: the others are where the drop puts them.
		const shown = places();
		await drop();
		expect(order()).toBe('patient clinic cycle doctor');
		const dropped = places();
		for (const id of Object.keys(dropped)) {
			if (id.endsWith(item('doctor').id)) continue;
			expect(shown[id]).toEqual(dropped[id]);
		}
	});

	it('takes the free space under the last line as the end', async () => {
		await render(SortableWrapTest, { words, dir });
		const first = rect('patient');
		const drop = await drag('patient', { x: middle(first).x, y: rect('cycle').bottom + 20 });
		await drop();
		expect(order()).toBe('doctor clinic cycle patient');
	});

	it('moves each item in two axes to its place', async () => {
		await render(SortableWrapTest, { words, dir });
		const atRest = places();
		await drag('cycle', {
			x: middle(rect('patient')).x - (dir === 'ltr' ? 20 : -20),
			y: middle(rect('patient')).y
		});
		const shown = places();
		// "clinic" goes to the second line, to where "cycle" was.
		expect(shown[item('clinic').id]).toEqual(atRest[item('cycle').id]);
		expect(shown[item('patient').id]).toEqual(atRest[item('doctor').id]);
		const clinic = item('clinic');
		expect(clinic.hasAttribute('data-shifted')).toBe(true);
		// The variable of one axis keeps its meaning: one step along the list.
		expect(clinic.style.getPropertyValue('--sortable-shift')).toBe(
			dir === 'ltr' ? '94px' : '-94px'
		);
		expect(clinic.style.getPropertyValue('--sortable-shift-y')).toBe('38px');
		firePointer(item('cycle'), 'pointercancel', { x: 0, y: 0 });
	});

	it('does not change the answer while the pointer is still, with a wide item', async () => {
		const mixed: Word[] = [
			['a', 60],
			['b', 60],
			['c', 60],
			['wide', 240],
			['d', 60],
			['e', 60]
		];
		await render(SortableWrapTest, { words: mixed, dir });
		const node = item('wide');
		const start = middle(rect('wide'));
		const frame = byTestId('frame').getBoundingClientRect();
		firePointer(node, 'pointerdown', start);
		firePointer(node, 'pointermove', { x: start.x, y: start.y + 8 });
		// Over every part of the list, three times at each point.
		for (let y = frame.top; y < frame.top + 160; y += 12) {
			for (let x = frame.left + 10; x < frame.right; x += 30) {
				const seen: string[] = [];
				for (let again = 0; again < 3; again++) {
					firePointer(node, 'pointermove', { x, y });
					await tick();
					seen.push(JSON.stringify(places()));
				}
				expect(new Set(seen).size).toBe(1);
			}
		}
		firePointer(node, 'pointercancel', start);
	});

	it('opens a new line, and gives the list the height of it', async () => {
		const full: Word[] = [
			['a', 90],
			['b', 90],
			['c', 90],
			['d', 90],
			['wide', 140]
		];
		await render(SortableWrapTest, { words: full, dir });
		const list = byTestId('list-first');
		// The end of the first line: "wide" does not fit there, and it goes to the second one.
		const drop = await drag('a', after('wide', 30));
		expect(list.style.getPropertyValue('--sortable-list-shift')).toBe('0px');
		const growth = parseFloat(list.style.getPropertyValue('--sortable-list-shift-y'));
		const shown = list.getBoundingClientRect().height;
		await drop();
		expect(order()).toBe('b c d wide a');
		expect(growth).toBe(0);
		expect(list.getBoundingClientRect().height).toBe(shown);
	});

	it('takes an item from a second list that wraps, at its end', async () => {
		const other: Word[] = [
			['x', 140],
			['y', 140],
			['z', 140]
		];
		const onMove = vi.fn();
		await render(SortableWrapTest, { words, other, dir, onMove });
		const list = byTestId('list-second');
		const height = list.getBoundingClientRect().height;
		const drop = await drag('doctor', after('z', 60));
		await expect.poll(() => list.getBoundingClientRect().height).toBe(height);
		await drop();
		expect(onMove).toHaveBeenCalledOnce();
		expect(onMove.mock.calls[0][0].to).toEqual({ listId: 'second', index: 3 });
		expect(order()).toBe('patient clinic cycle | x y z doctor');
	});

	it('goes on with a target in the line that the list opens for it', async () => {
		const full: Word[] = [
			['a', 140],
			['b', 140],
			['c', 140],
			['d', 140]
		];
		const onMove = vi.fn();
		await render(SortableWrapTest, { words: [['lone', 100]], other: full, dir, onMove });
		const last = rect('d');
		const node = item('lone');
		const drop = await drag('lone', { x: middle(last).x, y: last.bottom + 8 });
		const list = byTestId('list-second');
		expect(list.style.getPropertyValue('--sortable-list-shift-y')).toBe('38px');
		// In the new line, under the old edge of the list.
		firePointer(node, 'pointermove', { x: middle(last).x, y: last.bottom + 30 });
		await tick();
		await drop();
		expect(onMove.mock.calls[0][0].to).toEqual({ listId: 'second', index: 4 });
	});

	it('keeps the target when a pointer trembles where the list moves', async () => {
		// At the end, "lone" fits next to "c". Before "b" it needs a third line.
		const full: Word[] = [
			['a', 140],
			['b', 140],
			['c', 60]
		];
		// No transition: the list moves at once, the hardest case for a loop.
		await render(SortableWrapTest, {
			words: [['lone', 200]],
			other: full,
			dir,
			height: 360,
			transition: false
		});
		const node = item('lone');
		const start = middle(rect('lone'));
		const list = byTestId('list-second');
		const frame = byTestId('frame').getBoundingClientRect();
		const bottom = list.getBoundingClientRect().bottom;
		firePointer(node, 'pointerdown', start);
		firePointer(node, 'pointermove', { x: start.x, y: start.y + 8 });
		let opened = 0;
		for (let y = start.y; y < bottom + 40; y += 5) {
			for (let x = frame.left + 20; x < frame.right; x += 60) {
				const seen: string[] = [];
				for (const dy of [0, 3, 0, -3, 0, 3, 0]) {
					firePointer(node, 'pointermove', { x, y: y + dy });
					await tick();
					const { top } = list.getBoundingClientRect();
					if (top !== Number(seen.at(-1))) seen.push(String(top));
				}
				// The list can move one time, not go and come back.
				expect(seen.length, `${x} ${y}: ${seen}`).toBeLessThanOrEqual(2);
				if (list.style.getPropertyValue('--sortable-list-shift-y') === '38px') opened++;
			}
		}
		// The scan did go where the list opens a line, and thus moves.
		expect(opened).toBeGreaterThan(0);
		firePointer(node, 'pointercancel', start);
	}, 30000);

	it('keeps the places with a centered list', async () => {
		await render(SortableWrapTest, { words, dir, justify: 'center' });
		const drop = await drag('patient', after('cycle', 20));
		const shown = places();
		await drop();
		expect(order()).toBe('doctor clinic cycle patient');
		const dropped = places();
		for (const id of Object.keys(dropped)) {
			if (id.endsWith(item('patient').id)) continue;
			expect(shown[id]).toEqual(dropped[id]);
		}
	});

	it('moves with the keyboard, in two axes', async () => {
		await render(SortableWrapTest, { words, dir });
		const node = item('patient');
		const atRest = places();
		node.focus();
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{End}');
		await tick();
		expect(node.style.getPropertyValue('--sortable-drag-y')).toBe('38px');
		expect(places()[item('clinic').id]).toEqual(atRest[item('doctor').id]);
		await userEvent.keyboard(' ');
		await expect.poll(order).toBe('doctor clinic cycle patient');
	});

	it.skipIf(server.browser !== 'chromium')('takes the end with a real finger', async () => {
		await render(SortableWrapTest, { words, dir });
		const to = after('cycle');
		const finger = createFinger();
		await finger.down(item('doctor'));
		await wait(300);
		await finger.moveTo(to);
		await finger.up();
		await expect.poll(order).toBe('patient clinic cycle doctor');
	});
});
