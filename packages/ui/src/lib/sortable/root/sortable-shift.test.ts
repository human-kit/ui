import { tick } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	above,
	below,
	byTestId,
	center,
	firePointer,
	order,
	startDrag
} from '../../test-utils/sortable.js';
import SortableNestedTest from './sortable-nested-test.svelte';
import SortableTest from './sortable-test.svelte';

// The items of the harness are 40px high or 80px wide, with a gap of 8px.
const STEP = 48;
const WIDE_STEP = 88;

function shift(id: string): string {
	return byTestId(`item-${id}`).style.getPropertyValue('--sortable-shift');
}

function shifted(id: string): boolean {
	return byTestId(`item-${id}`).hasAttribute('data-shifted');
}

function listShift(id: string): string {
	return byTestId(`list-${id}`).style.getPropertyValue('--sortable-list-shift');
}

function dragOffset(id: string): { x: string; y: string } {
	const style = byTestId(`item-${id}`).style;
	return {
		x: style.getPropertyValue('--sortable-drag-x'),
		y: style.getPropertyValue('--sortable-drag-y')
	};
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Sortable shift', () => {
	it('closes the place of the item and opens the target in its own list', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-c')));

		// The items between the place and the target move up by one step.
		expect(shift('b')).toBe(`${-STEP}px`);
		expect(shift('c')).toBe(`${-STEP}px`);
		expect(shift('d')).toBe('0px');
		expect(shifted('b')).toBe(true);
		expect(shifted('d')).toBe(false);
		// The item of the drag follows the pointer, not the shift.
		expect(shift('a')).toBe('0px');
		expect(listShift('first')).toBe('0px');

		firePointer(item, 'pointerup', below(byTestId('item-c')));
		await tick();
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('moves the items down when the item goes up', async () => {
		await render(SortableTest);

		const item = byTestId('item-d');
		await startDrag(item, above(byTestId('item-b')));

		expect(shift('a')).toBe('0px');
		expect(shift('b')).toBe(`${STEP}px`);
		expect(shift('c')).toBe(`${STEP}px`);
		firePointer(item, 'pointerup', above(byTestId('item-b')));
	});

	it('shifts nothing at the own place', async () => {
		const onMove = vi.fn();
		await render(SortableTest, { onMove });

		const item = byTestId('item-b');
		// Just after the middle of the item before: the slot right before the item.
		await startDrag(item, below(byTestId('item-a')));
		for (const id of ['a', 'c', 'd', 'x', 'y']) expect(shifted(id)).toBe(false);
		// Just before the middle of the item after: the slot right after the item.
		firePointer(item, 'pointermove', above(byTestId('item-c')));
		await tick();
		for (const id of ['a', 'c', 'd']) expect(shift(id)).toBe('0px');

		firePointer(item, 'pointerup', above(byTestId('item-c')));
		await tick();
		expect(onMove).not.toHaveBeenCalled();
	});

	it('closes the place in the source list and opens the target in another list', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		await startDrag(item, above(byTestId('item-y')));

		for (const id of ['b', 'c', 'd']) expect(shift(id)).toBe(`${-STEP}px`);
		expect(shift('x')).toBe('0px');
		expect(shift('y')).toBe(`${STEP}px`);
		expect(listShift('first')).toBe(`${-STEP}px`);
		expect(listShift('second')).toBe(`${STEP}px`);
		firePointer(item, 'pointerup', above(byTestId('item-y')));
		await tick();
		expect(order()).toEqual({ first: ['b', 'c', 'd'], second: ['x', 'a', 'y'] });
	});

	it('shifts nothing outside the lists, and over a list that refuses the item', async () => {
		await render(SortableTest, { secondAccepts: ['vegetable'] });

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-c')));
		expect(shifted('b')).toBe(true);

		firePointer(item, 'pointermove', center(byTestId('outside')));
		await tick();
		for (const id of ['b', 'c', 'd', 'x', 'y']) expect(shifted(id)).toBe(false);

		firePointer(item, 'pointermove', above(byTestId('item-y')));
		await tick();
		for (const id of ['b', 'c', 'd', 'x', 'y']) expect(shifted(id)).toBe(false);
		expect(listShift('second')).toBe('0px');
		firePointer(item, 'pointerup', above(byTestId('item-y')));
	});

	it('uses the width of the item in a horizontal list, and the text direction', async () => {
		const { unmount } = await render(SortableTest, {
			orientation: 'horizontal',
			withSecond: false
		});

		let item = byTestId('item-a');
		await startDrag(item, center(byTestId('item-c'), 20));
		expect(shift('b')).toBe(`${-WIDE_STEP}px`);
		expect(shift('c')).toBe(`${-WIDE_STEP}px`);
		expect(shift('d')).toBe('0px');
		firePointer(item, 'pointerup', center(byTestId('item-c'), 20));
		unmount();

		await render(SortableTest, { orientation: 'horizontal', withSecond: false, dir: 'rtl' });
		item = byTestId('item-a');
		await startDrag(item, center(byTestId('item-c'), -20));
		// From right to left, the next place is on the left: the items move to the right.
		expect(shift('b')).toBe(`${WIDE_STEP}px`);
		expect(shift('c')).toBe(`${WIDE_STEP}px`);
		firePointer(item, 'pointerup', center(byTestId('item-c'), -20));
	});

	it('finds the target in the rects of the pick-up, not in the shifted items', async () => {
		await render(SortableTest, { shifted: true });

		const item = byTestId('item-a');
		const point = below(byTestId('item-b'));
		await startDrag(item, point);
		// Item b moves up and away from the pointer. The target stays after it.
		expect(shift('b')).toBe(`${-STEP}px`);
		for (let step = 1; step <= 3; step += 1) {
			firePointer(item, 'pointermove', { x: point.x, y: point.y + step });
			await tick();
			expect(shift('b')).toBe(`${-STEP}px`);
			expect(shift('c')).toBe('0px');
		}
		firePointer(item, 'pointerup', point);
		await tick();
		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
	});

	it('clears the shifts at the drop and at a cancel', async () => {
		await render(SortableTest);

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-c')));
		expect(shifted('b')).toBe(true);
		await userEvent.keyboard('{Escape}');
		await tick();
		for (const id of ['b', 'c', 'd']) expect(shifted(id)).toBe(false);
		expect(shift('b')).toBe('0px');
		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
	});
});

