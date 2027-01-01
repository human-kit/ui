import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from './axe.js';
import DialogHarness from '../dialog/root/dialog-test.svelte';
import DrawerHarness from '../drawer/root/drawer-test.svelte';
import MenuHarness from '../menu/root/menu-test.svelte';
import PopoverHarness from '../popover/root/popover-test.svelte';
import TooltipHarness from '../tooltip/root/tooltip-test.svelte';

const wait = (ms = 150) => new Promise((resolve) => setTimeout(resolve, ms));
const query = (selector: string) => document.querySelector<HTMLElement>(selector);

afterEach(() => {
	document.querySelectorAll('[inert]').forEach((element) => element.removeAttribute('inert'));
});

describe('dialog', () => {
	const open = async (props: Record<string, unknown> = {}) => {
		const screen = await render(DialogHarness, props);
		await screen.getByRole('button', { name: 'Open Dialog' }).click();
		await expect.poll(() => query('[role="dialog"]')).toBeTruthy();
		return screen;
	};

	it('has no axe violation when open', async () => {
		await open();
		expect(await axeViolations()).toBe('');
	});

	it('names the dialog from its title and description', async () => {
		await open();
		const dialog = query('[role="dialog"]')!;
		expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe(
			'Dialog Title'
		);
		expect(
			document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent
		).toContain('Dialog content');
	});

	it.each([
		['Escape', true, '{Escape}', true],
		['Escape when it is refused', false, '{Escape}', false]
	])('%s', async (_name, shouldCloseOnEscape, keys, closes) => {
		await open({ shouldCloseOnEscape });
		await userEvent.keyboard(keys);
		await wait();
		expect(query('[role="dialog"]') === null).toBe(closes);
	});

	it.each([
		['closes on a click on the overlay', true, true],
		['stays open on a click on the overlay when it is refused', false, false]
	])('%s', async (_name, shouldCloseOnInteractOutside, closes) => {
		await open({ shouldCloseOnInteractOutside });
		const overlay = query('[data-testid="dialog-overlay"]')!;
		overlay.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		overlay.click();
		await wait();
		expect(query('[role="dialog"]') === null).toBe(closes);
	});

	it('closes with its close button and gives the focus back to the trigger', async () => {
		const screen = await open();
		await screen.getByRole('button', { name: 'Dismiss' }).click();
		await expect.poll(() => query('[role="dialog"]')).toBeNull();
		await expect
			.poll(
				() =>
					document.activeElement === screen.getByRole('button', { name: 'Open Dialog' }).element()
			)
			.toBe(true);
	});

	it('keeps the focus inside while it is open', async () => {
		await open();
		for (let index = 0; index < 6; index++) await userEvent.keyboard('{Tab}');
		expect(document.activeElement?.closest('[role="dialog"]')).toBeTruthy();
		for (let index = 0; index < 6; index++) await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(document.activeElement?.closest('[role="dialog"]')).toBeTruthy();
	});

	it('locks the scroll of the page while it is open and frees it after', async () => {
		const screen = await open();
		expect(getComputedStyle(document.body).overflow).toBe('hidden');
		await screen.getByRole('button', { name: 'Dismiss' }).click();
		await expect.poll(() => getComputedStyle(document.body).overflow).not.toBe('hidden');
	});

	it('starts open with defaultOpen and reports changes', async () => {
		const onOpenChange = vi.fn();
		const screen = await render(DialogHarness, { defaultOpen: true, onOpenChange });
		await expect.poll(() => query('[role="dialog"]')).toBeTruthy();
		await screen.getByRole('button', { name: 'Dismiss' }).click();
		await expect.poll(() => onOpenChange).toHaveBeenLastCalledWith(false);
	});

	it('lets the owner refuse to close in the controlled mode', async () => {
		const onOpenChange = vi.fn();
		const screen = await render(DialogHarness, { open: true, controlledOpen: true, onOpenChange });
		await expect.poll(() => query('[role="dialog"]')).toBeTruthy();
		await screen.getByRole('button', { name: 'Dismiss' }).click();
		await expect.poll(() => onOpenChange).toHaveBeenCalledWith(false);
		expect(query('[role="dialog"]')).toBeTruthy();
	});
});

