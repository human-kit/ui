import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { Order } from './grid-server-fake.js';
import type { ServerRowSource } from './server/index.js';
import type { ServerRequest } from './data/server.js';
import Server from './grid-server-test.svelte';

type Handle = {
	server: { requests: ServerRequest[]; aborted: number[]; data: Order[] };
	items: ServerRowSource<Order, number>;
	selections: { mode: string; keys: number[] }[];
	grid: {
		find(query: string): void;
		focus(position: number, column?: string): void;
		scrollToIndex(position: number): void;
		expansion?: { expandAll(): void; collapseAll(): void };
		transactions?: { push(change: unknown): void };
	};
	groupBy: string[];
	quick: string;
};
const handle = () => (window as unknown as { serverTest: Handle }).serverTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async (time = 80) => {
	await new Promise((r) => setTimeout(r, time));
	await frame();
};
const root = () => document.querySelector<HTMLElement>('[data-grid]')!;
const rows = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body] [role=row]')].sort(
		(a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y
	);
const cell = (row: number, column: string) =>
	rows()[row].querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const text = (row: number, column: string) => cell(row, column).textContent;
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;
const headerBox = () => header('pick').querySelector<HTMLElement>('[role=checkbox]')!;
const loaded = async () => {
	await vi.waitFor(() =>
		expect(document.querySelector('[data-grid-body] [role=row][aria-busy=true]')).toBeNull()
	);
	await settle();
};
const status = () => document.querySelector('[data-total]')!.textContent;
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(900, 700);
	render(Server, props);
	await vi.waitFor(() => expect(rows()[0]?.getAttribute('aria-busy')).not.toBe('true'));
	await settle();
}

