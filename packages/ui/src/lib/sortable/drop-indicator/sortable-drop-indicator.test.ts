import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	below,
	byTestId,
	center,
	firePointer,
	queryTestId,
	startDrag
} from '../../test-utils/sortable.js';
import SortableTest from '../root/sortable-test.svelte';

describe('Sortable.DropIndicator', () => {
	it('is in the document only while its list is the target', async () => {
		render(SortableTest);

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
		render(SortableTest);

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
		render(SortableTest, { second: [] });

		const list = byTestId('list-second');
		await startDrag(byTestId('item-a'), center(list));
		const line = byTestId('indicator-second').getBoundingClientRect();
		const rect = list.getBoundingClientRect();
		// The list has a padding of 8px.
		expect(Math.abs(line.top - (rect.top + 8))).toBeLessThan(1.5);
		firePointer(byTestId('item-a'), 'pointerup', center(list));
	});

	it('draws a vertical line in a horizontal list', async () => {
		render(SortableTest, { orientation: 'horizontal', withSecond: false });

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
