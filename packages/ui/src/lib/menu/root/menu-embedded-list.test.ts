import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuEmbeddedListTest from './menu-embedded-list-test.svelte';

// A list in a menu panel in place of menu items: an Autocomplete (a searchable menu), a plain
// ListBox, and a Select field. The panel gives the focus to the list, a pick closes the menu like
// a menu item does, and the keys of a text field stay with the field.

function openMenus() {
	return document.querySelectorAll('[role="menu"][data-state="open"]').length;
}

function submenu() {
	return document.querySelector('[role="menu"][aria-label="Switch bank"]') as HTMLElement | null;
}

function searchInput() {
	return document.querySelector('input[aria-label="Search banks"]') as HTMLInputElement | null;
}

function visibleOptions() {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).filter(
		(option) => !option.hidden && option.getClientRects().length > 0
	);
}

async function openSubmenuWithKeyboard(screen: Awaited<ReturnType<typeof render>>) {
	const trigger = screen.getByRole('button', { name: 'Open Menu' });
	(trigger.element() as HTMLElement).focus();
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => openMenus()).toBe(1);
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => document.activeElement?.textContent?.trim()).toContain('Switch bank');
	await userEvent.keyboard('{ArrowRight}');
	await expect.poll(() => openMenus()).toBe(2);
}