describe('Grid with server rows', () => {
	it('shows skeleton rows of the final size and then the rows', async () => {
		await page.viewport(900, 700);
		render(Server, { options: { delay: 150 } });
		await frame();
		const first = rows()[0];
		expect(first.getAttribute('aria-busy')).toBe('true');
		const height = first.getBoundingClientRect().height;
		expect(getComputedStyle(cell(0, 'name'), '::after').width).not.toBe('auto');
		await vi.waitFor(() => expect(text(0, 'name')).toBe('Order 0001'));
		expect(rows()[0].getBoundingClientRect().height).toBe(height);
		expect(root().getAttribute('aria-rowcount')).toBe('1001');
		// One request for one screen.
		expect(handle().server.requests.map((r) => [r.start, r.end])).toEqual([[0, 100]]);
		expect(status()).toBe('1000 include 0');
		expect(await axeViolations()).toBe('');
	});

	it('asks only for what remains on the screen after a jump', async () => {
		await mount({ count: 100_000 });
		const scroller = root();
		for (let i = 1; i <= 20; i++) {
			scroller.scrollTop = i * 100_000;
			scroller.dispatchEvent(new Event('scroll'));
			await new Promise((r) => setTimeout(r, 4));
		}
		await vi.waitFor(() => expect(rows()[0].getAttribute('aria-busy')).not.toBe('true'));
		await settle(150);
		// Not one request for each step.
		expect(handle().server.requests.length).toBeLessThan(5);
		const last = handle().server.requests.at(-1)!;
		expect(last.start).toBeGreaterThan(50_000);
	});

	it('sends the sort, more than one column, and the quick filter', async () => {
		await mount();
		await userEvent.click(header('country').querySelector('[data-grid-sort-trigger]')!);
		await userEvent.click(header('amount').querySelector('[data-grid-sort-trigger]')!, {
			modifiers: ['Shift']
		});
		await vi.waitFor(() =>
			expect(handle().server.requests.at(-1)!.sort).toEqual([
				{ field: 'country', direction: 'ascending' },
				{ field: 'amount', direction: 'ascending' }
			])
		);
		await vi.waitFor(() => expect(text(0, 'country')).toBe('Argentina'));
		expect(text(0, 'amount')).toBe('0');
		handle().quick = '002';
		await vi.waitFor(() => expect(status()).toBe('11 include 0'));
		expect(handle().server.requests.at(-1)!.filter).toEqual({
			quick: '002',
			fields: ['name', 'country', 'year', 'amount']
		});
		await settle();
		expect(rows()).toHaveLength(11);
		handle().quick = 'nothing at all';
		await vi.waitFor(() => expect(root().textContent).toContain('No'));
		await settle();
		expect(status()).toBe('0 include 0');
	});

	it('shows an error for a block, and a new try brings the rows', async () => {
		let broken = true;
		await page.viewport(900, 700);
		render(Server, {
			options: { fail: () => broken },
			source: { retries: 1 }
		});
		await vi.waitFor(() => expect(root().querySelector('.hkg-retry')).not.toBeNull());
		await settle();
		expect(rows()).toHaveLength(1);
		expect(rows()[0].textContent).toContain('Could not load the rows');
		// The error is not a row of data: the status bar has no number of rows yet.
		expect(document.querySelector('.hkg-status [data-stat=rows]')).toBeNull();
		expect(await axeViolations()).toBe('');
		broken = false;
		await userEvent.click(root().querySelector('.hkg-retry')!);
		await vi.waitFor(() => expect(text(0, 'name')).toBe('Order 0001'));
		expect(document.querySelector('.hkg-status [data-stat=rows]')).not.toBeNull();
		// A block that fails later keeps the rows of the others, and the keys retry it.
		broken = true;
		handle().grid.scrollToIndex(500);
		await vi.waitFor(() => expect(root().querySelector('.hkg-retry')).not.toBeNull());
		await settle();
		broken = false;
		const error = root().querySelector<HTMLElement>('[data-grid-error]')!;
		error.focus();
		const before = handle().server.requests.length;
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(handle().server.requests.length).toBeGreaterThan(before));
		// One new try is for all the blocks that failed.
		await vi.waitFor(() => expect(root().querySelector('.hkg-retry')).toBeNull());
		await loaded();
	});

	it('keeps the old rows when a refresh fails, with one error for all the blocks', async () => {
		let broken = false;
		await page.viewport(900, 700);
		render(Server, { options: { fail: () => broken }, source: { retries: 0 } });
		await loaded();
		const before = rows().length;
		broken = true;
		handle().items.refresh();
		await vi.waitFor(() => expect(document.querySelectorAll('.hkg-retry')).toHaveLength(1));
		await settle();
		expect(document.querySelector('[data-grid-banner]')!.textContent).toContain(
			'Could not load the rows'
		);
		// No row of the grid gives its place to the error.
		expect(root().querySelector('[data-grid-error]')).toBeNull();
		expect(text(0, 'name')).toBe('Order 0001');
		expect(rows().length).toBeGreaterThan(before - 3);
		expect(await axeViolations()).toBe('');
		broken = false;
		await userEvent.click(document.querySelector('[data-grid-banner] button')!);
		await vi.waitFor(() => expect(document.querySelector('.hkg-retry')).toBeNull());
		expect(text(0, 'name')).toBe('Order 0001');
	});

	it('keeps the scroll, the focus and the selection on refresh', async () => {
		await mount();
		handle().grid.scrollToIndex(200);
		await loaded();
		await userEvent.click(cell(3, 'pick').querySelector('[role=checkbox]')!);
		await userEvent.click(cell(4, 'name'));
		const name = document.activeElement!.textContent;
		const top = root().scrollTop;
		handle().server.data[0].name = 'Changed';
		const before = handle().server.requests.length;
		handle().items.refresh();
		await vi.waitFor(() => expect(handle().server.requests.length).toBeGreaterThan(before));
		await settle();
		expect(root().scrollTop).toBe(top);
		expect(document.activeElement!.textContent).toBe(name);
		// The click on the name selected a second row.
		expect(rows().filter((r) => r.getAttribute('aria-selected') === 'true')).toHaveLength(2);
		expect(status()).toBe('1000 include 2');
	});

	it('selects all, also the rows that did not load, except some', async () => {
		await mount();
		await userEvent.click(headerBox());
		await settle();
		expect(headerBox().getAttribute('aria-checked')).toBe('true');
		expect(status()).toBe('1000 exclude 0');
		await userEvent.click(cell(1, 'pick').querySelector('[role=checkbox]')!);
		await settle();
		expect(headerBox().getAttribute('aria-checked')).toBe('mixed');
		expect(handle().selections.at(-1)).toEqual({ mode: 'exclude', keys: [2] });
		// The status bar counts also the rows that did not load.
		await vi.waitFor(() =>
			expect(document.querySelector('[data-stat=selected] dd')!.textContent).toBe('999')
		);
		handle().grid.scrollToIndex(700);
		await loaded();
		expect(rows()[1].getAttribute('aria-selected')).toBe('true');
		handle().grid.scrollToIndex(0);
		await loaded();
		expect(rows()[1].getAttribute('aria-selected')).toBe('false');
		await userEvent.click(headerBox());
		await settle();
		expect(status()).toBe('1000 exclude 0');
		await userEvent.click(headerBox());
		await settle();
		expect(status()).toBe('1000 include 0');
		handle().items.setSelection({ mode: 'include', keys: [1, 900] });
		await settle();
		expect(rows()[0].getAttribute('aria-selected')).toBe('true');
		expect(headerBox().getAttribute('aria-checked')).toBe('mixed');
	});

	it('loads groups on demand, with counts and totals', async () => {
		await mount({ groupBy: ['country', 'year'] });
		expect(root().getAttribute('role')).toBe('treegrid');
		expect(rows()).toHaveLength(4);
		expect(text(0, 'hkg:group')).toBe('Argentina(250)');
		expect(rows()[0].getAttribute('aria-expanded')).toBe('false');
		const sum = handle()
			.server.data.filter((o) => o.country === 'Argentina')
			.reduce((n, o) => n + o.amount, 0);
		expect(text(0, 'amount')).toBe(String(sum));
		await userEvent.click(cell(0, 'hkg:group').querySelector('.hkg-tg')!);
		await vi.waitFor(() => expect(text(1, 'hkg:group')).toMatch(/^2020\(8\d\)$/));
		expect(rows()[1].getAttribute('aria-level')).toBe('2');
		await userEvent.click(cell(1, 'hkg:group').querySelector('.hkg-tg')!);
		await vi.waitFor(() => expect(text(2, 'name')).toBe('Order 0001'));
		expect(rows()[2].getAttribute('aria-level')).toBe('3');
		expect(handle().server.requests.at(-1)!.groupPath).toEqual(['Argentina', 2020]);
		expect(await axeViolations()).toBe('');
		// The keys close it again.
		cell(1, 'hkg:group').focus();
		await userEvent.keyboard('{ArrowLeft}');
		await vi.waitFor(() => expect(text(2, 'hkg:group')).toMatch(/^2021/));
		await userEvent.keyboard('{Enter}');
		await vi.waitFor(() => expect(text(2, 'name')).toBe('Order 0001'));
		// A refresh keeps the open groups.
		handle().items.refresh();
		await settle(150);
		expect(text(2, 'name')).toBe('Order 0001');
		handle().grid.expansion!.collapseAll();
		await settle();
		expect(rows()).toHaveLength(4);
	});

	it('shows one page with one request, and the edits go to the rows', async () => {
		await mount({ paged: true });
		expect(handle().server.requests.map((r) => [r.start, r.end])).toEqual([[0, 50]]);
		await userEvent.click(
			document.querySelector('[data-grid-pagination] button[aria-label="Next page"]')!
		);
		await vi.waitFor(() => expect(text(0, 'name')).toBe('Order 0051'));
		expect(handle().server.requests.map((r) => [r.start, r.end])).toEqual([
			[0, 50],
			[50, 100]
		]);
		await userEvent.dblClick(cell(0, 'name'));
		await userEvent.keyboard('{Control>}a{/Control}Edited{Enter}');
		await settle();
		expect(text(0, 'name')).toBe('Edited');
		handle().grid.transactions!.push({
			update: [{ id: 52, name: 'Pushed', country: 'Peru', year: 2020, amount: 1 }]
		});
		await vi.waitFor(() => expect(text(1, 'name')).toBe('Pushed'));
	});
});