describe('Sortable shift with the keyboard', () => {
	it('shifts the items as a pointer does, and moves the item to the target', async () => {
		await render(SortableTest);

		const a = byTestId('item-a').getBoundingClientRect();
		byTestId('item-b').focus();
		await userEvent.keyboard('{Enter}');
		// At the own place nothing moves.
		expect(dragOffset('b')).toEqual({ x: '0px', y: '0px' });
		for (const id of ['a', 'c', 'd']) expect(shifted(id)).toBe(false);

		await userEvent.keyboard('{ArrowDown}');
		expect(shift('c')).toBe(`${-STEP}px`);
		expect(shift('d')).toBe('0px');
		expect(dragOffset('b')).toEqual({ x: '0px', y: `${STEP}px` });

		await userEvent.keyboard('{Home}');
		expect(shift('a')).toBe(`${STEP}px`);
		expect(shift('c')).toBe('0px');
		expect(dragOffset('b').y).toBe(`${-STEP}px`);

		// To the end of the other list: under its last item.
		await userEvent.keyboard('{ArrowRight}{End}');
		const b = byTestId('item-b').getBoundingClientRect();
		const y = byTestId('item-y').getBoundingClientRect();
		expect(shift('c')).toBe(`${-STEP}px`);
		expect(shift('d')).toBe(`${-STEP}px`);
		expect(shifted('a')).toBe(false);
		expect(shifted('x')).toBe(false);
		expect(listShift('second')).toBe(`${STEP}px`);
		// The harness does not translate the item, thus its rect is still the rect of the pick-up.
		expect(parseFloat(dragOffset('b').x)).toBeCloseTo(y.left - b.left, 0);
		expect(parseFloat(dragOffset('b').y)).toBeCloseTo(y.bottom + 8 - b.top, 0);
		expect(b.top).toBeCloseTo(a.bottom + 8, 0);

		await userEvent.keyboard('{Escape}');
		for (const id of ['a', 'c', 'd', 'x', 'y']) expect(shifted(id)).toBe(false);
		expect(dragOffset('b')).toEqual({ x: '', y: '' });
		expect(listShift('second')).toBe('0px');
	});

	it('keeps the offset of the item until the end of onDragEnd', async () => {
		const seen: string[] = [];
		await render(SortableTest, {
			onDragEnd: () => seen.push(byTestId('item-a').style.getPropertyValue('--sortable-drag-y'))
		});

		byTestId('item-a').focus();
		await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');
		expect(seen).toEqual([`${STEP}px`]);
		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
		expect(dragOffset('a')).toEqual({ x: '', y: '' });
		expect(shifted('b')).toBe(false);
	});
});

describe('Sortable shift in a nested Sortable', () => {
	/** The value the element uses: its own, or the value it inherits. */
	function used(id: string, name: string): string {
		return getComputedStyle(byTestId(id)).getPropertyValue(name).trim();
	}

	/** Drags item a before item x: item x and the second list make room for it. */
	async function dragBeforeX() {
		await render(SortableNestedTest);
		const item = byTestId('item-a');
		const point = above(byTestId('item-x'));
		await startDrag(item, point);
		return async () => {
			firePointer(item, 'pointerup', point);
			await tick();
		};
	}

	it('gives the items of a nested Sortable no shift of their parent item', async () => {
		const drop = await dragBeforeX();
		expect(parseFloat(shift('x'))).toBeGreaterThan(0);
		// A custom property inherits: the nested items write their own value.
		for (const id of ['item-p', 'item-q']) {
			expect(used(id, '--sortable-shift')).toBe('0px');
			expect(byTestId(id).style.getPropertyValue('--sortable-shift')).toBe('0px');
		}
		await drop();
	});

	it('gives the list of a nested Sortable no shift of its parent list', async () => {
		const drop = await dragBeforeX();
		expect(parseFloat(listShift('second'))).toBeGreaterThan(0);
		// A custom property inherits: the nested list writes its own value.
		expect(used('list-inner', '--sortable-list-shift')).toBe('0px');
		expect(byTestId('list-inner').style.getPropertyValue('--sortable-list-shift')).toBe('0px');
		await drop();
	});
});
