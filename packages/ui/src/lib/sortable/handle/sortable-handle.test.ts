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
	order,
	wait
} from '../../test-utils/sortable.js';
import SortableTest from '../root/sortable-test.svelte';

describe('Sortable.Handle', () => {
	it('is the button that takes the focus, and the item is not a tab stop', async () => {
		const screen = await render(SortableTest, { withHandle: true });

		const handle = byTestId('handle-a');
		expect(handle.getAttribute('role')).toBe('button');
		expect(handle.getAttribute('tabindex')).toBe('0');
		expect(byTestId('handle-b').getAttribute('tabindex')).toBe('-1');
		expect(byTestId('item-a').hasAttribute('tabindex')).toBe(false);
		expect(byTestId('item-a').hasAttribute('aria-roledescription')).toBe(false);
		expect(screen.getByRole('button', { name: 'Move Apple' }).element()).toBe(handle);
		expect(document.getElementById(handle.getAttribute('aria-describedby') ?? '')).not.toBeNull();
	});

	it('blocks the scroll of a finger, and starts a touch drag at once', async () => {
		await render(SortableTest, { withHandle: true });

		const handle = byTestId('handle-a');
		expect(handle.style.touchAction).toBe('none');
		expect(byTestId('item-a').style.touchAction).toBe('');

		await dragTo(handle, below(byTestId('item-c')), { pointerType: 'touch', pointerId: 4 });
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('starts a drag only from the handle', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, { withHandle: true, onDragStart });

		const body = byTestId('item-a').querySelector('span') as HTMLElement;
		await dragTo(body, below(byTestId('item-c')));
		expect(onDragStart).not.toHaveBeenCalled();

		await dragTo(byTestId('handle-a'), below(byTestId('item-c')));
		expect(onDragStart).toHaveBeenCalledTimes(1);
		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
	});

	it('keeps the focus ring off after a slow touch drop on the handle', async () => {
		await render(SortableTest, { withHandle: true });
		const handle = byTestId('handle-a');
		const start = center(handle);
		const target = below(byTestId('item-c'));
		const touch = { pointerType: 'touch' };

		// A real finger takes more than 50 ms from the press to the drop. The focus after the
		// drop then comes long after the last input event, and it must still count as pointer.
		firePointer(handle, 'pointerdown', start, touch);
		firePointer(handle, 'pointermove', { x: start.x, y: start.y + 8 }, touch);
		firePointer(handle, 'pointermove', target, touch);
		await wait(120);
		firePointer(handle, 'pointerup', target, touch);
		await tick();

		expect(order().first).toEqual(['b', 'c', 'a', 'd']);
		await expect.poll(() => document.activeElement).toBe(byTestId('handle-a'));
		expect(byTestId('handle-a').getAttribute('data-focused')).toBe('true');
		expect(byTestId('handle-a').hasAttribute('data-focus-visible')).toBe(false);
		expect(byTestId('item-a').hasAttribute('data-focus-visible')).toBe(false);
	});

	it('runs the keyboard drag, and keeps the focus on the handle after the drop', async () => {
		await render(SortableTest, { withHandle: true });

		await userEvent.tab();
		expect(document.activeElement).toBe(byTestId('handle-a'));
		expect(byTestId('item-a').getAttribute('data-focus-visible')).toBe('true');
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement).toBe(byTestId('handle-b'));
		await userEvent.keyboard('{Enter}{ArrowRight}{Enter}');

		expect(order()).toEqual({ first: ['a', 'c', 'd'], second: ['x', 'b', 'y'] });
		await expect.poll(() => document.activeElement).toBe(byTestId('handle-b'));
		expect(byTestId('handle-b').getAttribute('data-focus-visible')).toBe('true');
		expect(byTestId('handle-b').getAttribute('tabindex')).toBe('0');
	});

	it('shows the drag and the disabled state', async () => {
		await render(SortableTest, {
			withHandle: true,
			first: [
				{ id: 'a', label: 'Apple' },
				{ id: 'b', label: 'Banana', disabled: true }
			]
		});

		expect(byTestId('handle-b').getAttribute('aria-disabled')).toBe('true');
		expect(byTestId('handle-b').style.touchAction).toBe('');
		const handle = byTestId('handle-a');
		const start = center(handle);
		firePointer(handle, 'pointerdown', start);
		firePointer(handle, 'pointermove', { x: start.x, y: start.y + 20 });
		await tick();
		expect(handle.getAttribute('data-dragging')).toBe('true');
		firePointer(handle, 'pointerup', { x: start.x, y: start.y + 20 });
	});
});
