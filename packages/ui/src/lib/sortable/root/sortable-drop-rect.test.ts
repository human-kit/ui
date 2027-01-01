import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	below,
	byTestId,
	center,
	firePointer,
	order,
	queryTestId,
	startDrag
} from '../../test-utils/sortable.js';
import type { SortableDragEndDetails, SortableRootContext } from './context.js';
import SortableTest from './sortable-test.svelte';

type Box = { left: number; top: number; width: number; height: number };

function box(rect: DOMRectReadOnly | null | undefined): Box | null {
	if (!rect) return null;
	return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}

/** The rect of an element moved by the distance from `from` to `to`. */
function moved(rect: DOMRect, from: { x: number; y: number }, to: { x: number; y: number }): Box {
	return {
		left: rect.left + to.x - from.x,
		top: rect.top + to.y - from.y,
		width: rect.width,
		height: rect.height
	};
}

function expectBox(actual: Box | null, expected: Box | null) {
	expect(actual).not.toBeNull();
	for (const key of ['left', 'top', 'width', 'height'] as const) {
		expect(actual![key]).toBeCloseTo(expected![key], 1);
	}
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Sortable drop rect', () => {
	it('gives the rect of the overlay at a drop, read before the overlay goes', async () => {
		const ends: SortableDragEndDetails[] = [];
		let overlayInCallback: Box | null = null;
		await render(SortableTest, {
			withOverlay: true,
			onDragEnd: (details) => {
				ends.push(details);
				overlayInCallback = box(queryTestId('overlay')?.getBoundingClientRect());
			}
		});

		const item = byTestId('item-a');
		const start = item.getBoundingClientRect();
		const grab = center(item);
		const point = below(byTestId('item-c'));
		await startDrag(item, point);
		firePointer(item, 'pointerup', point);
		await tick();

		expect(ends[0]).toMatchObject({ itemId: 'a', outcome: 'drop' });
		expect(ends[0].dropRect).toBeInstanceOf(DOMRect);
		expectBox(box(ends[0].dropRect), overlayInCallback);
		expectBox(box(ends[0].dropRect), moved(start, grab, point));
		expect(queryTestId('overlay')).toBeNull();
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('gives the rect of the item without an overlay, with its drag offset', async () => {
		const ends: SortableDragEndDetails[] = [];
		await render(SortableTest, { follow: true, onDragEnd: (details) => ends.push(details) });

		const item = byTestId('item-a');
		const start = item.getBoundingClientRect();
		const grab = center(item);
		const point = below(byTestId('item-c'));
		await startDrag(item, point);
		firePointer(item, 'pointerup', point);
		await tick();

		expectBox(box(ends[0].dropRect), moved(start, grab, point));
		// The offset goes after `onDragEnd`.
		expect(item.style.getPropertyValue('--sortable-drag-x')).toBe('');
	});

	it('gives the rect at a cancel too, for the way back', async () => {
		const ends: SortableDragEndDetails[] = [];
		await render(SortableTest, { withOverlay: true, onDragEnd: (details) => ends.push(details) });

		const item = byTestId('item-a');
		const start = item.getBoundingClientRect();
		const grab = center(item);
		const outside = center(byTestId('outside'));
		await startDrag(item, outside);
		firePointer(item, 'pointerup', outside);
		await tick();

		expect(ends[0]).toMatchObject({ outcome: 'cancel', to: null });
		expectBox(box(ends[0].dropRect), moved(start, grab, outside));
	});

	it('gives the rect of the item at the target of a keyboard drag', async () => {
		const ends: SortableDragEndDetails[] = [];
		let itemInCallback: Box | null = null;
		await render(SortableTest, {
			follow: true,
			onDragEnd: (details) => {
				ends.push(details);
				itemInCallback = box(byTestId('item-a').getBoundingClientRect());
			}
		});

		const item = byTestId('item-a');
		const start = item.getBoundingClientRect();
		item.focus();
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{ArrowDown}');
		await userEvent.keyboard(' ');
		await tick();

		expect(ends[0]).toMatchObject({ outcome: 'drop', reason: 'keyboard' });
		expectBox(box(ends[0].dropRect), itemInCallback);
		// The item showed one step lower: the height of an item and the gap.
		expect(ends[0].dropRect!.top).toBeCloseTo(start.top + 48, 1);
	});

	it('gives no rect for a move without a drag', async () => {
		const ends: SortableDragEndDetails[] = [];
		let context: SortableRootContext | undefined;
		await render(SortableTest, {
			onDragEnd: (details) => ends.push(details),
			onContext: (value) => (context = value)
		});
		await expect.poll(() => context).toBeDefined();

		expect(context!.moveItem('a', { listId: 'second', index: 0 }, 'menu')).toBe(true);
		expect(ends[0]).toMatchObject({ outcome: 'drop', reason: 'menu', dropRect: null });
	});
});
