import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	above,
	below,
	byTestId,
	center,
	dragTo,
	firePointer,
	liveRegionText,
	order,
	queryTestId,
	startDrag,
	startDragAt,
	wait
} from '../../test-utils/sortable.js';
import { createTouchMove } from '../../test-utils/touch.js';
import type {
	SortableAnnouncementDetails,
	SortableDragEndDetails,
	SortableMoveDetails,
	SortableRootContext
} from './context.js';
import SortableTest from './sortable-test.svelte';

beforeEach(async () => {
	// The real cursor of an earlier file can rest on the lists.
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Sortable pointer drag', () => {
	it('reorders a list and reports the move', async () => {
		const moves: SortableMoveDetails[] = [];
		await render(SortableTest, { onMove: (details) => moves.push(details) });

		await dragTo(byTestId('item-a'), below(byTestId('item-c')));

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
		expect(moves).toHaveLength(1);
		expect(moves[0]).toMatchObject({
			itemId: 'a',
			from: { listId: 'first', index: 0 },
			to: { listId: 'first', index: 2 },
			reason: 'pointer'
		});
	});

	it('moves an item up, before the item under the pointer', async () => {
		await render(SortableTest);

		await dragTo(byTestId('item-d'), above(byTestId('item-b')));

		expect(order().first).toEqual(['a', 'd', 'b', 'c']);
	});

	it('moves an item to another list', async () => {
		const moves: SortableMoveDetails[] = [];
		await render(SortableTest, { onMove: (details) => moves.push(details) });

		await dragTo(byTestId('item-b'), below(byTestId('item-y')));

		expect(order()).toEqual({ first: ['a', 'c', 'd'], second: ['x', 'y', 'b'] });
		expect(moves[0]).toMatchObject({
			itemId: 'b',
			from: { listId: 'first', index: 1 },
			to: { listId: 'second', index: 2 }
		});
	});

	it('moves an item into an empty list', async () => {
		await render(SortableTest, { second: [] });

		const list = byTestId('list-second');
		expect(list.hasAttribute('data-empty')).toBe(true);
		await dragTo(byTestId('item-a'), center(list));

		expect(order()).toEqual({ first: ['b', 'c', 'd'], second: ['a'] });
	});

	it('does not drag on a press that moves less than the threshold, and keeps the click', async () => {
		const onMove = vi.fn();
		const onDragStart = vi.fn();
		const clicks: string[] = [];
		await render(SortableTest, { onMove, onDragStart, onItemClick: (id) => clicks.push(id) });

		const item = byTestId('item-a');
		const start = center(item);
		firePointer(item, 'pointerdown', start);
		firePointer(item, 'pointermove', { x: start.x + 2, y: start.y + 2 });
		firePointer(item, 'pointerup', { x: start.x + 2, y: start.y + 2 });
		await tick();
		expect(onDragStart).not.toHaveBeenCalled();
		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);

		await userEvent.click(item);
		expect(clicks).toEqual(['a']);
		expect(onMove).not.toHaveBeenCalled();
	});

	it('swallows the click that follows the release of a drag', async () => {
		const clicks: string[] = [];
		await render(SortableTest, { onItemClick: (id) => clicks.push(id) });

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-b')));
		const point = below(byTestId('item-b'));
		firePointer(item, 'pointerup', point);
		item.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
		await tick();

		expect(clicks).toEqual([]);
	});

	it('honors a custom threshold', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { dragThreshold: 30, onDragStart });

		const item = byTestId('item-a');
		const start = center(item);
		firePointer(item, 'pointerdown', start);
		firePointer(item, 'pointermove', { x: start.x, y: start.y + 20 });
		expect(onDragStart).not.toHaveBeenCalled();
		firePointer(item, 'pointermove', { x: start.x, y: start.y + 31 });
		expect(onDragStart).toHaveBeenCalledTimes(1);
		firePointer(item, 'pointerup', { x: start.x, y: start.y + 31 });
	});

	it('shows the state of the drag in data attributes', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-y')));

		expect(byTestId('root').getAttribute('data-dragging')).toBe('true');
		expect(item.getAttribute('data-dragging')).toBe('true');
		expect(byTestId('item-b').hasAttribute('data-dragging')).toBe(false);
		expect(byTestId('list-first').getAttribute('data-dragging')).toBe('true');
		expect(byTestId('list-first').hasAttribute('data-drop-target')).toBe(false);
		expect(byTestId('list-second').getAttribute('data-drop-target')).toBe('true');
		expect(byTestId('list-second').getAttribute('data-over')).toBe('true');
		expect(byTestId('item-y').getAttribute('data-drop-position')).toBe('after');
		expect(queryTestId('indicator-second')).not.toBeNull();
		expect(queryTestId('indicator-first')).toBeNull();
		// The item follows the pointer only through its offset.
		expect(item.style.getPropertyValue('--sortable-drag-x')).not.toBe('');
		expect(item.style.getPropertyValue('--sortable-drag-y')).not.toBe('');

		firePointer(item, 'pointerup', below(byTestId('item-y')));
		await tick();

		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
		expect(byTestId('list-second').hasAttribute('data-drop-target')).toBe(false);
		expect(queryTestId('indicator-second')).toBeNull();
		expect(byTestId('item-a').style.getPropertyValue('--sortable-drag-x')).toBe('');
	});

	it('shows no target outside the lists, and cancels a release there', async () => {
		const ends: SortableDragEndDetails[] = [];
		const onMove = vi.fn();
		await render(SortableTest, { onMove, onDragEnd: (details) => ends.push(details) });

		const item = byTestId('item-a');
		const outside = center(byTestId('outside'));
		await startDrag(item, outside);
		expect(byTestId('list-first').hasAttribute('data-drop-target')).toBe(false);
		expect(byTestId('list-second').hasAttribute('data-over')).toBe(false);

		firePointer(item, 'pointerup', outside);
		await tick();

		expect(onMove).not.toHaveBeenCalled();
		expect(ends[0]).toMatchObject({ itemId: 'a', outcome: 'cancel', to: null });
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
		expect(liveRegionText()).toContain('cancelled');
		// The item takes the focus back, without a ring.
		await expect.poll(() => document.activeElement).toBe(item);
		expect(item.hasAttribute('data-focus-visible')).toBe(false);
	});

	it('cancels a release over a list that refuses the item', async () => {
		const ends: SortableDragEndDetails[] = [];
		const onMove = vi.fn();
		await render(SortableTest, {
			secondAccepts: ['vegetable'],
			onMove,
			onDragEnd: (details) => ends.push(details)
		});

		const item = byTestId('item-a');
		const point = below(byTestId('item-x'));
		await startDrag(item, point);
		expect(byTestId('list-second').getAttribute('data-over')).toBe('true');
		expect(byTestId('list-second').hasAttribute('data-drop-target')).toBe(false);
		firePointer(item, 'pointerup', point);
		await tick();

		expect(onMove).not.toHaveBeenCalled();
		expect(ends[0]).toMatchObject({ itemId: 'a', outcome: 'cancel', to: null });
		expect(order()).toEqual({ first: ['a', 'b', 'c', 'd'], second: ['x', 'y'] });
	});

	it('cancels a drag on Escape, and keeps the item at its place', async () => {
		const ends: SortableDragEndDetails[] = [];
		const onMove = vi.fn();
		await render(SortableTest, { onMove, onDragEnd: (details) => ends.push(details) });

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-c')));
		const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
		document.body.dispatchEvent(escape);
		await tick();

		expect(escape.defaultPrevented).toBe(true);
		expect(ends[0]).toMatchObject({ outcome: 'cancel', to: null, reason: 'pointer' });
		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);

		// The release after the cancel does nothing.
		firePointer(item, 'pointerup', below(byTestId('item-c')));
		await tick();
		expect(onMove).not.toHaveBeenCalled();
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});

	it('cancels a drag on pointercancel', async () => {
		const ends: SortableDragEndDetails[] = [];
		await render(SortableTest, { onDragEnd: (details) => ends.push(details) });

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-c')));
		firePointer(item, 'pointercancel', below(byTestId('item-c')));
		await tick();

		expect(ends[0]).toMatchObject({ outcome: 'cancel' });
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});

	it('stops the text selection, the menu and the native drag during a press', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		firePointer(item, 'pointerdown', center(item));
		const selection = new Event('selectstart', { bubbles: true, cancelable: true });
		const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
		const native = new DragEvent('dragstart', { bubbles: true, cancelable: true });
		item.dispatchEvent(selection);
		item.dispatchEvent(menu);
		item.dispatchEvent(native);
		expect(selection.defaultPrevented).toBe(true);
		expect(menu.defaultPrevented).toBe(true);
		expect(native.defaultPrevented).toBe(true);
		firePointer(item, 'pointerup', center(item));

		const after = new Event('selectstart', { bubbles: true, cancelable: true });
		item.dispatchEvent(after);
		expect(after.defaultPrevented).toBe(false);
	});

	it('does not start a drag from a text field in the item', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { withButton: true, onDragStart });

		const input = byTestId('input-a');
		const start = center(input);
		firePointer(input, 'pointerdown', start);
		firePointer(input, 'pointermove', { x: start.x, y: start.y + 40 });
		firePointer(input, 'pointerup', { x: start.x, y: start.y + 40 });
		expect(onDragStart).not.toHaveBeenCalled();

		// A button in the item still drags the item when the pointer moves.
		await dragTo(byTestId('button-a'), below(byTestId('item-b')));
		expect(onDragStart).toHaveBeenCalledTimes(1);
		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
	});

	it('gives the moved item the focus without a focus ring', async () => {
		await render(SortableTest);

		await dragTo(byTestId('item-a'), below(byTestId('item-c')));

		await expect.poll(() => document.activeElement).toBe(byTestId('item-a'));
		expect(byTestId('item-a').getAttribute('data-focused')).toBe('true');
		expect(byTestId('item-a').hasAttribute('data-focus-visible')).toBe(false);
		expect(byTestId('item-a').getAttribute('tabindex')).toBe('0');
	});

	it('follows a horizontal list along the horizontal axis', async () => {
		await render(SortableTest, { orientation: 'horizontal', withSecond: false });

		const target = byTestId('item-c');
		const rect = target.getBoundingClientRect();
		await dragTo(byTestId('item-a'), { x: rect.left + rect.width * 0.75, y: rect.top + 5 });

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('follows the text direction in a horizontal list from right to left', async () => {
		await render(SortableTest, { orientation: 'horizontal', withSecond: false, dir: 'rtl' });

		// From right to left, the left part of an item is after it.
		const target = byTestId('item-c');
		const rect = target.getBoundingClientRect();
		await dragTo(byTestId('item-a'), { x: rect.left + rect.width * 0.25, y: rect.top + 5 });

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('writes nothing into the items with controlledItems, and still reports the move', async () => {
		const moves: SortableMoveDetails[] = [];
		await render(SortableTest, { controlledItems: true, onMove: (details) => moves.push(details) });

		await dragTo(byTestId('item-a'), below(byTestId('item-c')));

		expect(moves).toHaveLength(1);
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});

	it('does nothing while the root is disabled', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { disabled: true, onDragStart });

		await dragTo(byTestId('item-a'), below(byTestId('item-c')));

		expect(onDragStart).not.toHaveBeenCalled();
		expect(byTestId('root').getAttribute('data-disabled')).toBe('true');
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});
});

