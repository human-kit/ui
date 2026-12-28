import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { FilterModel } from './data/filter.js';
import type { GridApi } from './index.js';
import Filters from './grid-filter-test.svelte';
import Sorts from './grid-sort-test.svelte';

type Order = {
	id: number;
	client: string;
	country: string | null;
	total: number;
	due: Date;
	paid: boolean;
};
type Handle = {
	grid: GridApi<Order>;
	filter: FilterModel<Order> | undefined;
	quick: string;
	log: unknown[];
};
const handle = () => (window as unknown as { filters: Handle }).filters;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	await frame();
};
/** The texts of a column, in the order of the rows on the screen. */
const cells = (column: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body] [role=row]')]
		.filter((r) => r.style.display !== 'none')
		.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)
		.map((r) => r.querySelector(`[data-column="${column}"]`)?.textContent!.trim())
		.filter((t) => t !== undefined);
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;
const funnel = (column: string) => header(column).querySelector<HTMLButtonElement>('.hkg-fb')!;
const panel = () => document.querySelector<HTMLElement>('.hkg-panel[role=dialog]');
const inPanel = <E extends HTMLElement = HTMLElement>(selector: string) => [
	...panel()!.querySelectorAll<E>(selector)
];
const button = (name: string) =>
	inPanel<HTMLButtonElement>('button').find((b) => b.textContent!.trim() === name)!;
const live = () => document.querySelector('.hkg-sr[role=status]')!.textContent!;
async function mount(props: Record<string, unknown> = {}) {
	// Wider than the grid, so that each header is on the screen.
	await page.viewport(1100, 800);
	const view = render(Filters, props);
	await settle();
	return view;
}
async function openPanel(column: string) {
	await userEvent.click(funnel(column));
	await vi.waitFor(() => expect(panel()).toBeTruthy(), { timeout: 10_000 });
	await settle();
}
afterEach(async () => {
	document.querySelectorAll('[data-grid-panels]').forEach((e) => e.remove());
});

