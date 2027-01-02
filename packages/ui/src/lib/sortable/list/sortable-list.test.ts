import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	below,
	byTestId,
	center,
	dragTo,
	firePointer,
	liveRegionText,
	order,
	queryTestId,
	startDrag
} from '../../test-utils/sortable.js';
import { axeViolations } from '../../test-utils/axe.js';
import SortableTest from '../root/sortable-test.svelte';
import SpreadTest from './sortable-list-spread-test.svelte';

describe('Sortable.List', () => {
	it('keeps a drag when the list gets its props again', async () => {
		const list = { id: 'first', label: 'Fruits' };
		const screen = await render(SpreadTest, { props: { list } });
		await userEvent.tab();
		await userEvent.keyboard(' {ArrowDown}');
		await screen.rerender({ list: { ...list, label: 'Fruits, 3 items' } });
		await userEvent.keyboard('{Enter}');
		await expect.element(screen.getByTestId('order')).toMatchTextContent('b,a,c');
	});

	it('keeps a pointer drag when the list gets its props again', async () => {
		const list = { id: 'first', label: 'Fruits' };
		const screen = await render(SpreadTest, { props: { list } });
		const item = byTestId('item-a');
		const target = below(byTestId('item-b'));
		await startDrag(item, target);
		await screen.rerender({ list: { ...list, label: 'Fruits, 3 items' } });
		firePointer(item, 'pointerup', target);
		await expect.element(screen.getByTestId('order')).toMatchTextContent('b,a,c');
	});

	it('is a list named by its label or by aria-labelledby', async () => {
		const screen = await render(SortableTest);

		expect(screen.getByRole('list', { name: 'Fruits' }).element()).toBe(byTestId('list-first'));
		expect(screen.getByRole('list', { name: 'Basket' }).element()).toBe(byTestId('list-second'));
		expect(byTestId('list-second').getAttribute('aria-labelledby')).toBe('second-heading');
		expect(byTestId('list-first').getAttribute('data-orientation')).toBe('vertical');
		expect(screen.getByRole('listitem').all()).toHaveLength(6);
	});

	it('refuses an item whose type is not in accepts', async () => {
		const onMove = vi.fn();
		await render(SortableTest, { secondAccepts: ['vegetable'], onMove });

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-y')));
		// The list is under the pointer, and it refuses the item.
		expect(byTestId('list-second').getAttribute('data-over')).toBe('true');
		expect(byTestId('list-second').hasAttribute('data-drop-target')).toBe(false);
		expect(queryTestId('indicator-second')).toBeNull();
		firePointer(item, 'pointerup', below(byTestId('item-y')));
		await tick();

		expect(onMove).not.toHaveBeenCalled();
		expect(order().second).toEqual(['x', 'y']);
	});

	it('takes an item whose type is in accepts', async () => {
		await render(SortableTest, {
			first: [
				{ id: 'a', label: 'Apple', type: 'fruit' },
				{ id: 'p', label: 'Pea', type: 'vegetable' }
			],
			secondAccepts: ['vegetable']
		});

		await dragTo(byTestId('item-a'), below(byTestId('item-y')));
		expect(order().second).toEqual(['x', 'y']);
		await dragTo(byTestId('item-p'), below(byTestId('item-y')));
		expect(order().second).toEqual(['x', 'y', 'p']);
	});

	it('asks a function in accepts, with the item and its list', async () => {
		const accepts = vi.fn((item: { id: string | number }) => item.id !== 'a');
		await render(SortableTest, { secondAccepts: accepts });

		await dragTo(byTestId('item-a'), below(byTestId('item-y')));
		expect(order().second).toEqual(['x', 'y']);
		expect(accepts).toHaveBeenCalledWith({ id: 'a', type: undefined, listId: 'first' });

		await dragTo(byTestId('item-b'), below(byTestId('item-y')));
		expect(order().second).toEqual(['x', 'y', 'b']);
	});

	it('always takes its own items back, whatever accepts says', async () => {
		await render(SortableTest, { secondAccepts: () => false });

		await dragTo(byTestId('item-x'), below(byTestId('item-y')));

		expect(order().second).toEqual(['y', 'x']);
	});

	it('refuses an item from another list when it is full', async () => {
		await render(SortableTest, { secondMaxItems: 2 });

		expect(byTestId('list-second').getAttribute('data-full')).toBe('true');
		await dragTo(byTestId('item-a'), below(byTestId('item-y')));
		expect(order().second).toEqual(['x', 'y']);

		// A full list still reorders its own items.
		await dragTo(byTestId('item-x'), below(byTestId('item-y')));
		expect(order().second).toEqual(['y', 'x']);
	});

	it('skips a list that refuses the item with the keyboard', async () => {
		await render(SortableTest, { secondMaxItems: 2 });

		byTestId('item-a').focus();
		await userEvent.keyboard(' {ArrowRight}');
		expect(byTestId('list-first').getAttribute('data-drop-target')).toBe('true');
		expect(byTestId('list-second').hasAttribute('data-drop-target')).toBe(false);
		await userEvent.keyboard('{Escape}');
	});

	it('neither gives nor takes an item while disabled', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { secondDisabled: true, onDragStart });

		expect(byTestId('list-second').getAttribute('data-disabled')).toBe('true');
		await dragTo(byTestId('item-a'), below(byTestId('item-y')));
		expect(order().second).toEqual(['x', 'y']);

		onDragStart.mockClear();
		await dragTo(byTestId('item-x'), below(byTestId('item-y')));
		expect(onDragStart).not.toHaveBeenCalled();
		expect(byTestId('item-x').getAttribute('data-disabled')).toBe('true');
		// The items of a disabled list are not sortable for a screen reader.
		expect(byTestId('item-x').hasAttribute('aria-roledescription')).toBe(false);
	});

	it('writes into the bound items of both lists on a move between them', async () => {
		await render(SortableTest);

		await dragTo(byTestId('item-x'), center(byTestId('item-a'), 0, -12));

		expect(order()).toEqual({ first: ['x', 'a', 'b', 'c', 'd'], second: ['y'] });
	});
});