describe('Sortable aim', () => {
	const target = () =>
		['first', 'second'].filter((id) => byTestId(`list-${id}`).hasAttribute('data-drop-target'));

	it('aims with the item, not the pointer: a card grabbed at its edge goes where it mostly is', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		const { width } = item.getBoundingClientRect();
		const second = byTestId('list-second').getBoundingClientRect();
		const y = byTestId('item-y').getBoundingClientRect();
		// 90% of the item over the second list, with its middle below the middle of Yuzu.
		const corner = { x: second.left - width * 0.1, y: y.top + y.height * 0.25 };
		await startDragAt(item, { x: 8, y: 20 }, corner);
		// The pointer is not over the second list.
		expect(corner.x + 8).toBeLessThan(second.left);

		expect(target()).toEqual(['second']);
		expect(byTestId('item-y').getAttribute('data-drop-position')).toBe('after');
		firePointer(item, 'pointerup', { x: corner.x + 8, y: corner.y + 20 });
		await tick();

		expect(order()).toEqual({ first: ['b', 'c', 'd'], second: ['x', 'y', 'a'] });
	});

	it('aims at the nearest list from the empty space under a short list', async () => {
		const onMove = vi.fn();
		await render(SortableTest, { onMove });

		const item = byTestId('item-a');
		const first = byTestId('list-first').getBoundingClientRect();
		const second = byTestId('list-second').getBoundingClientRect();
		// The item is below the second list and covers no list, but it is inside the area of the
		// lists: the first list goes further down.
		const corner = { x: second.left + 8, y: second.bottom + 4 };
		await startDragAt(item, { x: 20, y: 20 }, corner);
		expect(corner.y + 20).toBeLessThan(first.bottom);

		expect(target()).toEqual(['second']);
		firePointer(item, 'pointerup', { x: corner.x + 20, y: corner.y + 20 });
		await tick();

		expect(order()).toEqual({ first: ['b', 'c', 'd'], second: ['x', 'y', 'a'] });
		expect(onMove).toHaveBeenCalledTimes(1);
	});

	it('aims at the nearest list from the gap between two lists', async () => {
		await render(SortableTest, { orientation: 'horizontal' });

		const item = byTestId('item-a');
		const first = byTestId('list-first').getBoundingClientRect();
		const second = byTestId('list-second').getBoundingClientRect();
		const { height } = item.getBoundingClientRect();
		// The pointer and the item are in the gap, nearer to the second list.
		const corner = { x: second.left + 8, y: second.top - height - 4 };
		expect(corner.y).toBeGreaterThan(first.bottom);
		await startDragAt(item, { x: 20, y: 20 }, corner);

		expect(target()).toEqual(['second']);
		firePointer(item, 'pointerup', { x: corner.x + 20, y: corner.y + 20 });
		await tick();

		expect(order()).toEqual({ first: ['b', 'c', 'd'], second: ['a', 'x', 'y'] });
	});

	it('keeps the list of the target until a different list covers clearly more of the item', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		const { width } = item.getBoundingClientRect();
		const first = byTestId('list-first').getBoundingClientRect();
		const second = byTestId('list-second').getBoundingClientRect();
		const y = byTestId('item-x').getBoundingClientRect().top;
		// At `middle`, the two lists cover the same part of the item.
		const middle = (first.right + second.left) / 2 - width / 2;
		const moveTo = await startDragAt(item, { x: 20, y: 20 }, { x: middle - 30, y });
		expect(target()).toEqual(['first']);

		// A little more over the second list: the target stays.
		await moveTo({ x: middle + 6, y });
		expect(target()).toEqual(['first']);
		await moveTo({ x: middle + 30, y });
		expect(target()).toEqual(['second']);

		// The same on the way back.
		await moveTo({ x: middle - 6, y });
		expect(target()).toEqual(['second']);
		await moveTo({ x: middle - 30, y });
		expect(target()).toEqual(['first']);

		firePointer(item, 'pointerup', { x: middle - 10, y: y + 20 });
		await tick();
	});

	it('shows no target for an item past the area of the lists', async () => {
		const onMove = vi.fn();
		await render(SortableTest, { onMove });

		const item = byTestId('item-a');
		const first = byTestId('list-first').getBoundingClientRect();
		// Under the lists, and away from them.
		const corner = { x: first.left + 8, y: first.bottom + 40 };
		await startDragAt(item, { x: 20, y: 20 }, corner);
		expect(target()).toEqual([]);
		firePointer(item, 'pointerup', { x: corner.x + 20, y: corner.y + 20 });
		await tick();

		expect(onMove).not.toHaveBeenCalled();
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});
});