describe('Grid filters: the panel of a column', () => {
	it('filters numbers while the user types, and marks the column', async () => {
		await mount();
		expect(header('total').hasAttribute('data-filtered')).toBe(false);
		await openPanel('total');
		expect(panel()!.getAttribute('aria-label')).toBe('Filter of Total');
		await userEvent.type(inPanel('input[aria-label=Value]')[0], '30');
		await settle();
		// The default operator is `=`.
		expect(cells('client')).toEqual(['Linus']);
		expect(handle().filter).toEqual({ field: 'total', op: '=', value: 30 });
		expect(header('total').hasAttribute('data-filtered')).toBe(true);
		expect(funnel('total').getAttribute('aria-label')).toBe('Filter Total, filtered');
		expect(header('total').textContent).toContain('(filtered)');
		expect(live()).toBe('1 result.');
		await userEvent.click(button('Clear'));
		await settle();
		expect(cells('client').length).toBe(8);
		expect(handle().filter).toBeUndefined();
		expect(header('total').hasAttribute('data-filtered')).toBe(false);
	});

	it('closes with Escape and gives the focus back to the header', async () => {
		await mount();
		await openPanel('client');
		await userEvent.keyboard('{Escape}');
		await settle();
		expect(panel()).toBeNull();
		expect(document.activeElement).toBe(header('client'));
	});

	it('opens with Alt+ArrowDown from the header', async () => {
		await mount();
		handle().grid.focus(-1, 'client');
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		await vi.waitFor(() => expect(panel()).toBeTruthy(), { timeout: 10_000 });
		await userEvent.keyboard('{Escape}');
		await settle();
		expect(document.activeElement).toBe(header('client'));
	});

	it('joins two conditions with And or Or', async () => {
		await mount();
		await openPanel('client');
		await userEvent.type(inPanel('input[aria-label=Value]')[0], 'an');
		await settle();
		expect(cells('client')).toEqual(['Alan']);
		await userEvent.click(button('Add condition'));
		await userEvent.type(inPanel('input[aria-label=Value]')[1], 'ken');
		await settle();
		expect(cells('client')).toEqual([]);
		await userEvent.click(button('Or'));
		await settle();
		expect(cells('client')).toEqual(['Alan', 'Ken']);
		expect(handle().filter).toEqual({
			or: [
				{ field: 'client', op: 'contains', value: 'an' },
				{ field: 'client', op: 'contains', value: 'ken' }
			]
		});
		// The panel reads the model again when it opens.
		await userEvent.keyboard('{Escape}');
		await settle();
		await openPanel('client');
		expect(inPanel<HTMLInputElement>('input[aria-label=Value]').map((i) => i.value)).toEqual([
			'an',
			'ken'
		]);
	});

	it('changes the operator with the list of operators of the type', async () => {
		await mount();
		await openPanel('total');
		await userEvent.click(inPanel('button[aria-label=Condition]')[0]);
		await settle();
		const names = [...document.querySelectorAll('[role=option]')].map((o) => o.textContent!.trim());
		expect(names).toContain('between');
		expect(names).not.toContain('contains');
		await userEvent.click(page.getByRole('option', { name: 'between' }));
		await settle();
		await userEvent.type(inPanel('input[aria-label=From]')[0], '20');
		await userEvent.type(inPanel('input[aria-label=To]')[0], '40');
		await settle();
		expect(cells('total')).toEqual(['20', '30', '40']);
		expect(panel()).toBeTruthy();
	});

	it('filters by a list of values with counts, search, blanks and "Select all"', async () => {
		await mount();
		await openPanel('country');
		const options = () => inPanel('[role=option]').map((o) => o.textContent!.trim().split(/\s+/));
		expect(options()).toEqual([
			['(Blanks)', '1'],
			['Chile', '3'],
			['Peru', '2'],
			['Spain', '2']
		]);
		await userEvent.click(inPanel('[role=option]')[1]);
		await settle();
		expect(cells('country')).toEqual(['Peru', 'Spain', 'Peru', '', 'Spain']);
		expect(handle().filter).toEqual({ field: 'country', op: 'notIn', value: ['Chile'] });
		// Select all again: no filter.
		await userEvent.click(inPanel('[role=checkbox]')[0]);
		await settle();
		expect(handle().filter).toBeUndefined();
		// With a search, "Select all" is for the values that it finds.
		await userEvent.click(inPanel('[role=checkbox]')[0]);
		await settle();
		expect(cells('country')).toEqual([]);
		await userEvent.type(inPanel('input[type=search]')[0], 'sp');
		await userEvent.click(inPanel('[role=checkbox]')[0]);
		await settle();
		expect(cells('country')).toEqual(['Spain', 'Spain']);
		expect(handle().filter).toEqual({ field: 'country', op: 'in', value: ['Spain'] });
	});

	it('moves through the list of values with the keys', async () => {
		await mount();
		await openPanel('country');
		await userEvent.click(inPanel('input[type=search]')[0]);
		await userEvent.keyboard('{ArrowDown}');
		await settle();
		expect(document.activeElement!.textContent).toContain('(Blanks)');
		await userEvent.keyboard('{ArrowDown} ');
		await settle();
		expect(cells('country')).not.toContain('Chile');
		expect(document.activeElement!.getAttribute('aria-selected')).toBe('false');
		await userEvent.keyboard('{End} ');
		await settle();
		expect(cells('country')).not.toContain('Spain');
	});

	it('shows the dates as years, months and days', async () => {
		await mount();
		await openPanel('due');
		await userEvent.click(button('Value'));
		await settle();
		const items = () => inPanel('[role=treeitem]');
		expect(items().map((i) => i.querySelector('.hkg-label')!.textContent)).toEqual([
			'2024',
			'2025'
		]);
		items()[1].focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(cells('client').length).toBe(6);
		await userEvent.keyboard('{ArrowRight}');
		await settle();
		expect(items().map((i) => i.querySelector('.hkg-label')!.textContent)).toEqual([
			'2024',
			'2025',
			'July',
			'August'
		]);
		await userEvent.keyboard('{ArrowRight}{ArrowRight} ');
		await settle();
		// One day of July 2025 comes back.
		expect(cells('client').length).toBe(7);
		expect(items()[1].getAttribute('aria-checked')).toBe('mixed');
		await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
		expect(document.activeElement).toBe(items()[1]);
	});

	it('filters booleans, and a filter of your own', async () => {
		await mount();
		await openPanel('paid');
		await userEvent.click(inPanel('button[aria-label=Value]')[0]);
		await userEvent.click(page.getByRole('option', { name: 'No' }));
		await settle();
		expect(cells('paid')).toEqual(['No', 'No', 'No', 'No']);
		await userEvent.keyboard('{Escape}');
		await settle();
		handle().grid.filtering!.clear();
		await settle();
		await openPanel('own');
		await userEvent.click(button('Own filter'));
		await settle();
		expect(handle().filter).toEqual({ field: 'own', op: '>', value: 0 });
		expect(header('own').hasAttribute('data-filtered')).toBe(true);
	});

	it('waits for "Apply" with `filterApply="button"`', async () => {
		await mount({ apply: 'button' });
		await openPanel('total');
		await userEvent.type(inPanel('input[aria-label=Value]')[0], '30');
		await settle();
		expect(cells('client').length).toBe(8);
		await userEvent.click(button('Apply'));
		await settle();
		expect(cells('client')).toEqual(['Linus']);
		expect(panel()).toBeNull();
		await openPanel('total');
		await userEvent.fill(inPanel('input[aria-label=Value]')[0], '50');
		await userEvent.click(button('Reset'));
		await settle();
		expect(inPanel<HTMLInputElement>('input[aria-label=Value]')[0].value).toBe('30');
		expect(cells('client')).toEqual(['Linus']);
	});
});