describe('Sortable.List that goes away with the drop', () => {
	const only = { second: [{ id: 'x', label: 'Xigua' }], hideEmptySecond: true };

	it('ends the drag one time when the list of the pick-up goes', async () => {
		const onDragEnd = vi.fn();
		await render(SortableTest, { ...only, onDragEnd });

		await dragTo(byTestId('item-x'), center(byTestId('item-a'), 0, -12));

		expect(queryTestId('list-second')).toBeNull();
		expect(order().first).toEqual(['x', 'a', 'b', 'c', 'd']);
		expect(onDragEnd.mock.calls.map(([details]) => details.outcome)).toEqual(['drop']);
		await expect.poll(liveRegionText).toBe('Xigua dropped. Position 1 of 5 in Fruits.');
	});

	it('still cancels a drag when that list goes during the drag', async () => {
		const onDragEnd = vi.fn();
		const view = await render(SortableTest, { ...only, onDragEnd });

		const item = byTestId('item-x');
		await startDrag(item, center(byTestId('item-a'), 0, -12));
		await view.rerender({ withSecond: false });

		await expect.poll(() => onDragEnd.mock.calls.length).toBe(1);
		expect(onDragEnd.mock.calls[0]![0].outcome).toBe('cancel');
		expect(byTestId('root').hasAttribute('data-dragging')).toBe(false);
	});
});

describe('Sortable accessibility checks', () => {
	it('has no axe violation with handles, with an empty list, and during a drag', async () => {
		await render(SortableTest, { withHandle: true, second: [], withOverlay: true });
		expect(await axeViolations()).toBe('');

		byTestId('handle-a').focus();
		await userEvent.keyboard(' {ArrowRight}');
		expect(byTestId('list-second').getAttribute('data-drop-target')).toBe('true');
		expect(await axeViolations()).toBe('');
		await userEvent.keyboard('{Escape}');

		await startDrag(byTestId('handle-b'), below(byTestId('item-c')));
		expect(await axeViolations()).toBe('');
		firePointer(byTestId('handle-b'), 'pointerup', below(byTestId('item-c')));
	});
});
