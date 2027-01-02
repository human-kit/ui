import { describe, it, expect, afterEach, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuActionSheetTest from './menu-action-sheet-test.svelte';

const sheet = () => document.querySelector<HTMLElement>('[data-drawer-content][data-state="open"]');
const rootMenu = () => sheet()?.querySelector<HTMLElement>('[role="menu"]') ?? null;
const openMenus = () => document.querySelectorAll('[role="menu"][data-state="open"]').length;
const highlighted = () =>
	document.querySelector('[role="menuitem"][data-highlighted]')?.textContent?.trim();
const frames = () =>
	new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

async function openSheet(screen: Awaited<ReturnType<typeof render>>, how: 'pointer' | 'keyboard') {
	const trigger = screen.getByRole('button', { name: 'Actions' });
	// Read now: while the sheet is open the page is inert and the locator finds nothing.
	const element = trigger.element() as HTMLElement;
	if (how === 'pointer') {
		await trigger.click();
	} else {
		element.focus();
		await userEvent.keyboard('{ArrowDown}');
	}
	await expect.poll(rootMenu).toBeTruthy();
	await expect.poll(() => rootMenu()?.contains(document.activeElement)).toBe(true);
	return element;
}

describe('Menu.Content with positioning={false} in a Drawer', () => {
	afterEach(() => {
		document.querySelectorAll('[data-drawer-content], [data-drawer-overlay]').forEach((node) => {
			node.remove();
		});
		document.querySelectorAll('[role="menu"]').forEach((node) => node.remove());
	});

	it('renders in the drawer, with no position style and no portal', async () => {
		const screen = await render(MenuActionSheetTest);
		await openSheet(screen, 'pointer');

		const menu = rootMenu()!;
		expect(menu.parentElement?.closest('[data-drawer-content]')).toBe(sheet());
		expect(menu.style.position).toBe('');
		expect(menu.style.top).toBe('');
		expect(menu.style.left).toBe('');
		expect(menu.style.zIndex).toBe('');
		expect(menu.hasAttribute('data-placement')).toBe(false);
		expect(document.body.style.overflow).toBe('hidden');
	});

	it('keeps the focus that a pointer open placed: the drawer trap does not move it', async () => {
		const screen = await render(MenuActionSheetTest);
		await openSheet(screen, 'pointer');

		await frames();
		await frames();
		expect(rootMenu()?.contains(document.activeElement)).toBe(true);
	});

	it('keeps the focus that the menu placed: the drawer trap does not move it', async () => {
		const screen = await render(MenuActionSheetTest);
		await openSheet(screen, 'keyboard');

		await expect.poll(highlighted).toBe('Share');
		await frames();
		await frames();
		expect(document.activeElement?.textContent?.trim()).toBe('Share');
	});

	it('shares one focus trap: Tab goes to a control of the drawer and the menu stays open', async () => {
		const screen = await render(MenuActionSheetTest);
		await openSheet(screen, 'keyboard');
		await expect.poll(highlighted).toBe('Share');

		await userEvent.keyboard('{Tab}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Help');
		expect(openMenus()).toBe(1);

		// The trap of the drawer keeps the focus in it.
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		await expect.poll(() => sheet()?.contains(document.activeElement)).toBe(true);
		expect(openMenus()).toBe(1);
	});

	it('keeps the arrow keys, the typeahead and the submenu', async () => {
		const screen = await render(MenuActionSheetTest);
		await openSheet(screen, 'keyboard');
		await expect.poll(highlighted).toBe('Share');

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(highlighted).toBe('Copy link');
		await userEvent.keyboard('m');
		await expect.poll(highlighted).toBe('Move to');

		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(openMenus).toBe(2);
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Archive');

		// Escape closes the submenu only.
		await userEvent.keyboard('{Escape}');
		await expect.poll(openMenus).toBe(1);
		expect(sheet()).toBeTruthy();
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Move to');
	});

	it('closes the menu and the drawer on Escape, and returns the focus to the trigger', async () => {
		const screen = await render(MenuActionSheetTest);
		const trigger = await openSheet(screen, 'keyboard');

		await userEvent.keyboard('{Escape}');

		await expect.poll(sheet).toBeNull();
		await expect.poll(openMenus).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('closes the menu and the drawer on an item, and returns the focus to the trigger', async () => {
		const onAction = vi.fn();
		const screen = await render(MenuActionSheetTest, { onAction });
		const trigger = await openSheet(screen, 'pointer');

		await screen.getByRole('menuitem', { name: 'Copy link' }).click();

		expect(onAction).toHaveBeenCalledWith('copy');
		await expect.poll(sheet).toBeNull();
		await expect.poll(openMenus).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('stays open after a press in the drawer outside the menu', async () => {
		const screen = await render(MenuActionSheetTest);
		await openSheet(screen, 'pointer');

		await screen.getByRole('heading', { name: 'Photo actions' }).click();
		await frames();

		expect(sheet()).toBeTruthy();
		expect(openMenus()).toBe(1);
	});

	it('closes the menu and the drawer after a press outside the drawer', async () => {
		const screen = await render(MenuActionSheetTest);
		const trigger = await openSheet(screen, 'pointer');

		await userEvent.click(document.body, { position: { x: 5, y: 5 } });

		await expect.poll(sheet).toBeNull();
		await expect.poll(openMenus).toBe(0);
		await expect.poll(() => document.activeElement).toBe(trigger);
	});
});