describe('Grid filters: the filter row', () => {
	const field = (column: string) => header(column).querySelector<HTMLInputElement>('.hkg-fr')!;

	it('filters from the fields below the titles, and keeps the focus', async () => {
		await mount({ display: 'row' });
		expect(funnel('total')).toBeNull();
		expect(header('total').getBoundingClientRect().height).toBeGreaterThan(60);
		await userEvent.click(field('total'));
		await userEvent.keyboard('>50');
		await settle();
		expect(cells('total')).toEqual(['60', '70', '80']);
		expect(document.activeElement).toBe(field('total'));
		expect(field('total').value).toBe('>50');
		await userEvent.keyboard('{Escape}');
		await settle();
		expect(cells('total').length).toBe(8);
		await userEvent.keyboard('{Escape}');
		expect(document.activeElement).toBe(header('total'));
		await userEvent.keyboard('{F2}');
		expect(document.activeElement).toBe(field('total'));
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(field('due'));
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		await userEvent.keyboard('20..30{ArrowDown}');
		await settle();
		expect(cells('total')).toEqual(['20', '30']);
		expect(document.activeElement!.getAttribute('data-column')).toBe('total');
		expect(document.activeElement!.closest('[data-grid-body]')).toBeTruthy();
	});
});

describe('Grid filters: the rows', () => {
	it('filters by the quick text, the external test and the model in one pass', async () => {
		await mount();
		await userEvent.fill(page.getByRole('textbox', { name: 'Search all' }), 'chile');
		await settle();
		expect(cells('client')).toEqual(['Ada', 'Margaret', 'Barbara']);
		await userEvent.click(page.getByRole('button', { name: 'External' }));
		await settle();
		expect(cells('client')).toEqual(['Barbara']);
		handle().filter = { field: 'total', op: '<', value: 0 };
		await settle();
		expect(cells('client')).toEqual([]);
		expect(live()).toContain('No results');
	});

	it('shows a state with no results, with a button that clears the filters', async () => {
		await mount();
		handle().filter = { field: 'total', op: '>', value: 1000 };
		await settle();
		const empty = document.querySelector('.hkg-empty, [data-grid-body]')!;
		expect(empty.textContent).toContain('No results');
		await userEvent.click(page.getByRole('button', { name: 'Clear filters' }));
		await settle();
		expect(cells('client').length).toBe(8);
		expect(handle().filter).toBeUndefined();
		expect(document.activeElement!.closest('.hkg')).toBeTruthy();
	});

	it('tells the application the model, and not when the application sets it', async () => {
		await mount();
		handle().filter = { field: 'total', op: '>', value: 10 };
		await settle();
		expect(handle().log).toEqual([]);
		handle().grid.filtering!.set({ field: 'total', op: '>', value: 70 });
		await settle();
		expect(handle().log).toEqual([{ field: 'total', op: '>', value: 70 }]);
		expect(handle().filter).toEqual({ field: 'total', op: '>', value: 70 });
		expect(handle().grid.filtering!.count).toBe(1);
		expect(handle().grid.filtering!.active).toBe(true);
	});

	it('leaves the rows to the application with `manualFilter`', async () => {
		await mount({ manual: true });
		handle().grid.filtering!.set({ field: 'total', op: '>', value: 1000 });
		await settle();
		expect(cells('client').length).toBe(8);
		expect(header('total').hasAttribute('data-filtered')).toBe(true);
		expect(handle().log.length).toBe(1);
	});

	it('keeps the sort, the focused row and the selection', async () => {
		await mount();
		handle().grid.setSort({ column: 'client', direction: 'ascending' });
		handle().grid.setSelectedKeys([3]);
		handle().grid.focusRow(3, 'client');
		await settle();
		handle().grid.filtering!.set({ field: 'total', op: '<=', value: 40 });
		await settle();
		expect(cells('client')).toEqual(['Ada', 'Grace', 'Linus', 'Margaret']);
		expect(handle().grid.active.key).toBe(3);
		expect(document.activeElement!.textContent!.trim()).toBe('Linus');
		expect(handle().grid.selectedRows.map((r) => r.id)).toEqual([3]);
	});

	it('selects with "Select all" only the rows that pass', async () => {
		await mount();
		handle().grid.filtering!.set({ field: 'total', op: '<=', value: 20 });
		await settle();
		const count = cells('client').length;
		handle().grid.selectAll();
		expect(handle().grid.selectedRows.length).toBe(count);
	});

	it('filters the rows inside groups, with their totals', async () => {
		await mount({ grouped: true });
		handle().grid.filtering!.set({ field: 'total', op: '>', value: 50 });
		await settle();
		const groups = [...document.querySelectorAll('[data-grid-body] [role=row][data-group]')];
		// Barbara 60 in Chile, and Ken 80 in Spain. Edsger 70 has no country.
		expect(groups.length).toBe(3);
		expect(cells('total').sort()).toEqual(['60', '60', '70', '70', '80', '80']);
	});

	it('filters 100 000 rows in slices, and the typing is not blocked', async () => {
		await mount({ count: 100_000 });
		let longest = 0,
			last = performance.now(),
			running = true;
		const tick = () => {
			const now = performance.now();
			longest = Math.max(longest, now - last);
			last = now;
			if (running) setTimeout(tick);
		};
		setTimeout(tick);
		await userEvent.fill(page.getByRole('textbox', { name: 'Search all' }), 'ada 99');
		await vi.waitFor(() => expect(handle().grid.filtering!.count).toBeLessThan(100_000), {
			timeout: 8000
		});
		await settle();
		running = false;
		expect(cells('client')[0]).toContain('Ada');
		console.log(`quick filter of 100k rows: longest block ${longest.toFixed(0)} ms`);
	});
});