describe('Sortable touch', () => {
	it('vibrates at a touch pick-up only with haptics', async () => {
		const vibrate = vi.fn(() => true);
		const original = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
		Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
		try {
			const touch = { pointerType: 'touch', pointerId: 11 };
			const first = await render(SortableTest, { withHandle: true });
			await dragTo(byTestId('handle-a'), below(byTestId('item-b')), touch);
			expect(vibrate).not.toHaveBeenCalled();
			first.unmount();

			await render(SortableTest, { withHandle: true, haptics: true });
			// A mouse does not vibrate.
			await dragTo(byTestId('handle-a'), below(byTestId('item-b')));
			expect(vibrate).not.toHaveBeenCalled();
			await dragTo(byTestId('handle-a'), below(byTestId('item-c')), touch);
			expect(vibrate).toHaveBeenCalledTimes(1);
			expect(vibrate).toHaveBeenCalledWith(10);
		} finally {
			if (original) Object.defineProperty(navigator, 'vibrate', original);
			else delete (navigator as { vibrate?: unknown }).vibrate;
		}
	});

	it('does not fail with haptics in a browser without vibration', async () => {
		const original = Object.getOwnPropertyDescriptor(navigator, 'vibrate');
		Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
		try {
			await render(SortableTest, { withHandle: true, haptics: true });
			const touch = { pointerType: 'touch', pointerId: 12 };
			await dragTo(byTestId('handle-a'), below(byTestId('item-b')), touch);
			expect(order().first).toEqual(['b', 'a', 'c', 'd']);
		} finally {
			if (original) Object.defineProperty(navigator, 'vibrate', original);
			else delete (navigator as { vibrate?: unknown }).vibrate;
		}
	});

	it('waits for the touch delay on an item, then drags', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { touchDelay: 60, onDragStart });

		const item = byTestId('item-a');
		const options = { pointerType: 'touch', pointerId: 7 };
		const start = center(item);
		firePointer(item, 'pointerdown', start, options);
		// A move before the delay is a scroll when it is large, and nothing when it is small.
		firePointer(item, 'pointermove', { x: start.x, y: start.y + 3 }, options);
		expect(onDragStart).not.toHaveBeenCalled();

		await wait(90);
		expect(onDragStart).toHaveBeenCalledTimes(1);
		expect(item.getAttribute('data-dragging')).toBe('true');

		const touchMove = createTouchMove();
		item.dispatchEvent(touchMove);
		// The finger drags the item, thus the page does not scroll.
		expect(touchMove.defaultPrevented).toBe(true);

		const point = below(byTestId('item-c'));
		firePointer(item, 'pointermove', point, options);
		firePointer(item, 'pointerup', point, options);
		await tick();

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('gives a swipe before the touch delay to the scroll', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { touchDelay: 60, onDragStart });

		const item = byTestId('item-a');
		const options = { pointerType: 'touch', pointerId: 8 };
		const start = center(item);
		firePointer(item, 'pointerdown', start, options);
		firePointer(item, 'pointermove', { x: start.x, y: start.y + 30 }, options);
		const touchMove = createTouchMove();
		item.dispatchEvent(touchMove);
		expect(touchMove.defaultPrevented).toBe(false);

		await wait(90);
		expect(onDragStart).not.toHaveBeenCalled();
		expect(item.hasAttribute('data-dragging')).toBe(false);
	});

	it('cancels the wait when the browser takes the touch for a scroll', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { touchDelay: 60, onDragStart });

		const item = byTestId('item-a');
		const options = { pointerType: 'touch', pointerId: 9 };
		firePointer(item, 'pointerdown', center(item), options);
		firePointer(item, 'pointercancel', center(item), options);

		await wait(90);
		expect(onDragStart).not.toHaveBeenCalled();
	});

	it('drags at once with a touch delay of 0', async () => {
		await render(SortableTest, { touchDelay: 0 });

		await dragTo(byTestId('item-a'), below(byTestId('item-b')), {
			pointerType: 'touch',
			pointerId: 10
		});

		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
	});
});

