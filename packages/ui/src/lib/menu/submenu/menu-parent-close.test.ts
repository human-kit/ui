import { flushSync } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuParentCloseTest from './menu-parent-close-test.svelte';

const openMenus = () => document.querySelectorAll('[role="menu"][data-state="open"]').length;

describe('A menu that its page closes', () => {
	it('closes the submenu with it, and gives the focus back to the trigger', async () => {
		const onSubmenuOpenChange = vi.fn();
		const screen = await render(MenuParentCloseTest, { onSubmenuOpenChange });
		await userEvent.click(screen.getByRole('button', { name: 'File' }));
		await expect.element(screen.getByRole('menu')).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowRight}');
		await expect.element(screen.getByRole('menuitem', { name: 'Copy link' })).toHaveFocus();
		onSubmenuOpenChange.mockClear();

		await userEvent.keyboard('{Enter}');
		flushSync();
		// The two panels leave together, not the submenu after its parent.
		expect(openMenus()).toBe(0);
		await expect.element(screen.getByRole('button', { name: 'File' })).toHaveFocus();
		expect(onSubmenuOpenChange).toHaveBeenCalledTimes(1);
		expect(onSubmenuOpenChange.mock.calls[0][0]).toBe(false);
		await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull();
		await expect.element(screen.getByRole('button', { name: 'File' })).toHaveFocus();
	});

	it('gives the focus back also after an earlier close with Escape', async () => {
		const screen = await render(MenuParentCloseTest);
		const { component } = screen as unknown as {
			component: { setOpen: (next: boolean) => void };
		};
		const trigger = screen.getByRole('button', { name: 'File' });
		await userEvent.click(trigger);
		await expect.element(screen.getByRole('menu')).toHaveFocus();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull();

		component.setOpen(true);
		await expect.element(screen.getByRole('menu')).toHaveFocus();
		component.setOpen(false);
		await expect.poll(() => document.querySelector('[role="menu"]')).toBeNull();
		await expect.element(trigger).toHaveFocus();
	});
});
