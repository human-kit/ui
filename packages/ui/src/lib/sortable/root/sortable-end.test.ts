import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { byTestId, firePointer, order, startDragAt } from '../../test-utils/sortable.js';
import SortableFrameTest from './sortable-frame-test.svelte';
import SortableTest from './sortable-test.svelte';

const rect = (id: string) => byTestId(id).getBoundingClientRect();

/** The items of the harness are 80px wide, and the grab is from their left edge. */
describe.each(['ltr', 'rtl'] as const)('Sortable, the end of a row (%s)', (dir) => {
	const side = dir === 'ltr' ? 1 : -1;

	async function dragFirst(grabX: number, finger: (last: DOMRect) => { x: number; y: number }) {
		await render(SortableTest, { orientation: 'horizontal', dir });
		const item = byTestId('item-a');
		const start = item.getBoundingClientRect();
		const point = finger(rect('item-d'));
		const grab = { x: dir === 'ltr' ? grabX : 80 - grabX, y: 20 };
		await startDragAt(item, grab, { x: point.x - grab.x, y: point.y - grab.y });
		firePointer(item, 'pointerup', point);
		await tick();
		expect(start.width).toBe(80);
		return order().first;
	}

	it('gives the end to a pointer past the middle of the last item', async () => {
		// The pointer holds the far edge, thus the middle of the item stays before that of the last.
		const items = await dragFirst(76, (last) => ({
			x: last.left + last.width / 2 + side * 10,
			y: last.top + 20
		}));
		expect(items).toEqual(['b', 'c', 'd', 'a']);
	});

	it('does not count a pointer that is off the row of the last item', async () => {
		const items = await dragFirst(76, (last) => ({
			x: last.left + last.width / 2 + side * 10,
			y: last.bottom + 6
		}));
		expect(items).toEqual(['b', 'c', 'a', 'd']);
	});
});

describe('Sortable, lists one under the other in a list of lists', () => {
	async function dragTask(to: () => { x: number; y: number }) {
		await render(SortableFrameTest);
		const task = byTestId('task-c');
		const point = to();
		await startDragAt(task, { x: 20, y: 20 }, { x: point.x - 20, y: point.y - 20 });
		firePointer(task, 'pointerup', point);
		await tick();
		return JSON.parse(byTestId('order').textContent ?? '{}');
	}

	it('gives a list the whole width of the list around it', async () => {
		const result = await dragTask(() => {
			const list = rect('list-two');
			// Beside the list, where its section has nothing else.
			return { x: list.right + 100, y: list.top + 40 };
		});
		expect(result).toEqual({ one: ['a', 'b'], two: ['d', 'c'] });
	});

	it('gives a list the header of its section', async () => {
		const result = await dragTask(() => {
			const title = rect('title-two');
			return { x: title.left + 60, y: title.top + 16 };
		});
		expect(result).toEqual({ one: ['a', 'b'], two: ['c', 'd'] });
	});
});
