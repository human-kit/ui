import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	below,
	byTestId,
	dragTo,
	firePointer,
	liveRegionText,
	order,
	startDrag
} from '../../test-utils/sortable.js';
import SortableTest from '../root/sortable-test.svelte';
import SortableItemTest from './sortable-item-test.svelte';

describe('Sortable.Item', () => {
	it('is a list item that a screen reader knows as a sortable item, with instructions', async () => {
		await render(SortableTest, { instructions: 'Use Space to move.' });

		const item = byTestId('item-a');
		expect(item.getAttribute('role')).toBe('listitem');
		expect(item.getAttribute('aria-roledescription')).toBe('sortable item');
		const describedBy = item.getAttribute('aria-describedby') ?? '';
		expect(document.getElementById(describedBy)?.textContent).toBe('Use Space to move.');
		expect(document.getElementById(describedBy)?.hidden).toBe(true);
	});

	it('gives the default instructions in the locale', async () => {
		await render(SortableTest);

		const describedBy = byTestId('item-a').getAttribute('aria-describedby') ?? '';
		expect(document.getElementById(describedBy)?.textContent).toContain(
			'Press Space or Enter to pick up the item.'
		);
	});

	it('makes one item of each list the tab stop', async () => {
		await render(SortableTest);

		expect(byTestId('item-a').getAttribute('tabindex')).toBe('0');
		expect(byTestId('item-b').getAttribute('tabindex')).toBe('-1');
		expect(byTestId('item-x').getAttribute('tabindex')).toBe('0');
		expect(byTestId('item-y').getAttribute('tabindex')).toBe('-1');
	});

	it('shows the focus in data attributes, and the ring only for the keyboard', async () => {
		await render(SortableTest);

		await userEvent.click(byTestId('item-b'));
		expect(byTestId('item-b').getAttribute('data-focused')).toBe('true');
		expect(byTestId('item-b').hasAttribute('data-focus-visible')).toBe(false);
		expect(byTestId('item-b').getAttribute('tabindex')).toBe('0');

		await userEvent.keyboard('{ArrowDown}');
		expect(byTestId('item-b').hasAttribute('data-focused')).toBe(false);
		expect(byTestId('item-c').getAttribute('data-focused')).toBe('true');
		expect(byTestId('item-c').getAttribute('data-focus-visible')).toBe('true');
	});

	it('does not move while disabled, and keeps its place in the tab order', async () => {
		const onDragStart = vi.fn();
		await render(SortableTest, {
			first: [
				{ id: 'a', label: 'Apple', disabled: true },
				{ id: 'b', label: 'Banana' }
			],
			onDragStart
		});

		const item = byTestId('item-a');
		expect(item.getAttribute('data-disabled')).toBe('true');
		expect(item.hasAttribute('aria-roledescription')).toBe(false);
		expect(item.hasAttribute('aria-describedby')).toBe(false);
		expect(item.getAttribute('tabindex')).toBe('0');

		await dragTo(item, below(byTestId('item-b')));
		item.focus();
		await userEvent.keyboard(' ');
		await tick();
		expect(onDragStart).not.toHaveBeenCalled();

		// The other items can still go past it.
		await dragTo(byTestId('item-b'), {
			x: item.getBoundingClientRect().left + 5,
			y: item.getBoundingClientRect().top + 2
		});
		expect(order().first).toEqual(['b', 'a']);
	});
});

describe('Sortable.Item render state and locale', () => {
	function state(id: string) {
		return JSON.parse(byTestId(`state-${id}`).textContent ?? '{}');
	}

	it('gives the render state to a snippet', async () => {
		await render(SortableItemTest);

		expect(state('a')).toEqual({
			dragging: false,
			placeholder: false,
			focused: false,
			focusVisible: false,
			disabled: false
		});
		byTestId('item-a').focus();
		await userEvent.keyboard(' ');
		expect(state('a')).toMatchObject({ dragging: true, placeholder: false, focused: true });
		await userEvent.keyboard('{Escape}');
	});

	it('shows the placeholder state during a pointer drag with an overlay', async () => {
		await render(SortableItemTest, { withOverlay: true });

		await startDrag(byTestId('item-a'), below(byTestId('item-b')));
		expect(state('a').placeholder).toBe(true);
		expect(byTestId('item-a').getAttribute('data-placeholder')).toBe('true');
		firePointer(byTestId('item-a'), 'pointerup', below(byTestId('item-b')));
		await tick();
		expect(byTestId('item-a').hasAttribute('data-placeholder')).toBe(false);
	});

	it('speaks the language of the LocaleProvider', async () => {
		await render(SortableItemTest, { locale: 'es' });

		const item = byTestId('item-a');
		expect(item.getAttribute('aria-roledescription')).toBe('elemento ordenable');
		const describedBy = item.getAttribute('aria-describedby') ?? '';
		expect(document.getElementById(describedBy)?.textContent).toContain('Pulse Espacio o Intro');

		item.focus();
		await userEvent.keyboard(' ');
		await expect.poll(liveRegionText).toBe('Elemento Uno tomado. Posición 1 de 2 en Números.');
		await userEvent.keyboard('{Escape}');
	});
});