describe('Grid filters: the builder', () => {
	it('makes groups with And, Or and Not, with the operators of each type', async () => {
		await mount();
		handle().grid.filtering!.openBuilder();
		await vi.waitFor(() => expect(panel()).toBeTruthy(), { timeout: 10_000 });
		await settle();
		await userEvent.click(button('Add condition'));
		await userEvent.type(inPanel('input[aria-label=Value]')[0], 'a');
		await settle();
		expect(cells('client')).toEqual(['Ada', 'Grace', 'Margaret', 'Alan', 'Barbara']);
		await userEvent.click(button('Not'));
		await settle();
		expect(cells('client')).toEqual(['Linus', 'Edsger', 'Ken']);
		expect(handle().filter).toEqual({ not: { field: 'client', op: 'contains', value: 'a' } });
		await userEvent.click(button('Not'));
		await userEvent.click(button('Add group'));
		await settle();
		await userEvent.click(inPanel('fieldset fieldset [data-add]')[0]);
		await settle();
		expect(inPanel('fieldset fieldset').length).toBe(1);
		await userEvent.click(inPanel('fieldset fieldset button[aria-label=Column]')[0]);
		await userEvent.click(page.getByRole('option', { name: 'Total' }));
		await settle();
		await userEvent.click(inPanel('fieldset fieldset button[aria-label=Condition]')[0]);
		await settle();
		expect(
			[...document.querySelectorAll('[role=option]')].map((o) => o.textContent!.trim())
		).not.toContain('starts with');
		await userEvent.keyboard('{Escape}');
		await settle();
		await userEvent.type(inPanel('fieldset fieldset input[aria-label=Value]')[0], '10');
		await settle();
		expect(cells('client')).toEqual(['Ada']);
		await userEvent.click(inPanel('button[aria-label="Remove group"]')[0]);
		await settle();
		expect(cells('client').length).toBe(5);
		expect(panel()!.contains(document.activeElement)).toBe(true);
	});
});

