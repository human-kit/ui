import { describe, it, expect, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import MenuCheckableTest from './menu-checkable-test.svelte';

function queryMenus() {
	return document.querySelectorAll('[role="menu"]');
}

function queryOpenMenus() {
	return document.querySelectorAll('[role="menu"][data-state="open"]');
}

function item(name: string): HTMLElement {
	const found = Array.from(
		document.querySelectorAll<HTMLElement>(
			'[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"]'
		)
	).find((element) => element.textContent?.trim().endsWith(name));
	if (!found) throw new Error(`No menu item "${name}"`);
	return found;
}

function highlightedText() {
	// The deepest open menu holds the highlight that the keyboard moves.
	const menus = queryOpenMenus();
	const menu = menus[menus.length - 1];
	return menu?.querySelector('[data-navigation-item][data-highlighted]')?.textContent?.trim();
}

async function open(screen: Awaited<ReturnType<typeof render>>) {
	await screen.getByRole('button', { name: 'View' }).click();
	await expect.poll(() => queryOpenMenus().length).toBe(1);
}

describe('Menu checkable items', () => {
	afterEach(() => {
		queryMenus().forEach((m) => m.remove());
	});

	describe('Semantics', () => {
		it('sets the roles, aria-checked and the state attributes', async () => {
			const screen = await render(MenuCheckableTest);
			await open(screen);

			const grid = item('Show grid');
			expect(grid.getAttribute('role')).toBe('menuitemcheckbox');
			expect(grid.getAttribute('aria-checked')).toBe('true');
			expect(grid.getAttribute('data-checked')).toBe('true');
			expect(grid.getAttribute('data-state')).toBe('checked');

			const rulers = item('Show rulers');
			expect(rulers.getAttribute('aria-checked')).toBe('false');
			expect(rulers.hasAttribute('data-checked')).toBe(false);
			expect(rulers.getAttribute('data-state')).toBe('unchecked');

			const name = item('Name');
			expect(name.getAttribute('role')).toBe('menuitemradio');
			expect(name.getAttribute('aria-checked')).toBe('true');
			expect(item('Date').getAttribute('aria-checked')).toBe('false');
		});

		it('keeps the plain item free of checked attributes', async () => {
			const screen = await render(MenuCheckableTest, { withSubmenu: true });
			await open(screen);
			const trigger = item('More options');
			expect(trigger.getAttribute('role')).toBe('menuitem');
			expect(trigger.hasAttribute('aria-checked')).toBe(false);
			expect(trigger.hasAttribute('data-state')).toBe(false);
		});

		it('makes the radio group a role="group" named by its label', async () => {
			const screen = await render(MenuCheckableTest);
			await open(screen);
			const group = item('Name').closest('[role="group"]') as HTMLElement;
			expect(group).toBeTruthy();
			expect(group.hasAttribute('data-menu-radio-group')).toBe(true);
			const labelId = group.getAttribute('aria-labelledby');
			expect(labelId).toBeTruthy();
			expect(document.getElementById(labelId!)?.textContent?.trim()).toBe('Sort by');
		});

		it('shows the indicator only while its item is checked, unless forceMount keeps it', async () => {
			const screen = await render(MenuCheckableTest);
			await open(screen);

			const grid = document.querySelector('[data-testid="grid-indicator"]');
			expect(grid?.getAttribute('data-state')).toBe('checked');
			expect(grid?.getAttribute('aria-hidden')).toBe('true');
			expect(grid?.querySelector('svg')).toBeTruthy();

			const rulers = document.querySelector('[data-testid="rulers-indicator"]');
			expect(rulers?.getAttribute('data-state')).toBe('unchecked');
			expect(rulers?.textContent).toBe('on');

			await page.elementLocator(item('Show grid')).click();
			await expect.poll(() => document.querySelector('[data-testid="grid-indicator"]')).toBeNull();
		});
	});

	describe('CheckboxItem', () => {
		it('toggles on click and keeps the menu open by default', async () => {
			const onCheckedChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onCheckedChange });
			await open(screen);

			await page.elementLocator(item('Show grid')).click();
			await expect.poll(() => item('Show grid').getAttribute('aria-checked')).toBe('false');
			expect(onCheckedChange).toHaveBeenCalledWith('grid', false);
			expect(queryOpenMenus().length).toBe(1);

			await page.elementLocator(item('Show grid')).click();
			await expect.poll(() => item('Show grid').getAttribute('aria-checked')).toBe('true');
			expect(onCheckedChange).toHaveBeenLastCalledWith('grid', true);
		});

		it('writes the bound value and follows a change from outside', async () => {
			const screen = await render(MenuCheckableTest);
			await open(screen);

			await page.elementLocator(item('Show rulers')).click();
			await expect.element(screen.getByTestId('rulers')).toMatchTextContent('true');
			expect(item('Show rulers').getAttribute('aria-checked')).toBe('true');

			// The first press on the outside button only closes the menu: the press that closes a
			// menu does not act under it. The second press toggles. Read the state again after
			// the menu opens.
			const outside = screen.getByRole('button', { name: 'Toggle rulers outside' });
			await outside.click();
			await expect.poll(() => queryOpenMenus().length).toBe(0);
			await expect.element(screen.getByTestId('rulers')).toMatchTextContent('true');
			await outside.click();
			await expect.element(screen.getByTestId('rulers')).toMatchTextContent('false');
			await open(screen);
			expect(item('Show rulers').getAttribute('aria-checked')).toBe('false');
		});

		it('toggles with Enter and with Space', async () => {
			const onCheckedChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onCheckedChange });
			screen.getByRole('button', { name: 'View' }).element().focus();
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => highlightedText()).toContain('Show grid');

			await userEvent.keyboard('{Enter}');
			await expect.poll(() => item('Show grid').getAttribute('aria-checked')).toBe('false');
			expect(queryOpenMenus().length).toBe(1);

			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => highlightedText()).toContain('Show rulers');
			await userEvent.keyboard(' ');
			await expect.element(screen.getByTestId('rulers')).toMatchTextContent('true');
			expect(onCheckedChange.mock.calls).toEqual([
				['grid', false],
				['rulers', true]
			]);
			expect(queryOpenMenus().length).toBe(1);
		});

		it('closes the menu and returns the focus when closeOnSelect is true', async () => {
			const onCheckedChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onCheckedChange });
			const trigger = screen.getByRole('button', { name: 'View' });
			trigger.element().focus();
			await userEvent.keyboard('{ArrowUp}');
			await expect.poll(() => queryOpenMenus().length).toBe(1);

			// Typeahead reaches a checkable item like any item.
			await userEvent.keyboard('a');
			await expect.poll(() => highlightedText()).toBe('Autosave');
			await userEvent.keyboard('{Enter}');

			expect(onCheckedChange).toHaveBeenCalledWith('autosave', true);
			await expect.poll(() => queryOpenMenus().length).toBe(0);
			await expect.poll(() => document.activeElement).toBe(trigger.element());
		});

		it('does not toggle a disabled item and skips it in the navigation', async () => {
			const onCheckedChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onCheckedChange });
			await open(screen);

			const snap = item('Snap to grid');
			expect(snap.getAttribute('aria-disabled')).toBe('true');
			snap.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			expect(onCheckedChange).not.toHaveBeenCalled();
			expect(snap.getAttribute('aria-checked')).toBe('false');

			item('Show rulers').focus();
			await userEvent.keyboard('{ArrowDown}');
			// Show grid, Show rulers, (Snap to grid is skipped), Autosave.
			await expect.poll(() => highlightedText()).toBe('Autosave');
		});
	});

	describe('RadioGroup and RadioItem', () => {
		it('checks one item at a time and closes the menu by default', async () => {
			const onValueChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onValueChange });
			await open(screen);

			await page.elementLocator(item('Date')).click();
			expect(onValueChange).toHaveBeenCalledWith('sort', 'date');
			await expect.element(screen.getByTestId('sort')).toMatchTextContent('date');
			await expect.poll(() => queryOpenMenus().length).toBe(0);

			await open(screen);
			expect(item('Date').getAttribute('aria-checked')).toBe('true');
			expect(item('Name').getAttribute('aria-checked')).toBe('false');
			expect(document.querySelector('[data-testid="name-indicator"]')).toBeNull();
		});

		it('does not call onValueChange for the item that is already checked', async () => {
			const onValueChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onValueChange });
			await open(screen);
			await page.elementLocator(item('Name')).click();
			expect(onValueChange).not.toHaveBeenCalled();
			await expect.element(screen.getByTestId('sort')).toMatchTextContent('name');
		});

		it('follows a change of the bound value from outside', async () => {
			const screen = await render(MenuCheckableTest);
			await screen.getByRole('button', { name: 'Sort by date outside' }).click();
			await open(screen);
			expect(item('Date').getAttribute('aria-checked')).toBe('true');
			expect(item('Name').getAttribute('aria-checked')).toBe('false');
		});

		it('holds its own value when it is not controlled', async () => {
			const onValueChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onValueChange, closeOnSelect: false });
			await open(screen);
			expect(item('Light').getAttribute('aria-checked')).toBe('true');

			await page.elementLocator(item('Dark')).click();
			await expect.poll(() => item('Dark').getAttribute('aria-checked')).toBe('true');
			expect(item('Light').getAttribute('aria-checked')).toBe('false');
			expect(onValueChange).toHaveBeenCalledWith('theme', 'dark');
			// Two groups are independent.
			expect(item('Name').getAttribute('aria-checked')).toBe('true');
		});

		it('checks with Enter and with Space', async () => {
			const screen = await render(MenuCheckableTest, { groupCloseOnSelect: false });
			await open(screen);
			item('Name').focus();

			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => highlightedText()).toBe('Date');
			await userEvent.keyboard(' ');
			await expect.element(screen.getByTestId('sort')).toMatchTextContent('date');

			await userEvent.keyboard('{ArrowUp}');
			await expect.poll(() => highlightedText()).toContain('Name');
			await userEvent.keyboard('{Enter}');
			await expect.element(screen.getByTestId('sort')).toMatchTextContent('name');
			expect(queryOpenMenus().length).toBe(1);
		});

		it('keeps the menu open when the group sets closeOnSelect to false', async () => {
			const screen = await render(MenuCheckableTest, { groupCloseOnSelect: false });
			await open(screen);
			await page.elementLocator(item('Date')).click();
			await expect.element(screen.getByTestId('sort')).toMatchTextContent('date');
			expect(queryOpenMenus().length).toBe(1);
		});

		it('lets an item replace the closeOnSelect value of its group and of the Root', async () => {
			const screen = await render(MenuCheckableTest);
			await open(screen);
			await page.elementLocator(item('Dark')).click();
			await expect.poll(() => item('Dark').getAttribute('aria-checked')).toBe('true');
			expect(queryOpenMenus().length).toBe(1);
		});

		it('follows the closeOnSelect value of the Root', async () => {
			const screen = await render(MenuCheckableTest, { closeOnSelect: false });
			await open(screen);
			await page.elementLocator(item('Date')).click();
			await expect.element(screen.getByTestId('sort')).toMatchTextContent('date');
			expect(queryOpenMenus().length).toBe(1);
		});

		it('does not check a disabled item or an item of a disabled group', async () => {
			const onValueChange = vi.fn();
			const screen = await render(MenuCheckableTest, { onValueChange, groupDisabled: false });
			await open(screen);
			item('Size').dispatchEvent(new MouseEvent('click', { bubbles: true }));
			expect(onValueChange).not.toHaveBeenCalled();
			expect(item('Size').getAttribute('aria-disabled')).toBe('true');
			screen.unmount();
			queryMenus().forEach((m) => m.remove());

			const disabledScreen = await render(MenuCheckableTest, {
				onValueChange,
				groupDisabled: true
			});
			await open(disabledScreen);
			for (const name of ['Name', 'Date', 'Size']) {
				expect(item(name).getAttribute('aria-disabled')).toBe('true');
			}
			item('Date').dispatchEvent(new MouseEvent('click', { bubbles: true }));
			expect(onValueChange).not.toHaveBeenCalled();
			await expect.element(disabledScreen.getByTestId('sort')).toMatchTextContent('name');
		});
	});

	describe('Inside a submenu', () => {
		async function openSubmenu(screen: Awaited<ReturnType<typeof render>>) {
			await open(screen);
			await page.elementLocator(item('More options')).click();
			await expect.poll(() => queryOpenMenus().length).toBe(2);
		}

		it('toggles a checkbox item and keeps the whole chain open', async () => {
			const screen = await render(MenuCheckableTest, { withSubmenu: true });
			await openSubmenu(screen);
			expect(item('Word wrap').getAttribute('aria-checked')).toBe('true');

			await page.elementLocator(item('Word wrap')).click();
			await expect.element(screen.getByTestId('wrap')).toMatchTextContent('false');
			expect(item('Word wrap').getAttribute('aria-checked')).toBe('false');
			expect(queryOpenMenus().length).toBe(2);
		});

		it('checks a radio item with the keyboard and closes the whole chain', async () => {
			const screen = await render(MenuCheckableTest, { withSubmenu: true });
			const trigger = screen.getByRole('button', { name: 'View' });
			await open(screen);
			item('More options').focus();
			await userEvent.keyboard('{ArrowRight}');
			await expect.poll(() => queryOpenMenus().length).toBe(2);
			await expect.poll(() => highlightedText()).toBe('Word wrap');

			await userEvent.keyboard('{ArrowDown}');
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(() => highlightedText()).toBe('Comfortable');
			await userEvent.keyboard('{Enter}');

			await expect.element(screen.getByTestId('density')).toMatchTextContent('comfortable');
			await expect.poll(() => queryOpenMenus().length).toBe(0);
			await expect.poll(() => document.activeElement).toBe(trigger.element());
		});
	});
});
