import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	above,
	below,
	byTestId,
	center,
	firePointer,
	queryTestId,
	startDrag
} from '../../test-utils/sortable.js';
import type { SortableDragEndDetails } from '../root/context.js';
import SortableTest from '../root/sortable-test.svelte';

function hasDropMark() {
	return document.querySelector('[data-drop-position]') !== null;
}

describe('Sortable.DropIndicator', () => {
	it('shows no line over the place of the item, and a drop there moves nothing', async () => {
		const onMove = vi.fn();
		const ends: SortableDragEndDetails[] = [];
		await render(SortableTest, { onMove, onDragEnd: (details) => ends.push(details) });

		const item = byTestId('item-b');
		// The item itself, and the slots just before it and just after it, are its place.
		await startDrag(item, center(item, 0, 6));
		expect(queryTestId('indicator-first')).toBeNull();
		expect(hasDropMark()).toBe(false);
		expect(byTestId('list-first').getAttribute('data-drop-target')).toBe('true');
		for (const point of [below(byTestId('item-a')), above(byTestId('item-c'))]) {
			firePointer(item, 'pointermove', point);
			await tick();
			expect(queryTestId('indicator-first')).toBeNull();
			expect(hasDropMark()).toBe(false);
		}

		// One more slot is a move, with a line.
		firePointer(item, 'pointermove', below(byTestId('item-c')));
		await tick();
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('2');
		expect(byTestId('item-d').getAttribute('data-drop-position')).toBe('before');

		firePointer(item, 'pointermove', above(byTestId('item-c')));
		await tick();
		expect(queryTestId('indicator-first')).toBeNull();
		firePointer(item, 'pointerup', above(byTestId('item-c')));
		await tick();

		expect(onMove).not.toHaveBeenCalled();
		expect(ends[0]).toMatchObject({ itemId: 'b', outcome: 'drop', to: null });
	});

	it('shows no line at the place of the item during a keyboard drag', async () => {
		const onMove = vi.fn();
		await render(SortableTest, { onMove });

		byTestId('item-b').focus();
		await userEvent.keyboard(' ');
		expect(byTestId('item-b').getAttribute('data-dragging')).toBe('true');
		expect(queryTestId('indicator-first')).toBeNull();
		expect(hasDropMark()).toBe(false);

		await userEvent.keyboard('{ArrowDown}');
		expect(byTestId('indicator-first').getAttribute('data-index')).toBe('2');
		await userEvent.keyboard('{ArrowUp}');
		expect(queryTestId('indicator-first')).toBeNull();
		expect(hasDropMark()).toBe(false);

		await userEvent.keyboard('{Enter}');
		expect(onMove).not.toHaveBeenCalled();
	});

	it('is in the document only while its list is the target', async () => {
		await render(SortableTest);

		expect(queryTestId('indicator-first')).toBeNull();
		await startDrag(byTestId('item-a'), below(byTestId('item-c')));
		const indicator = byTestId('indicator-first');
		expect(indicator.getAttribute('aria-hidden')).toBe('true');
		expect(indicator.getAttribute('data-orientation')).toBe('vertical');
		firePointer(byTestId('item-a'), 'pointerup', below(byTestId('item-c')));
		await tick();
		expect(queryTestId('indicator-first')).toBeNull();
	});

	it('draws a line in the gap between the two items around the target', async () => {
		await render(SortableTest);

		await startDrag(byTestId('item-a'), below(byTestId('item-c')));
		const indicator = byTestId('indicator-first');
		const line = indicator.getBoundingClientRect();
		const c = byTestId('item-c').getBoundingClientRect();
		const d = byTestId('item-d').getBoundingClientRect();

		expect(indicator.getAttribute('data-index')).toBe('2');
		// The top of the line is the middle of the gap between "Cherry" and "Date".
		expect(Math.abs(line.top - (c.bottom + d.top) / 2)).toBeLessThan(1.5);
		expect(Math.abs(line.left - c.left)).toBeLessThan(1.5);
		expect(Math.abs(line.width - c.width)).toBeLessThan(1.5);
		expect(indicator.style.getPropertyValue('--sortable-indicator-size')).toBe(`${c.width}px`);
		firePointer(byTestId('item-a'), 'pointerup', below(byTestId('item-c')));
	});

	it('draws a line at the start of an empty list', async () => {
		await render(SortableTest, { second: [] });

		const list = byTestId('list-second');
		await startDrag(byTestId('item-a'), center(list));
		const line = byTestId('indicator-second').getBoundingClientRect();
		const rect = list.getBoundingClientRect();
		// The list has a padding of 8px.
		expect(Math.abs(line.top - (rect.top + 8))).toBeLessThan(1.5);
		firePointer(byTestId('item-a'), 'pointerup', center(list));
	});

	it('draws a vertical line in a horizontal list', async () => {
		await render(SortableTest, { orientation: 'horizontal', withSecond: false });

		byTestId('item-a').focus();
		await userEvent.keyboard(' {ArrowRight}{ArrowRight}');
		const indicator = byTestId('indicator-first');
		expect(indicator.getAttribute('data-orientation')).toBe('horizontal');
		const line = indicator.getBoundingClientRect();
		const c = byTestId('item-c').getBoundingClientRect();
		const d = byTestId('item-d').getBoundingClientRect();
		expect(Math.abs(line.left - (c.right + d.left) / 2)).toBeLessThan(1.5);
		expect(Math.abs(line.height - c.height)).toBeLessThan(1.5);
		await userEvent.keyboard('{Escape}');
	});
});
