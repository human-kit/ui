import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Pages from './grid-pages-test.svelte';
import Server from './grid-server-test.svelte';

type Handle = {
	asked: number[];
	grid: { find(query: string): void; pagination?: { pageCount: number; setPage(n: number): void } };
	page: number;
	quick: string;
	size: number | 'auto';
	height: number;
};
const handle = () => (window as unknown as { pagesTest: Handle }).pagesTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	await frame();
};
const rows = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body] [role=row]')].sort(
		(a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y
	);
const firstName = () => rows()[0].querySelector('[data-column="name"]')!.textContent;
const number = () => rows()[0].querySelector('[data-column="#"]')!.textContent;
const range = () => document.querySelector('.hkg-page-range')!.textContent!.trim();
const button = (name: string) =>
	document.querySelector<HTMLElement>(`.hkg-page-button[aria-label="${name}"]`)!;
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(900, 900);
	render(Pages, props);
	await settle();
}

describe('Grid pagination', () => {
	it('shows one page, and the buttons change it', async () => {
		await mount();
		expect(range()).toBe('1–20 of 230');
		expect(document.querySelector('[data-grid]')!.getAttribute('aria-rowcount')).toBe('231');
		await userEvent.click(button('Next page'));
		await settle();
		expect(handle().page).toBe(2);
		expect([firstName(), number(), range()]).toEqual(['Person 20', '21', '21–40 of 230']);
		expect(rows()[0].getAttribute('aria-rowindex')).toBe('22');
		await userEvent.click(button('Last page'));
		await settle();
		expect(range()).toBe('221–230 of 230');
		// A button with nothing to do keeps the focus.
		expect(document.activeElement).toBe(button('Last page'));
		expect(button('Next page').getAttribute('aria-disabled')).toBe('true');
		await userEvent.keyboard('{Enter}');
		expect(handle().page).toBe(12);
		expect(await axeViolations()).toBe('');
	});

	it('goes to a page by its number, and marks the current one', async () => {
		await mount();
		const numbers = () =>
			[...document.querySelectorAll('.hkg-page-list li')].map((item) => item.textContent!.trim());
		expect(numbers()).toEqual(['1', '2', '3', '4', '5', '…', '12']);
		await userEvent.click(button('Page 5'));
		await settle();
		expect(handle().page).toBe(5);
		expect(range()).toBe('81–100 of 230');
		expect(button('Page 5').getAttribute('aria-current')).toBe('page');
		expect(numbers()).toEqual(['1', '…', '4', '5', '6', '…', '12']);
		// The application moves the page after a click on a number: the row follows.
		handle().page = 12;
		await settle();
		expect(button('Page 12').getAttribute('aria-current')).toBe('page');
		expect(await axeViolations()).toBe('');
	});

	it('shows the page as text in place of the numbers when there is no room', async () => {
		await mount();
		const host = document.querySelector<HTMLElement>('[data-grid-pagination]')!;
		const shows = (selector: string) =>
			document.querySelector<HTMLElement>(selector)!.offsetParent !== null;
		expect([shows('.hkg-page-list'), shows('.hkg-page-number')]).toEqual([true, false]);
		host.style.width = '360px';
		await frame();
		expect([shows('.hkg-page-list'), shows('.hkg-page-number')]).toEqual([false, true]);
		expect(document.querySelector('.hkg-page-number')!.textContent!.trim()).toBe('Page 1 of 12');
		await userEvent.click(button('Next page'));
		await settle();
		expect(range()).toBe('21–40 of 230');
		// The four steps and the text are in one line.
		expect(
			document.querySelector('.hkg-page-buttons')!.getBoundingClientRect().height
		).toBeLessThan(48);
	});

	it('takes the page from the application, and goes to the first one after a filter', async () => {
		await mount({ locale: 'es-AR' });
		handle().page = 3;
		await settle();
		expect([firstName(), range()]).toEqual(['Person 40', '41–60 de 230']);
		handle().quick = 'Person 1';
		await vi.waitFor(() => expect(range()).toBe('1–20 de 131'));
		expect(handle().page).toBe(1);
	});

	it('goes to the page of a row that the search finds', async () => {
		await mount();
		handle().grid.find('Person 150');
		await settle();
		expect(handle().page).toBe(8);
		expect(document.activeElement!.textContent).toBe('Person 150');
	});

	it('fits the rows to the height with the automatic size', async () => {
		await mount();
		handle().size = 'auto';
		await vi.waitFor(() => expect(range()).toBe('1–9 of 230'));
		handle().height = 450;
		await vi.waitFor(() => expect(range()).toBe('1–14 of 230'));
	});

	it('shows the items of the server as they are, and asks for a page', async () => {
		await mount({ server: true });
		expect(range()).toBe('1–20 of 230');
		await userEvent.click(button('Next page'));
		await settle();
		expect(handle().asked).toEqual([2]);
		expect([firstName(), number(), range()]).toEqual(['Person 20', '21', '21–40 of 230']);
	});

	it('gives no total and no last page while the server does not know them', async () => {
		await page.viewport(900, 2000);
		render(Server, { paged: true, count: 130, options: { unknown: true } });
		await vi.waitFor(() => expect(range()).toBe('1–50'));
		const text = () => document.querySelector('.hkg-page-number')!.textContent!.trim();
		expect(text()).toBe('Page 1');
		expect(document.querySelector('.hkg-page-list')).toBeNull();
		expect(document.querySelector('.hkg-page-button[aria-label="Last page"]')).toBeNull();
		await userEvent.click(button('Next page'));
		await vi.waitFor(() => expect(range()).toBe('51–100'));
		// The rows of the page arrive, and with them the knowledge that more can follow.
		await vi.waitFor(() => expect(button('Next page').getAttribute('aria-disabled')).toBeNull());
		await userEvent.click(button('Next page'));
		// The last block is not full: now the total is known.
		await vi.waitFor(() => expect(range()).toBe('101–130 of 130'));
		expect(button('Next page').getAttribute('aria-disabled')).toBe('true');
		expect(button('Last page')).not.toBeNull();
		expect(button('Page 3').getAttribute('aria-current')).toBe('page');
	});

	it('pages the rows of the groups', async () => {
		await mount({ grouped: true });
		// The row of the group is one of the rows of the page.
		expect(rows()[0].textContent).toContain('A');
		expect(handle().grid.pagination!.pageCount).toBe(12);
		handle().grid.pagination!.setPage(6);
		await settle();
		expect(rows()[1].textContent).toContain('B');
	});
});
