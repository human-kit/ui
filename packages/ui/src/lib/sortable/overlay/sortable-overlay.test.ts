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

describe('Sortable.Overlay', () => {
	it('follows the pointer with the size of the item during a pointer drag', async () => {
		render(SortableTest, { withOverlay: true });

		expect(queryTestId('overlay')).toBeNull();
		const item = byTestId('item-a');
		const start = center(item);
		const rect = item.getBoundingClientRect();
		await startDrag(item, { x: start.x + 30, y: start.y + 50 });

		const overlay = byTestId('overlay');
		expect(overlay.getAttribute('aria-hidden')).toBe('true');
		expect(overlay.hasAttribute('inert')).toBe(true);
		expect(byTestId('overlay-content').textContent).toBe('a');
		await expect
			.poll(() => overlay.style.getPropertyValue('--sortable-overlay-width'))
			.toBe(`${rect.width}px`);
		const box = overlay.getBoundingClientRect();
		expect(Math.abs(box.left - (rect.left + 30))).toBeLessThan(1.5);
		expect(Math.abs(box.top - (rect.top + 50))).toBeLessThan(1.5);
		expect(Math.abs(box.height - rect.height)).toBeLessThan(1.5);
		expect(item.getAttribute('data-placeholder')).toBe('true');

		firePointer(item, 'pointerup', below(byTestId('item-b')));
		await tick();
		expect(queryTestId('overlay')).toBeNull();
	});

	it('works in a Portal inside the root, under the pointer in a transformed page', async () => {
		render(SortableTest, { withOverlay: true, overlayPortal: true, transformed: true });

		const item = byTestId('item-a');
		const start = center(item);
		const rect = item.getBoundingClientRect();
		await startDrag(item, { x: start.x + 30, y: start.y + 50 });

		const overlay = byTestId('overlay');
		expect(byTestId('root').contains(overlay)).toBe(false);
		expect(overlay.closest('[data-hk-portal]')?.parentElement).toBe(document.body);
		await expect
			.poll(() => Math.abs(overlay.getBoundingClientRect().left - (rect.left + 30)))
			.toBeLessThan(1.5);
		expect(Math.abs(overlay.getBoundingClientRect().top - (rect.top + 50))).toBeLessThan(1.5);

		firePointer(item, 'pointerup', below(byTestId('item-b')));
		await tick();
		expect(queryTestId('overlay')).toBeNull();
		expect(document.querySelector('[data-hk-portal] [data-sortable-overlay]')).toBeNull();
	});

	it('tells whether a drop moves the item', async () => {
		render(SortableTest, { withOverlay: true });

		const item = byTestId('item-a');
		await startDrag(item, center(byTestId('outside')));
		expect(byTestId('overlay').hasAttribute('data-can-drop')).toBe(false);
		expect(byTestId('overlay-content').getAttribute('data-can-drop')).toBe('false');
		firePointer(item, 'pointermove', below(byTestId('item-x')));
		await tick();
		expect(byTestId('overlay').getAttribute('data-can-drop')).toBe('true');
		firePointer(item, 'pointerup', below(byTestId('item-x')));
	});

	it('is not in the document during a keyboard drag', async () => {
		render(SortableTest, { withOverlay: true });

		byTestId('item-a').focus();
		await userEvent.keyboard(' {ArrowDown}');
		expect(queryTestId('overlay')).toBeNull();
		expect(byTestId('item-a').hasAttribute('data-placeholder')).toBe(false);
		await userEvent.keyboard('{Escape}');
	});
});