describe('Grid with a pivot of the server', () => {
	const titles = () =>
		[...document.querySelectorAll<HTMLElement>('[data-grid-header] [role=columnheader]')].map((c) =>
			c.textContent!.trim()
		);
	const pivot = (fields: string[]) =>
		(handle().items as unknown as { setPivot(next: string[]): void }).setPivot(fields);
	const sum = (keep: (row: Order) => boolean) =>
		handle()
			.server.data.filter(keep)
			.reduce((n, row) => n + row.amount, 0);
	const groupRow = (label: string) => rows().find((row) => row.textContent!.includes(label))!;

	it('shows one column for each name of the response, with the values of the groups', async () => {
		await mount({ pivot: ['year'], groupBy: ['country'] });
		await loaded();
		await expect.poll(() => titles()).toContain('2020');
		expect(titles()).toEqual(expect.arrayContaining(['2020', '2021', '2022']));
		// The column of the value goes away: its sums are in the columns of the pivot.
		expect(titles()).not.toContain('Amount');
		const value = groupRow('Argentina').querySelector('[data-column="2021|amount"]')!;
		expect(value.textContent).toBe(
			String(sum((r) => r.country === 'Argentina' && r.year === 2021))
		);
		expect(await axeViolations(root())).toBe('');
	});

	it('makes header groups from the parts of the names', async () => {
		await mount({ pivot: ['country', 'year'], headers: true });
		await loaded();
		await expect.poll(() => titles()).toContain('Argentina');
		expect(titles()).toEqual(expect.arrayContaining(['Argentina', 'Brazil', '2020', '2021']));
		pivot([]);
		await expect.poll(() => titles()).toContain('Amount');
		await expect.poll(() => titles()).not.toContain('Argentina');
		pivot(['year']);
		await expect.poll(() => titles()).toContain('2022');
		expect(titles()).not.toContain('Argentina');
	});

	it('keeps the columns while the response of a new sort comes', async () => {
		await mount({ pivot: ['year'], options: { delay: 250 } });
		await loaded();
		await expect.poll(() => titles()).toContain('2021');
		const before = handle().server.requests.length;
		await userEvent.click(header('2021|amount'));
		await vi.waitFor(() => expect(handle().server.requests.length).toBeGreaterThan(before));
		expect(handle().server.requests.at(-1)!.sort).toEqual([
			{ field: '2021|amount', direction: 'ascending' }
		]);
		expect(titles()).toContain('2021');
		await loaded();
		expect(titles()).toContain('2021');
	});
});
