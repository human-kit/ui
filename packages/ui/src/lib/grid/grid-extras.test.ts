import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Extras from './grid-extras-test.svelte';

type Grid = {
	focus(i: number, column: string): void;
	notes?: { edit(row: number, column: string): boolean };
	print?(): void;
	setColumnWidth(id: string, width: number): void;
};
type Handle = {
	grid: Grid;
	other: Grid;
	notes: { row: number; column: string; text: string }[];
	retries: number;
	state(next: { loading?: boolean; error?: boolean; rows?: number }): void;
};
const handle = () => (window as unknown as { extrasTest: Handle }).extrasTest;
const settle = () => new Promise((r) => setTimeout(r, 120));
const cell = (label: string, row: number, column: string) =>
	[...document.querySelectorAll(`[aria-label="${label}"] [data-grid-body]>.hkg-r`)]
		.find((r) => r.getAttribute('aria-rowindex') === String(row + 2))!
		.querySelector<HTMLElement>(`[data-column="${column}"]`)!;
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(900, 800);
	render(Extras, props);
	await settle();
}

describe('Grid tooltips, notes and printing', () => {
	it('shows the full text of a cell that is cut, and nothing for one that fits', async () => {
		await mount();
		await userEvent.hover(cell('People', 1, 'bio'));
		await vi.waitFor(() =>
			expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('A very long text')
		);
		expect(await axeViolations()).toBe('');
		await userEvent.hover(cell('People', 1, 'name'));
		await new Promise((r) => setTimeout(r, 700));
		expect(document.querySelector('[role="tooltip"]')).toBeNull();
	});

	it('writes a note with Shift+F2, marks the cell and removes it', async () => {
		await mount();
		handle().grid.focus(2, 'name');
		await userEvent.keyboard('{Shift>}{F2}{/Shift}');
		await vi.waitFor(() => expect(document.querySelector('textarea')).not.toBeNull());
		await vi.waitFor(() => expect(document.activeElement?.localName).toBe('textarea'));
		await userEvent.keyboard('Call her{Control>}{Enter}{/Control}');
		await settle();
		expect(handle().notes).toEqual([{ row: 2, column: 'name', text: 'Call her' }]);
		const marked = cell('People', 2, 'name');
		expect(marked.hasAttribute('data-grid-note')).toBe(true);
		expect(marked.getAttribute('aria-description')).toBe('Note: Call her');
		expect(document.activeElement).toBe(marked);
		handle().grid.notes!.edit(2, 'name');
		await settle();
		expect(await axeViolations()).toBe('');
		await userEvent.click(page.getByRole('button', { name: 'Remove' }));
		await settle();
		expect(handle().notes).toEqual([]);
		expect(marked.hasAttribute('data-grid-note')).toBe(false);
	});

	it('writes a note from the menu of the cell, for a finger with no keys', async () => {
		await mount({ setup: 'menu' });
		await userEvent.click(cell('People', 2, 'name'), { button: 'right' });
		await userEvent.click(await vi.waitFor(() => page.getByRole('menuitem', { name: 'Add note' })));
		await vi.waitFor(() => expect(document.activeElement?.localName).toBe('textarea'));
		await userEvent.keyboard('Call her');
		await userEvent.click(page.getByRole('button', { name: 'Save' }));
		await settle();
		const marked = cell('People', 2, 'name');
		expect(marked.getAttribute('aria-description')).toBe('Note: Call her');
		await userEvent.click(marked, { button: 'right' });
		await vi.waitFor(() =>
			expect(document.querySelector('[role=menu]')?.textContent).toContain('Edit note')
		);
	});

	it('prints a table with all the rows and its header', async () => {
		await mount();
		const print = vi.spyOn(window, 'print').mockImplementation(() => {});
		handle().grid.print!();
		const sheet = document.querySelector('[data-grid-print]')!;
		expect(print).toHaveBeenCalled();
		expect(sheet.querySelectorAll('tbody tr')).toHaveLength(300);
		expect(sheet.querySelector('thead')!.textContent).toBe('NameBio');
		window.dispatchEvent(new Event('afterprint'));
		expect(document.querySelector('[data-grid-print]')).toBeNull();
		print.mockRestore();
	});
});

describe('Grid tooltips of a column, and printing with pages', () => {
	it('shows the text of the column, and prints the rows of all the pages', async () => {
		await mount({ setup: 'pages' });
		await userEvent.hover(cell('People', 1, 'name'));
		await vi.waitFor(() =>
			expect(document.querySelector('[role="tooltip"]')?.textContent?.trim()).toBe('Number 1')
		);
		await userEvent.hover(cell('People', 2, 'bio'));
		await vi.waitFor(() =>
			expect(document.querySelector('[role="tooltip"] b')?.textContent).toBe('bio of 2')
		);
		const print = vi.spyOn(window, 'print').mockImplementation(() => {});
		handle().grid.print!();
		expect(document.querySelectorAll('[data-grid-print] tbody tr')).toHaveLength(300);
		window.dispatchEvent(new Event('afterprint'));
		print.mockRestore();
	});
});

describe('Grid overlays and aligned grids', () => {
	it('shows skeleton rows, then an error with a new try, then the rows', async () => {
		await mount({ setup: 'load' });
		const grid = () => document.querySelector<HTMLElement>('[data-grid]')!;
		expect(grid().getAttribute('aria-busy')).toBe('true');
		expect(document.querySelectorAll('.hkg-skeleton span').length).toBeGreaterThan(8);
		expect(await axeViolations()).toBe('');
		handle().state({ loading: false, error: true });
		await settle();
		expect(document.querySelector('[role="alert"]')!.textContent).toContain('could not load');
		await userEvent.click(page.getByRole('button', { name: 'Try again' }));
		expect(handle().retries).toBe(1);
		expect(await axeViolations()).toBe('');
		handle().state({ error: false, rows: 20 });
		await settle();
		expect(grid().hasAttribute('aria-busy')).toBe(false);
		expect(document.querySelector('.hkg-skeleton, [role="alert"]')).toBeNull();
		// A new load keeps the rows, and an error of it shows below them.
		handle().state({ loading: true });
		await settle();
		expect(grid().hasAttribute('data-loading')).toBe(true);
		expect(document.querySelectorAll('[data-grid-body]>.hkg-r').length).toBeGreaterThan(5);
		handle().state({ loading: false, error: true });
		await settle();
		const banner = document.querySelector<HTMLElement>('[data-grid-banner]')!;
		expect(banner.querySelector('[role="alert"]')).not.toBeNull();
		// It covers no row: the last one can scroll into view above it.
		grid().scrollTop = grid().scrollHeight;
		await settle();
		const last = document.querySelector('[data-grid-body]>.hkg-r[aria-rowindex="21"]')!;
		expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			banner.getBoundingClientRect().top
		);
		expect(banner.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			grid().parentElement!.getBoundingClientRect().bottom + 1
		);
		expect(await axeViolations()).toBe('');
		handle().state({ error: false });
		await settle();
		expect(grid().getBoundingClientRect().height).toBe(300);
	});

	it('shares the horizontal scroll and the widths', async () => {
		await mount({ setup: 'align' });
		const [a, b] = [...document.querySelectorAll<HTMLElement>('[data-grid]')];
		a.scrollLeft = 30;
		await settle();
		expect(b.scrollLeft).toBe(30);
		handle().grid.setColumnWidth('name', 220);
		await settle();
		expect(cell('Totals', 0, 'name').offsetWidth).toBe(220);
	});
});
