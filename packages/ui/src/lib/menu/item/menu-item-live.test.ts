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
	const screen = await render(MenuItemLiveTest, { onAction });
	await userEvent.click(screen.getByRole('button', { name: 'Open' }));
	await expect.element(screen.getByRole('menu')).toHaveFocus();
	const { component } = screen as unknown as { component: Live };
	return { screen, onAction, component };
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
});
