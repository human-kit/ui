import { tick } from 'svelte';
import { beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { byTestId, liveRegionText, queryTestId } from '../../test-utils/sortable.js';
import type { SortableDragEndDetails, SortableMoveDetails } from '../root/context.js';
import SortableMoveTargetsTest from './sortable-move-targets-test.svelte';

type Order = { first: string[]; second: string[]; third: string[] };

function order(): Order {
	return JSON.parse(byTestId('order').textContent ?? '{}');
}

/** The targets of an item, as the buttons show them: the label, and `!` for a disabled one. */
function targetsOf(itemId: string): string[] {
	return [...byTestId(`targets-${itemId}`).querySelectorAll('button')].map(
		(button) => `${button.disabled ? '!' : ''}${button.textContent}`
	);
}

beforeEach(async () => {
	await userEvent.hover(document.body, { position: { x: 1, y: 1 } }).catch(() => {});
});

describe('Sortable.MoveTargets', () => {
	it('gives the steps, the ends and each other list, with a disabled state', async () => {
		await render(SortableMoveTargetsTest, { mode: 'buttons' });

		expect(targetsOf('a')).toEqual([
			'!Move up',
			'Move down',
			'!Move to top',
			'Move to bottom',
			'Move to Basket',
			'Move to Garden'
		]);
		expect(targetsOf('b')).toEqual([
			'Move up',
			'Move down',
			'Move to top',
			'Move to bottom',
			'Move to Basket',
			'Move to Garden'
		]);
		expect(targetsOf('c').slice(0, 4)).toEqual([
			'Move up',
			'!Move down',
			'Move to top',
			'!Move to bottom'
		]);
		expect(byTestId('targets-a').getAttribute('aria-label')).toBe('Move options for Apple');
	});

	it('moves an item in its list with the reason menu, as a drop', async () => {
		const moves: SortableMoveDetails[] = [];
		const ends: SortableDragEndDetails[] = [];
		await render(SortableMoveTargetsTest, {
			mode: 'buttons',
			onMove: (details) => moves.push(details),
			onDragEnd: (details) => ends.push(details)
		});

		await userEvent.click(byTestId('target-a-next'));
		await tick();

		expect(order().first).toEqual(['b', 'a', 'c']);
		expect(moves).toEqual([
			expect.objectContaining({
				itemId: 'a',
				from: { listId: 'first', index: 0 },
				to: { listId: 'first', index: 1 },
				reason: 'menu'
			})
		]);
		expect(ends).toEqual([
			expect.objectContaining({
				itemId: 'a',
				to: { listId: 'first', index: 1 },
				reason: 'menu',
				outcome: 'drop'
			})
		]);
		await expect.poll(liveRegionText).toBe('Apple moved. Position 2 of 3 in Fruits.');

		await userEvent.click(byTestId('target-a-last'));
		await tick();
		expect(order().first).toEqual(['b', 'c', 'a']);
		await userEvent.click(byTestId('target-a-first'));
		await tick();
		expect(order().first).toEqual(['a', 'b', 'c']);
	});

	it('moves an item to the end of another list, or to its start', async () => {
		await render(SortableMoveTargetsTest, { mode: 'buttons' });

		await userEvent.click(byTestId('target-b-list:second'));
		await tick();
		expect(order()).toMatchObject({ first: ['a', 'c'], second: ['x', 'b'] });
		await expect.poll(liveRegionText).toBe('Banana moved. Position 2 of 2 in Basket.');
		// The moved item has new targets in its new list.
		expect(targetsOf('b')).toEqual([
			'Move up',
			'!Move down',
			'Move to top',
			'!Move to bottom',
			'Move to Fruits',
			'Move to Garden'
		]);
	});

	it('puts the item at the start of another list with listPosition', async () => {
		await render(SortableMoveTargetsTest, { mode: 'buttons', listPosition: 'start' });

		await userEvent.click(byTestId('target-c-list:second'));
		await tick();
		expect(order()).toMatchObject({ first: ['a', 'b'], second: ['c', 'x'] });
	});

	it('leaves out a list that refuses the item, and disables a full list', async () => {
		await render(SortableMoveTargetsTest, {
			mode: 'buttons',
			first: [
				{ id: 'a', label: 'Apple', type: 'fruit' },
				{ id: 'k', label: 'Kale', type: 'vegetable' }
			],
			secondAccepts: ['vegetable'],
			thirdDisabled: true
		});

		// The basket takes only vegetables, and the garden is disabled.
		expect(
			targetsOf('a').filter((label) => label.includes('to B') || label.includes('Garden'))
		).toEqual([]);
		expect(targetsOf('k')).toContain('Move to Basket');
	});

	it('disables a list that is full', async () => {
		await render(SortableMoveTargetsTest, { mode: 'buttons', secondMaxItems: 1 });

		expect(targetsOf('a')).toContain('!Move to Basket');
		expect(targetsOf('x')).toContain('Move to Fruits');
		await userEvent.click(byTestId('target-x-list:first'));
		await tick();
		// The basket has room now.
		expect(targetsOf('a')).toContain('Move to Basket');
	});

	it('disables each target of a disabled item and of a disabled root', async () => {
		const screen = await render(SortableMoveTargetsTest, {
			mode: 'buttons',
			first: [
				{ id: 'a', label: 'Apple', disabled: true },
				{ id: 'b', label: 'Banana' }
			]
		});

		expect(targetsOf('a').every((label) => label.startsWith('!'))).toBe(true);
		expect(targetsOf('b')).toContain('Move up');

		await screen.rerender({ disabled: true });
		expect(targetsOf('b').every((label) => label.startsWith('!'))).toBe(true);
	});

	it('says left and right in a row, in the text direction', async () => {
		await render(SortableMoveTargetsTest, { mode: 'buttons', orientation: 'horizontal' });

		expect(targetsOf('b').slice(0, 4)).toEqual([
			'Move left',
			'Move right',
			'Move to start',
			'Move to end'
		]);
	});

	it('swaps left and right in a right-to-left row', async () => {
		await render(SortableMoveTargetsTest, {
			mode: 'buttons',
			orientation: 'horizontal',
			dir: 'rtl'
		});

		expect(targetsOf('b').slice(0, 2)).toEqual(['Move right', 'Move left']);
	});

	it('gives the labels in the locale', async () => {
		await render(SortableMoveTargetsTest, { mode: 'buttons', locale: 'es-ES' });

		expect(targetsOf('b')).toEqual([
			'Subir',
			'Bajar',
			'Mover al principio',
			'Mover al final',
			'Mover a Basket',
			'Mover a Garden'
		]);
		expect(byTestId('targets-b').getAttribute('aria-label')).toBe('Opciones para mover Banana');
		await userEvent.click(byTestId('target-b-next'));
		await expect.poll(liveRegionText).toBe('Elemento Banana movido. Posición 3 de 3 en Fruits.');
	});
});

describe('Sortable.MoveTargets outside an item', () => {
	it('moves the item of itemId', async () => {
		const screen = await render(SortableMoveTargetsTest, { mode: 'buttons', externalItemId: 'c' });

		const toolbar = screen.getByRole('toolbar', { name: 'Move options for Cherry' });
		await userEvent.click(toolbar.getByRole('button', { name: 'Move to top' }));
		await tick();
		expect(order().first).toEqual(['c', 'a', 'b']);
		await expect.poll(() => document.activeElement).toBe(byTestId('item-c'));
		expect(toolbar.getByRole('button', { name: 'Move up' }).element()).toHaveProperty(
			'disabled',
			true
		);
	});
});

describe('Sortable.MoveTargets in a Menu', () => {
	it('moves the item with the keyboard, and keeps the focus on it', async () => {
		const moves: SortableMoveDetails[] = [];
		const screen = await render(SortableMoveTargetsTest, {
			onMove: (details) => moves.push(details)
		});

		const trigger = screen.getByRole('button', { name: 'Move options for Apple' });
		(trigger.element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		const menu = screen.getByRole('menu');
		await expect.element(menu).toBeVisible();
		expect(
			screen
				.getByRole('menuitem')
				.all()
				.map((entry) => entry.element().textContent)
		).toEqual([
			'Move up',
			'Move down',
			'Move to top',
			'Move to bottom',
			'Move to Basket',
			'Move to Garden'
		]);
		expect(
			screen.getByRole('menuitem', { name: 'Move up' }).element().getAttribute('aria-disabled')
		).toBe('true');

		// The first enabled item has the focus: "Move down".
		await expect.poll(() => document.activeElement?.textContent).toBe('Move down');
		await userEvent.keyboard('{Enter}');

		await expect.poll(() => order().first).toEqual(['b', 'a', 'c']);
		expect(moves[0]).toMatchObject({ itemId: 'a', reason: 'menu' });
		await expect.poll(() => queryTestId('menu-a')).toBeNull();
		// The item has the focus after the move, not the trigger.
		await expect.poll(() => document.activeElement).toBe(byTestId('item-a'));
		await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)));
		expect(document.activeElement).toBe(byTestId('item-a'));
		expect(byTestId('item-a').getAttribute('data-focus-visible')).toBe('true');
	});

	it('moves the item to another list with a click, and gives the focus to it there', async () => {
		const screen = await render(SortableMoveTargetsTest, { withHandle: true });

		await userEvent.click(screen.getByRole('button', { name: 'Move options for Banana' }));
		await userEvent.click(screen.getByRole('menuitem', { name: 'Move to Garden' }));

		await expect.poll(() => order()).toMatchObject({ first: ['a', 'c'], third: ['p', 'b'] });
		// With a handle, the handle takes the focus.
		await expect.poll(() => document.activeElement).toBe(byTestId('handle-b'));
		await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)));
		expect(document.activeElement).toBe(byTestId('handle-b'));
		expect(byTestId('list-third').contains(document.activeElement)).toBe(true);
		await expect.poll(liveRegionText).toBe('Banana moved. Position 2 of 2 in Garden.');
	});

	it('has no axe violation with the menu open', async () => {
		const screen = await render(SortableMoveTargetsTest);

		expect(await axeViolations()).toBe('');
		await userEvent.click(screen.getByRole('button', { name: 'Move options for Cherry' }));
		await expect.element(screen.getByRole('menu')).toBeVisible();
		expect(await axeViolations()).toBe('');
	});
});