describe('drawer', () => {
	const open = async (props: Record<string, unknown> = {}) => {
		const screen = await render(DrawerHarness, props);
		await screen.getByRole('button', { name: 'Open Drawer' }).click();
		await expect.poll(() => query('[data-testid="drawer-content"]')).toBeTruthy();
		return screen;
	};

	it.each(['bottom', 'top', 'left', 'right'] as const)(
		'has no axe violation on the %s side',
		async (side) => {
			await open({ side });
			expect(await axeViolations()).toBe('');
		}
	);

	it.each([
		['Escape closes it', {}, true],
		['Escape does nothing when it is refused', { shouldCloseOnEscape: false }, false]
	])('%s', async (_name, props, closes) => {
		await open(props);
		await userEvent.keyboard('{Escape}');
		await wait(300);
		expect(query('[data-testid="drawer-content"]') === null).toBe(closes);
	});

	it('closes with its close button and gives the focus back to the trigger', async () => {
		const screen = await open();
		await screen.getByRole('button', { name: 'Close' }).click();
		await expect.poll(() => query('[data-testid="drawer-content"]'), { timeout: 3000 }).toBeNull();
		await expect
			.poll(
				() =>
					document.activeElement === screen.getByRole('button', { name: 'Open Drawer' }).element()
			)
			.toBe(true);
	});

	it('reports open and close', async () => {
		const onOpenChange = vi.fn();
		const screen = await open({ onOpenChange });
		expect(onOpenChange).toHaveBeenCalledWith(true);
		await screen.getByRole('button', { name: 'Close' }).click();
		await expect.poll(() => onOpenChange).toHaveBeenLastCalledWith(false);
	});
});

describe('popover', () => {
	const open = async (props: Record<string, unknown> = {}) => {
		const screen = await render(PopoverHarness, props);
		const trigger = screen.getByRole('button', { name: 'Open Popover' });
		await trigger.click();
		await expect.poll(() => query('.popover-content')).toBeTruthy();
		return { screen, trigger };
	};

	it.each([
		['modal', {}],
		['non modal', { nonModal: true }]
	])('has no axe violation when open and %s', async (_name, props) => {
		await open(props);
		// The harness gives the panel no name: the app owns it. Nothing else may be reported.
		const violations = await axeViolations();
		expect(violations.replace(/aria-dialog-name:[^\n]*\n\s+\.popover-content/, '').trim()).toBe('');
	});

	it('marks the trigger as expanded while open', async () => {
		await open();
		// A modal popover hides the page from assistive technology, so the trigger is read by text.
		const trigger = [...document.querySelectorAll('button')].find(
			(button) => button.textContent?.trim() === 'Open Popover'
		)!;
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => trigger.getAttribute('aria-expanded')).toBe('false');
	});

	it.each([
		['Escape', {}, true],
		['Escape when it is refused', { shouldCloseOnEscape: false }, false]
	])('%s', async (_name, props, closes) => {
		await open(props);
		await userEvent.keyboard('{Escape}');
		await wait(300);
		expect(query('.popover-content') === null).toBe(closes);
	});

	it.each([
		['a click outside closes a non modal popover', { nonModal: true }, true],
		[
			'a click outside does nothing when it is refused',
			{ nonModal: true, shouldCloseOnInteractOutside: false },
			false
		]
	])('%s', async (_name, props, closes) => {
		await open(props);
		document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await wait(300);
		expect(query('.popover-content') === null).toBe(closes);
	});

	it('gives the focus back to the trigger after Escape', async () => {
		const { trigger } = await open();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.activeElement === trigger.element()).toBe(true);
	});

	it('reports every change and lets the owner refuse in the controlled mode', async () => {
		const onOpenChange = vi.fn();
		await render(PopoverHarness, { open: true, controlledOpen: true, onOpenChange });
		await expect.poll(() => query('.popover-content')).toBeTruthy();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => onOpenChange).toHaveBeenCalled();
		expect(query('.popover-content')).toBeTruthy();
	});
});