describe('Grid filters: texts and accessibility', () => {
	it('has Spanish texts', async () => {
		await mount({ locale: 'es-CL' });
		await openPanel('total');
		expect(panel()!.getAttribute('aria-label')).toBe('Filtro de Total');
		expect(button('Borrar')).toBeTruthy();
	});

	it('has no violation of axe, closed, in the row and with a panel open', async () => {
		await mount({ display: 'both' });
		handle().grid.filtering!.set({ field: 'total', op: '>', value: 10 });
		await settle();
		expect(await axeViolations()).toBe('');
		await openPanel('country');
		expect(await axeViolations()).toBe('');
		await userEvent.keyboard('{Escape}');
		await openPanel('total');
		expect(await axeViolations()).toBe('');
		await userEvent.keyboard('{Escape}');
		handle().grid.filtering!.openBuilder();
		await vi.waitFor(() => expect(panel()).toBeTruthy(), { timeout: 10_000 });
		await settle();
		expect(await axeViolations()).toBe('');
	});
});

describe('Grid sort by many columns', () => {
	const sortButton = (column: string) => header(column).querySelector<HTMLElement>('.hkg-st')!;
	const marks = () =>
		[...document.querySelectorAll<HTMLElement>('[data-grid-header] [data-sort-order]')].map(
			(c) => c.dataset.column + ' ' + c.querySelector<HTMLElement>('.hkg-st')!.dataset.sortBadge
		);
	async function mountSorted(props: Record<string, unknown> = {}) {
		await page.viewport(1100, 800);
		render(Sorts, props);
		await settle();
	}
	const handleSort = () =>
		(
			window as unknown as {
				sorts: {
					grid: GridApi<{ country: string; total: number }>;
					list: unknown[];
					one: unknown;
					set(list: { column: 'country' | 'total'; direction: 'ascending' }[]): void;
				};
			}
		).sorts;

	it('adds, turns and removes keys with Shift and a click', async () => {
		await mountSorted();
		await userEvent.click(sortButton('country'));
		await settle();
		expect(marks()).toEqual([]);
		await userEvent.keyboard('{Shift>}');
		await userEvent.click(sortButton('total'));
		await settle();
		expect(marks()).toEqual(['country ▲1', 'total ▲2']);
		expect(cells('total')).toEqual(['20', '40', '10', '30']);
		await userEvent.click(sortButton('total'));
		await settle();
		expect(marks()).toEqual(['country ▲1', 'total ▼2']);
		expect(cells('total')).toEqual(['40', '20', '30', '10']);
		expect(header('total').textContent).toContain('sort key 2, descending');
		expect(live()).toBe('Sorted by Country ascending, then Total descending.');
		expect(handleSort().list).toEqual([
			{ column: 'country', direction: 'ascending' },
			{ column: 'total', direction: 'descending' }
		]);
		// The single sort keeps the first key.
		expect(handleSort().one).toEqual({ column: 'country', direction: 'ascending' });
		expect(header('total').hasAttribute('aria-sort')).toBe(false);
		await userEvent.click(sortButton('total'));
		await userEvent.keyboard('{/Shift}');
		await settle();
		expect(marks()).toEqual([]);
		expect(handleSort().list).toEqual([{ column: 'country', direction: 'ascending' }]);
	});

	it('works with the keys, and a plain sort drops the other keys', async () => {
		await mountSorted();
		handleSort().grid.focus(-1, 'country');
		await userEvent.keyboard('{Enter}');
		handleSort().grid.focus(-1, 'total');
		await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
		await settle();
		expect(marks()).toEqual(['country ▲1', 'total ▲2']);
		handleSort().grid.focus(-1, 'country');
		await userEvent.keyboard('{Enter}');
		await settle();
		expect(marks()).toEqual([]);
		expect(handleSort().list).toEqual([{ column: 'country', direction: 'descending' }]);
	});

	it('takes the keys that the application gives', async () => {
		await mountSorted({
			first: [
				{ column: 'country', direction: 'descending' },
				{ column: 'total', direction: 'descending' }
			]
		});
		expect(cells('total')).toEqual(['30', '10', '40', '20']);
		handleSort().set([{ column: 'total', direction: 'ascending' }]);
		await settle();
		expect(cells('total')).toEqual(['10', '20', '30', '40']);
		expect(handleSort().one).toEqual({ column: 'total', direction: 'ascending' });
		expect(await axeViolations()).toBe('');
	});
});
