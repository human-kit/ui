import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SearchableSubmenu from './searchable-submenu.svelte';
// The styles of the site: the panels open and close through their Tailwind classes.
import '../../../app.css';

// The demo of the docs page, driven as a user does: the submenu opens with the focus in the
// search input, the typed text filters the banks, and a pick closes the whole menu.

function openMenus() {
	return document.querySelectorAll('[role="menu"][data-state="open"]').length;
}

function searchInput() {
	return document.querySelector('input[aria-label="Search banks"]') as HTMLInputElement | null;
}

function visibleOptions() {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'))
		.filter((option) => option.getClientRects().length > 0)
		.map((option) => option.textContent?.trim());
}

describe('Menu demo: searchable submenu', () => {
	afterEach(() => {
		document.querySelectorAll('[role="menu"]').forEach((menu) => menu.remove());
	});

	it('focuses the search, filters with the typed text and closes on Enter', async () => {
		const screen = await render(SearchableSubmenu);
		const trigger = screen.getByRole('button', { name: 'Account' });
		(trigger.element() as HTMLElement).focus();

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => openMenus()).toBe(1);
		await userEvent.keyboard('{ArrowDown}{ArrowRight}');
		await expect.poll(() => openMenus()).toBe(2);
		await expect.poll(() => document.activeElement).toBe(searchInput());

		await userEvent.keyboard('pru');
		await expect.poll(() => visibleOptions()).toEqual(['Prudential Savings']);

		await userEvent.keyboard('{Enter}');
		await expect.poll(() => openMenus()).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger.element());
		await expect.element(screen.getByText('Bank: Prudential Savings')).toBeInTheDocument();
	});

	it('closes the whole menu on a click on a bank', async () => {
		const screen = await render(SearchableSubmenu);
		await screen.getByRole('button', { name: 'Account' }).click();
		await screen.getByRole('menuitem', { name: 'Switch bank' }).click();
		await expect.poll(() => document.activeElement).toBe(searchInput());

		await screen.getByRole('option', { name: 'Harbor Savings' }).click();
		await expect.poll(() => openMenus()).toBe(0);
		await expect.element(screen.getByText('Bank: Harbor Savings')).toBeInTheDocument();
	});
});