describe('Menu with a list in its panel', () => {
	beforeEach(async () => {
		// Keep the real cursor of an earlier file off the menu.
		await userEvent.hover(document.body, { position: { x: 0, y: 0 } });
	});

	afterEach(() => {
		document.querySelectorAll('[role="menu"], [role="dialog"]').forEach((m) => m.remove());
	});

	describe('Autocomplete in a submenu', () => {
		it('gives the focus to the search input when the submenu opens from the keyboard', async () => {
			const screen = await render(MenuEmbeddedListTest);
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement).toBe(searchInput());
		});

		it('gives the focus to the search input when the submenu opens from a click', async () => {
			const screen = await render(MenuEmbeddedListTest);
			await screen.getByRole('button', { name: 'Open Menu' }).click();
			await screen.getByRole('menuitem', { name: 'Switch bank' }).click();
			await expect.poll(() => openMenus()).toBe(2);
			await expect.poll(() => document.activeElement).toBe(searchInput());
		});

		it('filters the options with the typed text, not with the menu typeahead', async () => {
			const screen = await render(MenuEmbeddedListTest);
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement).toBe(searchInput());
			expect(visibleOptions()).toHaveLength(24);

			await userEvent.keyboard('pru');
			await expect.poll(() => searchInput()?.value).toBe('pru');
			await expect
				.poll(() => visibleOptions().map((o) => o.textContent?.trim()))
				.toEqual(['Prudential']);
		});

		it('moves through the options with the arrow keys from the input', async () => {
			const screen = await render(MenuEmbeddedListTest);
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement).toBe(searchInput());
			await userEvent.keyboard('pr');
			await expect.poll(() => visibleOptions()).toHaveLength(2);

			// The first match is highlighted as the text changes; ArrowDown goes to the next one.
			await userEvent.keyboard('{ArrowDown}');
			const active = searchInput()!.getAttribute('aria-activedescendant');
			expect(active && document.getElementById(active)?.textContent?.trim()).toBe('Prosperity');
			expect(document.activeElement).toBe(searchInput());
		});

		it('moves the caret with ArrowLeft in a filled input, and goes back from an empty one', async () => {
			const screen = await render(MenuEmbeddedListTest);
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement).toBe(searchInput());

			await userEvent.keyboard('pru');
			await userEvent.keyboard('{ArrowLeft}');
			expect(openMenus()).toBe(2);
			expect(searchInput()!.selectionStart).toBe(2);

			await userEvent.keyboard('{End}{Backspace}{Backspace}{Backspace}');
			await expect.poll(() => searchInput()?.value).toBe('');
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(() => openMenus()).toBe(1);
			await expect.poll(() => document.activeElement?.textContent?.trim()).toContain('Switch bank');
		});

		it('clears the text with the first Escape and closes the submenu with the next one', async () => {
			const screen = await render(MenuEmbeddedListTest);
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement).toBe(searchInput());

			await userEvent.keyboard('pru');
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => searchInput()?.value).toBe('');
			expect(openMenus()).toBe(2);

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => openMenus()).toBe(1);
			await expect.poll(() => document.activeElement?.textContent?.trim()).toContain('Switch bank');
		});

		it('closes the whole menu on a click on an option and returns the focus to the trigger', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { onChange });
			await screen.getByRole('button', { name: 'Open Menu' }).click();
			await screen.getByRole('menuitem', { name: 'Switch bank' }).click();
			await expect.poll(() => openMenus()).toBe(2);

			await screen.getByRole('option', { name: 'Prudential' }).click();
			expect(onChange).toHaveBeenCalledWith(['bank-7']);
			await expect.poll(() => openMenus()).toBe(0);
			await expect
				.poll(() => document.activeElement)
				.toBe(screen.getByRole('button', { name: 'Open Menu' }).element());
		});

		it('closes the whole menu on Enter and returns the focus to the trigger', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { onChange });
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement).toBe(searchInput());

			await userEvent.keyboard('pru');
			await expect.poll(() => visibleOptions()).toHaveLength(1);
			await userEvent.keyboard('{Enter}');
			expect(onChange).toHaveBeenCalledWith(['bank-7']);
			await expect.poll(() => openMenus()).toBe(0);
			const trigger = screen.getByRole('button', { name: 'Open Menu' }).element();
			await expect.poll(() => document.activeElement).toBe(trigger);
			await expect.poll(() => trigger.getAttribute('data-focus-visible')).toBe('true');
		});

		it('keeps the menu open on a pick with closeOnSelect={false}', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { onChange, closeOnSelect: false });
			await screen.getByRole('button', { name: 'Open Menu' }).click();
			await screen.getByRole('menuitem', { name: 'Switch bank' }).click();
			await expect.poll(() => openMenus()).toBe(2);

			await screen.getByRole('option', { name: 'Prudential' }).click();
			expect(onChange).toHaveBeenCalledWith(['bank-7']);
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(openMenus()).toBe(2);
		});

		it('keeps the menu open on a pick in a multiple selection', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { onChange, selectionMode: 'multiple' });
			await screen.getByRole('button', { name: 'Open Menu' }).click();
			await screen.getByRole('menuitem', { name: 'Switch bank' }).click();
			await expect.poll(() => openMenus()).toBe(2);

			await screen.getByRole('option', { name: 'Prudential' }).click();
			expect(onChange).toHaveBeenCalledWith(['bank-1', 'bank-7']);
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(openMenus()).toBe(2);
		});
	});

	describe('Autocomplete in the root panel', () => {
		it('gives the focus to the search input and closes the menu on a pick', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { layout: 'root', onChange });
			const trigger = screen.getByRole('button', { name: 'Open Menu' });
			await trigger.click();
			await expect.poll(() => openMenus()).toBe(1);
			await expect.poll(() => document.activeElement).toBe(searchInput());

			// ArrowLeft in the root panel has no level to go back to: it stays with the caret.
			await userEvent.keyboard('pru{ArrowLeft}');
			expect(openMenus()).toBe(1);

			await userEvent.keyboard('{Enter}');
			expect(onChange).toHaveBeenCalledWith(['bank-7']);
			await expect.poll(() => openMenus()).toBe(0);
			await expect.poll(() => document.activeElement).toBe(trigger.element());
		});
	});

	describe('ListBox in a submenu', () => {
		it('gives the focus to the selected option and closes the menu on Enter', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { layout: 'listbox', onChange });
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('option');

			await userEvent.keyboard('{ArrowDown}');
			await userEvent.keyboard('{Enter}');
			expect(onChange).toHaveBeenCalledWith(['bank-2']);
			await expect.poll(() => openMenus()).toBe(0);
			await expect
				.poll(() => document.activeElement)
				.toBe(screen.getByRole('button', { name: 'Open Menu' }).element());
		});

		it('goes back to the parent menu with ArrowLeft', async () => {
			const screen = await render(MenuEmbeddedListTest, { layout: 'listbox' });
			await openSubmenuWithKeyboard(screen);
			await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('option');
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(() => openMenus()).toBe(1);
		});
	});

	describe('Select in a submenu', () => {
		it('keeps the menu open when the select picks a value: the field closes only its own list', async () => {
			const screen = await render(MenuEmbeddedListTest, { layout: 'select' });
			await screen.getByRole('button', { name: 'Open Menu' }).click();
			await screen.getByRole('menuitem', { name: 'Switch bank' }).click();
			await expect.poll(() => openMenus()).toBe(2);

			const selectTrigger = submenu()!.querySelector('button') as HTMLElement;
			await userEvent.click(selectTrigger);
			await screen.getByRole('option', { name: 'Bank 3' }).click();
			await expect.poll(() => selectTrigger.textContent?.trim()).toContain('Bank 3');
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(openMenus()).toBe(2);
		});
	});

	describe('Autocomplete in a Popover', () => {
		it('gives the focus to the search input, and a pick leaves the popover open', async () => {
			const onChange = vi.fn();
			const screen = await render(MenuEmbeddedListTest, { layout: 'popover', onChange });
			await screen.getByRole('button', { name: 'Open Popover' }).click();
			await expect.poll(() => document.activeElement).toBe(searchInput());
			await screen.getByRole('option', { name: 'Prudential' }).click();
			expect(onChange).toHaveBeenCalledWith(['bank-7']);
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(document.querySelector('[role="dialog"][data-state="open"]')).not.toBeNull();
		});
	});
});