describe('Sortable autoscroll', () => {
	it('scrolls the container near its edge during a drag', async () => {
		const first = Array.from({ length: 12 }, (_, index) => ({
			id: `i${index}`,
			label: `Item ${index}`
		}));
		await render(SortableTest, { first, withSecond: false, scrollHeight: 160 });

		const scroller = byTestId('scroller');
		expect(scroller.scrollTop).toBe(0);
		const rect = scroller.getBoundingClientRect();
		await startDrag(byTestId('item-i0'), { x: rect.left + rect.width / 2, y: rect.bottom - 4 });

		await expect.poll(() => scroller.scrollTop, { timeout: 2000 }).toBeGreaterThan(20);

		// The target follows the scroll: the items under the pointer change.
		await expect.poll(() => byTestId('indicator-first').getAttribute('data-index')).not.toBe('1');
		firePointer(byTestId('item-i0'), 'pointerup', {
			x: rect.left + rect.width / 2,
			y: rect.bottom - 4
		});
		await tick();
		expect(order().first[0]).toBe('i1');
	});

	it('does not scroll with autoScroll off', async () => {
		const first = Array.from({ length: 12 }, (_, index) => ({
			id: `i${index}`,
			label: `Item ${index}`
		}));
		await render(SortableTest, { first, withSecond: false, scrollHeight: 160, autoScroll: false });

		const scroller = byTestId('scroller');
		const rect = scroller.getBoundingClientRect();
		await startDrag(byTestId('item-i0'), { x: rect.left + rect.width / 2, y: rect.bottom - 4 });
		await wait(150);

		expect(scroller.scrollTop).toBe(0);
		firePointer(byTestId('item-i0'), 'pointerup', center(byTestId('item-i0')));
	});

	it('scrolls only the containers around the lists, not one without a list', async () => {
		await render(SortableTest, { withSecond: false });
		// A scrollable panel in the middle of the page, away from its edges, with no list in it.
		const panel = document.createElement('div');
		const top = Math.round(innerHeight / 2 - 50);
		const left = Math.round(innerWidth / 2 - 50);
		panel.style.cssText = `position: fixed; left: ${left}px; top: ${top}px; width: 100px; height: 100px; overflow-y: auto; z-index: 10;`;
		panel.innerHTML = '<div style="height: 1000px"></div>';
		document.body.append(panel);
		try {
			const rect = panel.getBoundingClientRect();
			await startDrag(byTestId('item-a'), { x: rect.left + rect.width / 2, y: rect.bottom - 4 });
			await wait(150);
			expect(panel.scrollTop).toBe(0);
			firePointer(byTestId('item-a'), 'pointerup', center(byTestId('item-a')));
		} finally {
			panel.remove();
		}
	});
});

