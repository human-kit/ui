import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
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
import SortableTest from '../root/sortable-test.svelte';
import { getContentZIndex, pushLayer, removeLayer } from '../../primitives/layer-stack.js';

describe('Sortable.Overlay', () => {
	it('follows the pointer with the size of the item during a pointer drag', async () => {
		await render(SortableTest, { withOverlay: true });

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
		await render(SortableTest, { withOverlay: true, overlayPortal: true, transformed: true });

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
		await render(SortableTest, { withOverlay: true });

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
		await render(SortableTest, { withOverlay: true });

		byTestId('item-a').focus();
		await userEvent.keyboard(' {ArrowDown}');
		expect(queryTestId('overlay')).toBeNull();
		expect(byTestId('item-a').hasAttribute('data-placeholder')).toBe(false);
		await userEvent.keyboard('{Escape}');
	});
});

/** The items that still show a part of a drag. */
function marked(): string[] {
	const selector = ['dragging', 'placeholder', 'drop-position', 'shifted']
		.map((name) => `[data-sortable-item][data-${name}]`)
		.join(',');
	return Array.from(
		document.querySelectorAll<HTMLElement>(selector),
		(node) => node.dataset.testid!
	);
}

describe('Sortable.Overlay in the markup for a part of the drag', () => {
	const props = { withOverlay: true, overlayWhen: 'pointer-drag' } as const;

	it('leaves no item marked after a drop', async () => {
		await render(SortableTest, props);

		const item = byTestId('item-a');
		const point = below(byTestId('item-b'));
		await startDrag(item, point);
		expect(item.getAttribute('data-placeholder')).toBe('true');
		firePointer(item, 'pointerup', point);
		await tick();

		expect(order().first).toEqual(['b', 'a', 'c', 'd']);
		expect(queryTestId('overlay')).toBeNull();
		expect(marked()).toEqual([]);
	});

	it('leaves no item marked after a cancel with Escape', async () => {
		await render(SortableTest, props);

		await startDrag(byTestId('item-a'), below(byTestId('item-b')));
		await userEvent.keyboard('{Escape}');

		expect(order().first).toEqual(['a', 'b', 'c', 'd']);
		expect(queryTestId('overlay')).toBeNull();
		expect(marked()).toEqual([]);
	});

	it('updates the item when the overlay goes away during the drag', async () => {
		const view = await render(SortableTest, props);

		const item = byTestId('item-a');
		const point = center(item);
		await startDrag(item, point);
		await view.rerender({ withOverlay: false });

		expect(queryTestId('overlay')).toBeNull();
		expect(item.getAttribute('data-dragging')).toBe('true');
		expect(item.hasAttribute('data-placeholder')).toBe(false);
		firePointer(item, 'pointerup', point);
		await tick();
		expect(marked()).toEqual([]);
	});

	it('keeps the placeholder when a new overlay replaces the old one', async () => {
		const view = await render(SortableTest, props);

		const item = byTestId('item-a');
		const point = center(item);
		await startDrag(item, point);
		const first = byTestId('overlay');
		await view.rerender({ overlayKey: 1 });

		expect(byTestId('overlay')).not.toBe(first);
		expect(item.getAttribute('data-placeholder')).toBe('true');
		firePointer(item, 'pointerup', point);
		await tick();
		expect(marked()).toEqual([]);
	});

	it('writes the new target when the overlay goes away with the same change', async () => {
		await render(SortableTest, { withOverlay: true, overlayWhen: 'target' });

		const item = byTestId('item-a');
		await startDrag(item, below(byTestId('item-x')));
		expect(queryTestId('overlay')).not.toBeNull();
		firePointer(item, 'pointermove', center(byTestId('outside')));
		await tick();

		expect(queryTestId('overlay')).toBeNull();
		expect(marked()).toEqual(['item-a']);
		expect(item.hasAttribute('data-placeholder')).toBe(false);
		firePointer(item, 'pointerup', center(byTestId('outside')));
	});
});

describe('Sortable.Overlay above the page', () => {
	it('takes the z-index of the floating layers, and the one of your style wins', async () => {
		const view = await render(SortableTest, { withOverlay: true });

		const item = byTestId('item-a');
		await startDrag(item, center(item));
		expect(getComputedStyle(byTestId('overlay')).zIndex).toBe('9999');
		firePointer(item, 'pointerup', center(item));
		view.unmount();

		await render(SortableTest, { withOverlay: true, overlayStyle: 'z-index: 5' });
		const other = byTestId('item-a');
		await startDrag(other, center(other));
		expect(getComputedStyle(byTestId('overlay')).zIndex).toBe('5');
		firePointer(other, 'pointerup', center(other));
	});

	it('is above a modal dialog that is open when the drag starts', async () => {
		const dialog = pushLayer('dialog');
		try {
			await render(SortableTest, { withOverlay: true });
			const item = byTestId('item-a');
			await startDrag(item, center(item));
			expect(Number(getComputedStyle(byTestId('overlay')).zIndex)).toBeGreaterThan(
				getContentZIndex(0)
			);
			firePointer(item, 'pointerup', center(item));
		} finally {
			removeLayer(dialog);
		}
	});
});

/** The size and the place of each element of an item, from the corner of the item. */
function layout(node: Element) {
	const origin = node.getBoundingClientRect();
	return [node, ...node.querySelectorAll('*')].map((element) => {
		const rect = element.getBoundingClientRect();
		return [rect.left - origin.left, rect.top - origin.top, rect.width, rect.height].map(
			Math.round
		);
	});
}

/** The copy that an overlay without `children` holds. */
const copyOf = () => byTestId('overlay').firstElementChild!.firstElementChild as HTMLElement;

describe('Sortable.Overlay without children', () => {
	it('holds a copy of the item with its layout, and no state of the drag', async () => {
		await render(SortableTest, {
			withOverlay: true,
			plainOverlay: true,
			withButton: true,
			follow: true
		});

		const item = byTestId('item-b');
		const atRest = layout(item);
		byTestId<HTMLInputElement>('input-b').value = 'Ripe';
		await startDrag(item, below(byTestId('item-c')));

		const copy = copyOf();
		expect(layout(copy)).toEqual(atRest);
		expect(copy.querySelector('input')!.value).toBe('Ripe');
		for (const element of [copy, ...copy.querySelectorAll('*')]) {
			expect(element.id).toBe('');
			expect(element.getAttributeNames().filter((name) => name.startsWith('data-drag'))).toEqual(
				[]
			);
		}
		expect(copy.hasAttribute('data-placeholder')).toBe(false);
		expect(copy.hasAttribute('tabindex')).toBe(false);
		// The item is still the only one with its id, and the lists count no copy.
		expect(document.querySelectorAll(`[id="${item.id}"]`)).toHaveLength(1);
		firePointer(item, 'pointerup', below(byTestId('item-c')));
		await tick();
		expect(order().first).toEqual(['a', 'c', 'b', 'd']);
		expect(queryTestId('overlay')).toBeNull();
	});

	it('takes the text styles of the list', async () => {
		await render(SortableTest, { withOverlay: true, plainOverlay: true });

		byTestId('list-first').style.fontSize = '22px';
		const item = byTestId('item-a');
		const atRest = layout(item);
		await startDrag(item, center(item));
		expect(getComputedStyle(copyOf()).fontSize).toBe('22px');
		expect(layout(copyOf())).toEqual(atRest);
		firePointer(item, 'pointerup', center(item));
	});
});
