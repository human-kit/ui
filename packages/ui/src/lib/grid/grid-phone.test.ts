import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Menus from './grid-menu-test.svelte';
import Sided from './grid-side-bar-test.svelte';
import type { SideBarState } from './side-bar/index.js';

type Side = { value: SideBarState | undefined; set(next: SideBarState): void };
const side = () => (window as unknown as { sided: () => Side }).sided();
const sheet = () => document.querySelector<HTMLElement>('.hkg-sheet[data-state="open"]');
const title = () => sheet()?.querySelector('.hkg-title')?.textContent;
const button = (name: string, of: ParentNode = document) =>
	[...of.querySelectorAll<HTMLElement>('button')].find(
		(b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === name
	)!;
const item = (id: string) => document.querySelector<HTMLElement>(`.hkg-sheet [data-item="${id}"]`)!;
const tab = (id: string) => document.querySelector<HTMLElement>(`.hkg-sb-tab[data-panel="${id}"]`)!;
const ready = () =>
	expect.poll(() => document.querySelector('[data-grid-body] [role="row"]')).not.toBeNull();

beforeEach(() => page.viewport(390, 760));
afterEach(() => page.viewport(1100, 800));

describe('the panels of a grid on a phone', () => {
	it('shows a menu in a sheet, and the items of a submenu in the same sheet', async () => {
		render(Menus);
		await ready();
		await userEvent.click(document.querySelector('[data-column="client"] > .hkg-mb')!, {
			force: true
		});
		await expect.poll(title).toBe('Menu of Client');
		// No item looks pressed before a touch.
		expect(document.querySelector('.hkg-item[data-highlighted]')).toBeNull();
		await userEvent.click(item('pin'));
		await expect.poll(title).toBe('Pin column');
		expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
		await userEvent.click(button('Back', sheet()!));
		await expect.poll(title).toBe('Menu of Client');
		expect(await axeViolations()).toBe('');
		await userEvent.click(item('pin'));
		await userEvent.click(item('pin-right'));
		await expect.poll(sheet).toBeNull();
		await vi.waitFor(() =>
			expect(
				document
					.querySelector('[data-grid-header] [data-column="client"]')!
					.getAttribute('data-pinned')
			).toBe('right')
		);
	});

	it('shows a panel of the side bar in a sheet, and gives the focus back to its tab', async () => {
		render(Sided, { log: [], narrow: true } as never);
		await ready();
		await userEvent.click(tab('columns'));
		await expect.poll(title).toBe('Columns');
		// The content is there with the sheet: it does not grow after its motion.
		expect(sheet()!.querySelector('.hkg-column')).not.toBeNull();
		expect(document.querySelector('.hkg-sb-panel')).toBeNull();
		await userEvent.click(button('Done', sheet()!));
		await expect.poll(sheet).toBeNull();
		await expect.poll(() => document.activeElement).toBe(tab('columns'));
		expect(side().value?.open).toBeNull();
	});

	it('does not open a sheet at the start, and the application can open one later', async () => {
		render(Sided, { log: [], narrow: true, saved: { open: 'columns' } } as never);
		await ready();
		await new Promise((done) => setTimeout(done, 200));
		expect(sheet()).toBeNull();
		expect(tab('columns').getAttribute('aria-expanded')).toBe('false');
		side().set({ open: 'notes' });
		await expect.poll(title).toBe('Notes');
	});
});