describe('Sortable keyboard', () => {
	it('picks up, moves and drops an item, and keeps the focus on it', async () => {
		const moves: SortableMoveDetails[] = [];
		await render(SortableTest, { onMove: (details) => moves.push(details) });

		await userEvent.tab();
		const item = byTestId('item-a');
		expect(document.activeElement).toBe(item);
		expect(item.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard(' ');
		expect(item.getAttribute('data-dragging')).toBe('true');
		expect(byTestId('list-first').getAttribute('data-drop-target')).toBe('true');
		// At its own place the item shows the target, without a line.
		expect(queryTestId('indicator-first')).toBeNull();

		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('2');
		expect(byTestId('item-d').getAttribute('data-drop-position')).toBe('before');
		expect(document.activeElement).toBe(item);

		await userEvent.keyboard('{Enter}');

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
		expect(moves[0]).toMatchObject({
			itemId: 'a',
			from: { listId: 'first', index: 0 },
			to: { listId: 'first', index: 2 },
			reason: 'keyboard'
		});
		await expect.poll(() => document.activeElement).toBe(byTestId('item-a'));
		expect(byTestId('item-a').getAttribute('data-focus-visible')).toBe('true');
		expect(byTestId('item-a').hasAttribute('data-dragging')).toBe(false);
	});

	it('cancels on Escape, and keeps the item and the focus at their place', async () => {
		const ends: SortableDragEndDetails[] = [];
		const onMove = vi.fn();
		await render(SortableTest, { onMove, onDragEnd: (details) => ends.push(details) });

		byTestId('item-b').focus();
		await userEvent.keyboard('{Enter}{ArrowDown}{ArrowDown}{Escape}');

		expect(onMove).not.toHaveBeenCalled();
		expect(ends[0]).toMatchObject({ outcome: 'cancel', reason: 'keyboard', to: null });
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
		expect(document.activeElement).toBe(byTestId('item-b'));
		expect(byTestId('item-b').hasAttribute('data-dragging')).toBe(false);
	});

	it('keeps Escape from the elements around the lists', async () => {
		const outer = vi.fn();
		await render(SortableTest);
		document.addEventListener('keydown', outer);

		byTestId('item-b').focus();
		await userEvent.keyboard('{Enter}{Escape}');
		document.removeEventListener('keydown', outer);

		expect(outer).not.toHaveBeenCalled();
	});

	it('goes to the ends with Home and End, and stops at the ends', async () => {
		await render(SortableTest);

		byTestId('item-b').focus();
		await userEvent.keyboard(' {End}');
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('3');
		expect(byTestId('item-d').getAttribute('data-drop-position')).toBe('after');
		await userEvent.keyboard('{ArrowDown}');
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('3');
		await userEvent.keyboard('{Home}{ArrowUp}');
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('0');
		await userEvent.keyboard(' ');

		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
	});

	it('moves an item to the next list with the arrow across the lists', async () => {
		await render(SortableTest);

		byTestId('item-c').focus();
		await userEvent.keyboard(' {ArrowRight}');
		// The index stays, but a shorter list holds the item at its end.
		expect(byTestId('list-second').getAttribute('data-drop-target')).toBe('true');
		expect(byTestId('indicator-second').getAttribute('data-index')).toBe('2');
		expect(queryTestId('indicator-first')).toBeNull();
		await userEvent.keyboard('{ArrowUp} ');

		expect(order()).toEqual({ first: ['a', 'b', 'd'], second: ['x', 'c', 'y'] });
		await expect.poll(() => document.activeElement).toBe(byTestId('item-c'));
		expect(byTestId('item-c').getAttribute('data-focus-visible')).toBe('true');
	});

	it('comes back to the first list with the opposite arrow', async () => {
		await render(SortableTest);

		byTestId('item-a').focus();
		await userEvent.keyboard(' {ArrowRight}{ArrowLeft}');
		expect(byTestId('list-first').getAttribute('data-drop-target')).toBe('true');
		await userEvent.keyboard('{ArrowLeft}');
		expect(byTestId('list-first').getAttribute('data-drop-target')).toBe('true');
		await userEvent.keyboard('{Escape}');
	});

	it('keeps the focus on the item with Tab during a drag', async () => {
		await render(SortableTest);

		byTestId('item-a').focus();
		await userEvent.keyboard(' ');
		await userEvent.tab();
		expect(document.activeElement).toBe(byTestId('item-a'));
		expect(byTestId('item-a').getAttribute('data-dragging')).toBe('true');
		await userEvent.keyboard('{Escape}');
	});

	it('cancels the drag when the item loses the focus', async () => {
		const ends: SortableDragEndDetails[] = [];
		await render(SortableTest, { onDragEnd: (details) => ends.push(details) });

		byTestId('item-a').focus();
		await userEvent.keyboard(' {ArrowDown}');
		byTestId('outside').focus();
		await tick();

		expect(ends[0]).toMatchObject({ outcome: 'cancel' });
		expect(byTestId('item-a').hasAttribute('data-dragging')).toBe(false);
	});

	it('moves the focus between the items with the arrows, without a drag', async () => {
		await render(SortableTest);

		await userEvent.tab();
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(byTestId('item-b'));
		expect(byTestId('item-b').getAttribute('tabindex')).toBe('0');
		expect(byTestId('item-a').getAttribute('tabindex')).toBe('-1');
		await userEvent.keyboard('{End}');
		expect(document.activeElement).toBe(byTestId('item-d'));
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(byTestId('item-d'));
		await userEvent.keyboard('{Home}');
		expect(document.activeElement).toBe(byTestId('item-a'));
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(byTestId('item-a'));

		// Tab goes from one list to the next: each list is one tab stop.
		await userEvent.tab();
		expect(document.activeElement).toBe(byTestId('item-x'));
	});

	it('follows the orientation and the text direction in a horizontal list', async () => {
		await render(SortableTest, { orientation: 'horizontal', dir: 'rtl' });

		byTestId('item-a').focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(byTestId('item-b'));
		await userEvent.keyboard(' {ArrowLeft}');
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('2');
		// Across horizontal lists, the vertical arrows go to the next list.
		await userEvent.keyboard('{ArrowDown}');
		expect(byTestId('list-second').getAttribute('data-drop-target')).toBe('true');
		await userEvent.keyboard('{Enter}');

		expect(order().second).toEqual(['x', 'y', 'b']);
	});

	it('picks up and drops with a click that has no pointer', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		item.focus();
		item.click();
		await tick();
		expect(item.getAttribute('data-dragging')).toBe('true');
		await userEvent.keyboard('{ArrowDown}');
		item.click();
		await tick();

		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
	});
});

