import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { GridApi } from './index.js';
import Menus from './grid-menu-test.svelte';

type Handle = {
	grid: GridApi<{ id: number; client: string; total: number; country: string }>;
	order: string[];
	pins: Record<string, string | null>;
	log: string[];
};
const handle = () => (window as unknown as { menuTest: Handle }).menuTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	await frame();
};
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;
const columns = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-header] [role=columnheader]')]
		.filter((c) => c.offsetParent)
		.sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
		.map((c) => c.dataset.column);
const cell = (column: string, row = 0) =>
	[...document.querySelectorAll<HTMLElement>(`[data-grid-body] [data-column="${column}"]`)].sort(
		(a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y
	)[row];
const menu = () => document.querySelector<HTMLElement>('[role=menu]');
const items = () =>
	[...menu()!.querySelectorAll<HTMLElement>('[role^=menuitem]')].map((i) =>
		i.querySelector('.hkg-grow')!.textContent!.trim()
	);
const item = (id: string) =>
	document.querySelector<HTMLElement>(`[role=menu] [data-item="${id}"]`)!;
const opened = async () => {
	await vi.waitFor(() => expect(menu()).toBeTruthy());
	await settle();
};
const closed = async () => {
	await vi.waitFor(() => expect(menu()).toBeNull());
	await settle();
};
const rightClick = async (element: HTMLElement) => {
	await userEvent.click(element, { button: 'right' });
	await opened();
};
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(1100, 800);
	render(Menus, props);
	await settle();
}
afterEach(() => document.querySelectorAll('[data-grid-panels]').forEach((e) => e.remove()));

describe('Grid menus: the menu of a column', () => {
	it('opens from its button, with the items of the column and of the application', async () => {
		await mount();
		await userEvent.click(header('total').querySelector('.hkg-mb')!);
		await opened();
		expect(menu()!.getAttribute('aria-label')).toBe('Menu of Total');
		expect(items()).toEqual([
			'Sort ascending',
			'Sort descending',
			'Filter…',
			'Filter builder…',
			'Group by Total',
			'Pin column',
			'Hide column',
			'Size all columns',
			'Choose columns…',
			'Reset',
			'Mine'
		]);
		expect(await axeViolations()).toBe('');
		await userEvent.click(item('mine'));
		await closed();
		expect(handle().log).toEqual(['total']);
		expect(document.activeElement).toBe(header('total'));
	});

	it('lets a press mark no text of a sortable title or of an item', async () => {
		await mount();
		// The prefixed property: some browsers ignore `user-select`.
		expect(getComputedStyle(header('client')).webkitUserSelect).toBe('none');
		await rightClick(header('client'));
		expect(getComputedStyle(item('sort-descending')!).webkitUserSelect).toBe('none');
	});

	it('sorts, adds a second key and clears it', async () => {
		await mount();
		await rightClick(header('country'));
		// A column that is not sortable has no sort items.
		expect(items()).not.toContain('Sort ascending');
		await userEvent.keyboard('{Escape}');
		await closed();
		await rightClick(header('client'));
		await userEvent.click(item('sort-descending'));
		await closed();
		expect(handle().grid.sort).toEqual({ column: 'client', direction: 'descending' });
		await rightClick(header('total'));
		await userEvent.click(item('sort-add'));
		await closed();
		expect(handle().grid.sorting!.descriptors.map((d) => d.column)).toEqual(['client', 'total']);
		await rightClick(header('total'));
		await userEvent.click(item('sort-clear'));
		await closed();
		expect(handle().grid.sorting!.descriptors.map((d) => d.column)).toEqual(['client']);
	});

	it('pins, hides and resets', async () => {
		await mount();
		await rightClick(header('country'));
		await userEvent.click(item('pin'));
		await vi.waitFor(() => expect(item('pin-left')).toBeTruthy());
		await userEvent.click(item('pin-left'));
		await closed();
		expect(columns()).toEqual(['country', 'client', 'total']);
		expect(header('country').getAttribute('data-pinned')).toBe('left');
		expect(handle().pins).toEqual({ country: 'left' });
		await rightClick(header('total'));
		await userEvent.click(item('hide'));
		await closed();
		expect(columns()).toEqual(['country', 'client']);
		await rightClick(header('client'));
		await userEvent.click(item('reset'));
		await closed();
		expect(columns()).toEqual(['client', 'total', 'country']);
		expect(header('country').hasAttribute('data-pinned')).toBe(false);
	});

	it('opens the filter and groups by the column', async () => {
		await mount();
		await rightClick(header('country'));
		await userEvent.click(item('filter'));
		await vi.waitFor(() => expect(document.querySelector('.hkg-panel')).toBeTruthy(), {
			timeout: 10_000
		});
		await userEvent.keyboard('{Escape}');
		await settle();
		await rightClick(header('country'));
		await userEvent.click(item('group'));
		await closed();
		expect(handle().grid.expansion!.groupBy).toEqual(['country']);
	});

	it('opens with the keyboard, and gives the focus back with Escape', async () => {
		await mount();
		for (const keys of ['{Shift>}{F10}{/Shift}', '{Alt>}{ArrowDown}{/Alt}', '{ContextMenu}']) {
			handle().grid.focus(-1, 'client');
			await userEvent.keyboard(keys);
			await opened();
			expect(document.activeElement!.getAttribute('role')).toBe('menuitem');
			await userEvent.keyboard('{Escape}');
			await closed();
			expect(document.activeElement).toBe(header('client'));
		}
	});
});

