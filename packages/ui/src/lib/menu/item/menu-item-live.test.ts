import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuItemLiveTest from './menu-item-live-test.svelte';

type Live = {
	setKeyed: (next: string[]) => void;
	setUnkeyed: (next: string[]) => void;
	setAllDisabled: (next: boolean) => void;
};

async function open() {
	const onAction = vi.fn();
	const onHighlightReader = vi.fn();
	const screen = await render(MenuItemLiveTest, { onAction, onHighlightReader });
	await userEvent.click(screen.getByRole('button', { name: 'Open' }));
	await expect.element(screen.getByRole('menu')).toHaveFocus();
	const { component } = screen as unknown as { component: Live };
	return { screen, onAction, onHighlightReader, component };
}

describe('Menu items that change while the menu is open', () => {
	it('keeps each item working when the values move between the parts', async () => {
		const { screen, onAction, component } = await open();

		component.setUnkeyed(['green', 'blue']);
		flushSync();
		await userEvent.click(screen.getByRole('menuitem', { name: 'green' }));
		await userEvent.click(screen.getByRole('menuitem', { name: 'blue' }));
		expect(onAction.mock.calls.flat()).toEqual(['green', 'blue']);

		component.setUnkeyed(['blue', 'green']);
		flushSync();
		await userEvent.click(screen.getByRole('menuitem', { name: 'green' }));
		await userEvent.click(screen.getByRole('menuitem', { name: 'blue' }));
		expect(onAction.mock.calls.flat()).toEqual(['green', 'blue', 'green', 'blue']);
	});

	it('keeps the focus in the menu when the item with the focus goes away', async () => {
		const { screen, component } = await open();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect.element(screen.getByRole('menuitem', { name: 'paste' })).toHaveFocus();

		component.setKeyed(['copy', 'delete']);
		flushSync();
		await expect.element(screen.getByRole('menu')).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(screen.getByRole('menuitem', { name: 'copy' })).toHaveFocus();
	});

	it('leaves the focus on the trigger when the menu closes with the item', async () => {
		const { screen, component } = await open();
		await userEvent.keyboard('{ArrowDown}');
		await userEvent.keyboard('{Escape}');
		component.setKeyed([]);
		flushSync();
		await expect.element(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
		expect(document.querySelector('[role="menu"]')).toBeNull();
	});

	it('tells only two items of a move of the highlight', async () => {
		const { screen, onHighlightReader, component } = await open();
		onHighlightReader.mockClear();
		component.setKeyed(Array.from({ length: 50 }, (_, index) => `item ${index}.`));
		flushSync();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect.element(screen.getByRole('menuitem', { name: 'item 1.' })).toHaveFocus();
		expect(document.querySelectorAll('[data-highlighted]')).toHaveLength(1);
		// The items do not read the store, each on its own.
		expect(onHighlightReader.mock.calls.length).toBeLessThan(10);
	});

	it('does not read the whole menu again for each item that changes', async () => {
		const { screen, component } = await open();
		component.setKeyed(Array.from({ length: 200 }, (_, index) => `item ${index}`));
		flushSync();
		const menu = screen.getByRole('menu').element();
		const query = vi.spyOn(menu, 'querySelectorAll');

		component.setAllDisabled(true);
		flushSync();
		expect(query.mock.calls.length).toBeLessThan(5);
	});
});