describe('Sortable announcements', () => {
	it('says the pick-up, each move, the drop and the cancel in the live region', async () => {
		await render(SortableTest);

		byTestId('item-a').focus();
		await userEvent.keyboard(' ');
		await expect.poll(liveRegionText).toBe('Apple picked up. Position 1 of 4 in Fruits.');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(liveRegionText).toBe('Position 2 of 4 in Fruits.');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(liveRegionText).toBe('Position 2 of 3 in Basket.');
		await userEvent.keyboard('{Escape}');
		await expect.poll(liveRegionText).toBe('Move of Apple cancelled. Position 1 of 4 in Fruits.');

		await userEvent.keyboard(' {End} ');
		await expect.poll(liveRegionText).toBe('Apple dropped. Position 4 of 4 in Fruits.');
	});

	it('makes the text with getAnnouncement, and says nothing for null', async () => {
		const seen: SortableAnnouncementDetails[] = [];
		await render(SortableTest, {
			getAnnouncement: (details) => {
				seen.push(details);
				if (details.type === 'over') return null;
				return details.type === 'start' ? `Took ${details.itemLabel}` : undefined;
			}
		});

		byTestId('item-b').focus();
		await userEvent.keyboard(' ');
		await expect.poll(liveRegionText).toBe('Took Banana');
		await userEvent.keyboard('{ArrowDown}');
		await tick();
		expect(liveRegionText()).toBe('Took Banana');
		await userEvent.keyboard(' ');
		await expect.poll(liveRegionText).toBe('Banana dropped. Position 3 of 4 in Fruits.');

		expect(seen.map((details) => details.type)).toEqual(['start', 'over', 'drop']);
		expect(seen[1]).toMatchObject({
			itemId: 'b',
			listId: 'first',
			listLabel: 'Fruits',
			position: 3,
			size: 4,
			reason: 'keyboard'
		});
	});

	it('says the pick-up and the drop of a pointer drag', async () => {
		await render(SortableTest);

		await dragTo(byTestId('item-a'), below(byTestId('item-x')));

		await expect.poll(liveRegionText).toBe('Apple dropped. Position 2 of 3 in Basket.');
	});
});