describe('menu', () => {
	const open = async (props: Record<string, unknown> = {}) => {
		const screen = await render(MenuHarness, props);
		await screen.getByRole('button', { name: 'Open Menu' }).click();
		await expect.poll(() => query('[role="menu"]')).toBeTruthy();
		return screen;
	};
	const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];

	it.each([
		['default', {}],
		['with a submenu', { withSubmenu: true }]
	])('has no axe violation when open: %s', async (_name, props) => {
		await open(props);
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['ArrowDown', '{ArrowDown}', 'Copy link'],
		['ArrowUp', '{ArrowUp}', 'Delete'],
		['End', '{End}', 'Delete'],
		['Home', '{Home}', 'Edit']
	])('%s moves the focus and skips a disabled item', async (_name, keys, expected) => {
		await open();
		items()[0].focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(expected);
	});

	it.each([
		['wraps at the end when it loops', true, 'Edit'],
		['stays at the end when it does not loop', false, 'Delete']
	])('%s', async (_name, loop, expected) => {
		await open({ loop });
		items().at(-1)!.focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(expected);
	});

	it.each([
		['typeahead on', true, 'Delete'],
		['typeahead off', false, 'Edit']
	])('moves to a typed letter with %s', async (_name, typeahead, expected) => {
		await open({ typeahead });
		items()[0].focus();
		await userEvent.keyboard('r');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(expected);
	});

	it.each([
		['closes after an action', true, true],
		['stays open after an action when it is asked to', false, false]
	])('%s', async (_name, closeOnSelect, closes) => {
		const onAction = vi.fn();
		await open({ closeOnSelect, onAction });
		items()[0].click();
		await expect.poll(() => onAction).toHaveBeenCalledWith('edit');
		await wait(250);
		expect(query('[role="menu"]') === null).toBe(closes);
	});

	it('does not run a disabled item', async () => {
		const onAction = vi.fn();
		await open({ onAction });
		items()[1].click();
		await wait();
		expect(onAction).not.toHaveBeenCalled();
		expect(items()[1].getAttribute('aria-disabled')).toBe('true');
	});

	it('closes on Escape and gives the focus back to the trigger', async () => {
		const screen = await open();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => query('[role="menu"]')).toBeNull();
		await expect
			.poll(
				() => document.activeElement === screen.getByRole('button', { name: 'Open Menu' }).element()
			)
			.toBe(true);
	});

	it('opens a submenu with the right arrow and closes it with the left arrow', async () => {
		await open({ withSubmenu: true });
		const trigger = page.getByText('More actions').element() as HTMLElement;
		trigger.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.querySelectorAll('[role="menu"]').length).toBe(2);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.querySelectorAll('[role="menu"]').length).toBe(1);
	});
});

describe('tooltip', () => {
	it('has no axe violation when open', async () => {
		await render(TooltipHarness, { defaultOpen: true });
		await expect.poll(() => query('[role="tooltip"]')).toBeTruthy();
		expect(await axeViolations()).toBe('');
	});

	it.each([
		['hover', async () => page.getByTestId('trigger').hover()],
		['keyboard focus', async () => (await userEvent.tab(), undefined)]
	])('opens on %s', async (_name, act) => {
		await render(TooltipHarness, { delay: 0 });
		await act();
		await expect.poll(() => query('[role="tooltip"]'), { timeout: 3000 }).toBeTruthy();
	});

	it('describes the trigger while it is open', async () => {
		await render(TooltipHarness, { defaultOpen: true });
		await expect.poll(() => query('[role="tooltip"]')).toBeTruthy();
		const trigger = page.getByTestId('trigger').element();
		expect(trigger.getAttribute('aria-describedby')).toBe(query('[role="tooltip"]')!.id);
	});

	it('closes on Escape', async () => {
		await render(TooltipHarness, { delay: 0, closeDelay: 0 });
		// The tooltip listens for Escape while its trigger holds the focus.
		await userEvent.tab();
		await expect.poll(() => query('[role="tooltip"]'), { timeout: 3000 }).toBeTruthy();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => query('[role="tooltip"]'), { timeout: 3000 }).toBeNull();
	});

	it('does not open when it is disabled', async () => {
		await render(TooltipHarness, { disabled: true, delay: 0 });
		await page.getByTestId('trigger').hover();
		await wait(400);
		expect(query('[role="tooltip"]')).toBeNull();
	});

	it.each(['top', 'bottom', 'right'] as const)(
		'places itself on the %s side',
		async (placement) => {
			// Room above the trigger. Without it, a tooltip at the top goes to the bottom, and the
			// attribute has the asked side only until the first position.
			document.body.style.paddingTop = '100px';
			try {
				await render(TooltipHarness, { defaultOpen: true, placement });
				await expect
					.poll(() => query('[role="tooltip"]')?.getAttribute('data-placement'))
					.toBe(placement);
			} finally {
				document.body.style.paddingTop = '';
			}
		}
	);

	it('reports its changes and follows the owner in the controlled mode', async () => {
		const onOpenChange = vi.fn();
		const screen = await render(TooltipHarness, { open: true, controlledOpen: true, onOpenChange });
		await expect.poll(() => query('[role="tooltip"]')).toBeTruthy();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => onOpenChange).toHaveBeenCalled();
		await screen.rerender({ open: false, controlledOpen: true, onOpenChange });
		await expect.poll(() => query('[role="tooltip"]'), { timeout: 3000 }).toBeNull();
	});
});