describe('Grid menus: the menu of a cell', () => {
	it('opens on right click and with the keys, with the items of the application', async () => {
		await mount();
		await rightClick(cell('total', 1));
		expect(items()).toEqual(['Copy', 'Paste', 'Expand all', 'Collapse all', 'Open Grace']);
		await userEvent.click(item('open'));
		await closed();
		expect(handle().log).toEqual(['10']);
		expect(document.activeElement).toBe(cell('total', 1));
		await userEvent.keyboard('{ArrowLeft}{Shift>}{F10}{/Shift}');
		await opened();
		expect(items()).toContain('Edit');
		await userEvent.click(item('edit'));
		await vi.waitFor(() => expect(document.querySelector('[data-grid-body] input')).toBeTruthy());
	});

	it('copies the cell', async () => {
		await mount();
		const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
		await rightClick(cell('client', 2));
		await userEvent.click(item('copy'));
		await closed();
		expect(write).toHaveBeenCalledExactlyOnceWith('Linus');
		write.mockRestore();
	});

	it('leaves the menu of the browser in a text field', async () => {
		await mount();
		handle().grid.focus(0, 'client');
		await userEvent.keyboard('{Enter}');
		await settle();
		const input = document.querySelector<HTMLInputElement>('[data-grid-body] input')!;
		const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
		input.dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
	});
});

describe('Grid menus: the column chooser', () => {
	const panel = () => document.querySelector<HTMLElement>('.hkg-panel')!;
	const rows = () =>
		[...panel().querySelectorAll<HTMLElement>('.hkg-column:not(.hkg-gone) .hkg-column-name')].map(
			(s) => s.textContent
		);
	const box = (name: string) =>
		[...panel().querySelectorAll('label')]
			.find((l) => l.textContent!.trim() === name)!
			.querySelector<HTMLElement>('[role=checkbox]')!;

	it('follows the order and the pins that the application changes', async () => {
		await mount();
		const app = (window as unknown as { menuTest: { order: unknown; pins: unknown } }).menuTest;
		app.order = ['country', 'client', 'total'];
		app.pins = { client: 'right' };
		await settle();
		expect(columns()).toEqual(['country', 'total', 'client']);
		expect(header('client').hasAttribute('data-pinned')).toBe(true);
		app.order = undefined;
		app.pins = undefined;
		await settle();
		expect(columns()).toEqual(['client', 'total', 'country']);
		expect(header('client').hasAttribute('data-pinned')).toBe(false);
	});

	it('shows, hides, searches and resets', async () => {
		await mount();
		handle().grid.menus!.openChooser();
		await vi.waitFor(() => expect(panel()).toBeTruthy(), { timeout: 10_000 });
		await settle();
		expect(rows()).toEqual(['Client', 'Total', 'Country']);
		await userEvent.click(box('Total'));
		await settle();
		expect(columns()).toEqual(['client', 'country']);
		await userEvent.fill(panel().querySelector('input[type=search]')!, 'coun');
		expect(rows()).toEqual(['Country']);
		await userEvent.fill(panel().querySelector('input[type=search]')!, '');
		await userEvent.click(panel().querySelector('[role=checkbox]')!);
		await settle();
		expect(columns()).toEqual(['client', 'total', 'country']);
		expect(await axeViolations()).toBe('');
	});

	it('moves a column with the keys, also to the pinned part', async () => {
		await mount();
		handle().grid.menus!.openChooser();
		await vi.waitFor(() => expect(panel()).toBeTruthy(), { timeout: 10_000 });
		await settle();
		const handleOf = (name: string) =>
			[...panel().querySelectorAll<HTMLElement>('.hkg-column')]
				.find((c) => c.textContent!.includes(name))!
				.querySelector<HTMLElement>('.hkg-handle')!;
		handleOf('Country').focus();
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{ArrowUp}{ArrowUp} ');
		await settle();
		expect(rows()).toEqual(['Country', 'Client', 'Total']);
		expect(columns()).toEqual(['country', 'client', 'total']);
		expect(handle().order).toEqual(['country', 'client', 'total']);
	});

	it('has Spanish texts', async () => {
		await mount({ locale: 'es-CL' });
		await rightClick(header('client'));
		expect(items()).toContain('Ocultar columna');
	});
});

describe('Grid menus: touch', () => {
	it('opens the menu with a long press', async () => {
		await mount();
		const target = cell('client', 1);
		const at = target.getBoundingClientRect();
		const point = {
			bubbles: true,
			pointerType: 'touch',
			pointerId: 7,
			isPrimary: true,
			button: 0,
			clientX: at.x + 10,
			clientY: at.y + 10
		};
		target.dispatchEvent(new PointerEvent('pointerdown', point));
		await new Promise((r) => setTimeout(r, 650));
		window.dispatchEvent(new PointerEvent('pointerup', point));
		await opened();
		expect(items()).toContain('Open Grace');
	});

	it('gives no menu to a column with `menu: false`', async () => {
		await render(Menus, { actions: true });
		const head = (id: string) =>
			document.querySelector<HTMLElement>(`[role="columnheader"][data-column="${id}"]`)!;
		await expect.poll(() => head('client').querySelector('.hkg-mb')).toBeTruthy();
		expect(head('actions').querySelector('.hkg-mb')).toBeNull();
	});
});