describe('Sortable context', () => {
	async function renderWithContext(props: Record<string, unknown> = {}) {
		let ctx: SortableRootContext | undefined;
		await render(SortableTest, { ...props, onContext: (context) => (ctx = context) });
		if (!ctx) throw new Error('No context');
		return ctx;
	}

	it('moves an item with moveItem, and obeys the constraints', async () => {
		const moves: SortableMoveDetails[] = [];
		const ends: SortableDragEndDetails[] = [];
		const ctx = await renderWithContext({
			secondMaxItems: 3,
			onMove: (details: SortableMoveDetails) => moves.push(details),
			onDragEnd: (details: SortableDragEndDetails) => ends.push(details)
		});

		expect(ctx.moveCount).toBe(0);
		expect(ctx.moveItem('a', { listId: 'second', index: 0 }, 'keyboard')).toBe(true);
		await tick();
		expect(order()).toEqual({ first: ['b', 'c', 'd'], second: ['a', 'x', 'y'] });
		expect(moves[0]).toMatchObject({ itemId: 'a', to: { listId: 'second', index: 0 } });
		// A move without a drag is a drop.
		expect(ends).toEqual([
			expect.objectContaining({ itemId: 'a', outcome: 'drop', reason: 'keyboard' })
		]);
		await expect.poll(() => ctx.moveCount).toBe(1);

		// The second list is full now.
		expect(ctx.canDrop('b', 'second')).toBe(false);
		expect(ctx.moveItem('b', { listId: 'second', index: 0 }, 'keyboard')).toBe(false);
		// The same position is no move.
		expect(ctx.moveItem('b', { listId: 'first', index: 0 }, 'keyboard')).toBe(false);
		// An index past the end goes to the end.
		expect(ctx.moveItem('b', { listId: 'first', index: 99 }, 'keyboard')).toBe(true);
		await tick();
		expect(order().first).toEqual(['c', 'd', 'b']);
		expect(ctx.getLists().map((list) => list.id)).toEqual(['first', 'second']);
	});

	it('starts and ends a keyboard drag with pickUp, drop and cancel', async () => {
		const ctx = await renderWithContext();

		expect(ctx.pickUp('c')).toBe(true);
		await tick();
		expect(byTestId('item-c').getAttribute('data-dragging')).toBe('true');
		expect(ctx.pickUp('d')).toBe(false);
		ctx.cancel();
		await tick();
		expect(byTestId('item-c').hasAttribute('data-dragging')).toBe(false);
		ctx.pickUp('c');
		ctx.drop();
		await tick();
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});
});
