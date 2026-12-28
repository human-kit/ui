import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import { detail } from './detail/index.js';
import { grouping } from './group/index.js';
import type { GridApi, GridTool } from './index.js';
import { renderToString } from './ssr.js';
import { tree } from './tree/index.js';
import Groups from './grid-group-test.svelte';

type Row = { id: number; country: string; state: string; total: number; qty: number };
type Handle = {
	grid: GridApi<Row>;
	items: Row[];
	groupBy: string[];
	setGroupBy(ids: string[]): void;
	setItems(rows: Row[]): void;
	tools(): GridTool[];
};
const handle = () => (window as unknown as { grouped: () => Handle }).grouped();
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const settle = async () => {
	await wait();
	await frame();
};
const all = <E extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<E>(s)];
const rows = () =>
	all('[data-grid-body] [role="row"]').sort(
		(a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex)
	);
const row = (key: number | string) =>
	document.querySelector<HTMLElement>(
		`[data-grid-body] [role="row"][data-key='${typeof key === 'string' ? `hkg:g:${key}` : key}']`
	)!;
/** The key of a group, from the values of its levels. */
const id = (...values: string[]) => values.map((v) => `\u001f"${v}"`).join('');
const group = (...values: string[]) => row(id(...values));
const cell = (element: HTMLElement, column: string) =>
	element.querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const name = (element: HTMLElement) => cell(element, 'hkg:group');
const toggle = (element: HTMLElement) => element.querySelector<HTMLElement>('.hkg-tg')!;
const box = (element: HTMLElement) => element.querySelector<HTMLElement>('[role="checkbox"]')!;
const headers = () =>
	all('[data-grid-header] [role="columnheader"]').map((h) => h.getAttribute('data-column'));
const grid = () => document.querySelector<HTMLElement>('.hkg')!;
const focused = () => document.activeElement as HTMLElement;
const focusedRow = () => focused().closest<HTMLElement>('[role="row"]')!;
const press = (keys: string) => userEvent.keyboard(keys);
const said = () => document.querySelector('[role="status"]')!.textContent;
const texts = () => rows().map((r) => r.textContent);

async function mount(props: Record<string, unknown> = {}) {
	const log: unknown[][] = [];
	const screen = render(Groups, { log, ...props } as never);
	await settle();
	return { log, screen };
}

describe('Grid groups: rows', () => {
	it('is a treegrid with levels, positions and the count of rows', async () => {
		await mount({ by: ['country', 'state'] });
		expect(grid().getAttribute('role')).toBe('treegrid');
		// The header, 3 countries, 6 states and 24 orders.
		expect(grid().getAttribute('aria-rowcount')).toBe('34');
		const top = group('Argentina');
		expect(top.getAttribute('aria-level')).toBe('1');
		expect(top.getAttribute('aria-expanded')).toBe('true');
		expect(top.getAttribute('aria-posinset')).toBe('1');
		expect(top.getAttribute('aria-setsize')).toBe('3');
		const inner = group('Argentina', 'open');
		expect(inner.getAttribute('aria-level')).toBe('2');
		expect(inner.getAttribute('aria-setsize')).toBe('2');
		expect(row(0).getAttribute('aria-level')).toBe('3');
		expect(row(0).getAttribute('aria-posinset')).toBe('1');
		expect(row(0).getAttribute('aria-setsize')).toBe('4');
		expect(row(0).hasAttribute('aria-expanded')).toBe(false);
		expect(rows().map((r) => Number(r.ariaRowIndex))).toEqual(
			Array.from({ length: rows().length }, (_, i) => i + 2)
		);
	});

	it('shows one column for the groups, with the count and the totals', async () => {
		await mount();
		expect(headers()).toEqual(['pick', 'hkg:group', 'id', 'state', 'total', 'qty']);
		const top = group('Argentina');
		expect(name(top).getAttribute('role')).toBe('rowheader');
		expect(name(top).textContent).toBe('Argentina(8)');
		// 1 + 4 + ... + 22
		expect(cell(top, 'total').textContent).toBe('92');
		expect(cell(top, 'qty').textContent).toBe('8 lines');
		expect(toggle(top).getAttribute('aria-label')).toBe('Collapse Argentina');
	});

	it('shows one column for each level', async () => {
		await mount({ by: ['country', 'state'], display: 'columns' });
		expect(headers()).toEqual([
			'pick',
			'hkg:group:country',
			'hkg:group:state',
			'id',
			'total',
			'qty'
		]);
		expect(cell(group('Argentina'), 'hkg:group:country').textContent).toBe('Argentina(8)');
		expect(cell(group('Argentina', 'open'), 'hkg:group:state').textContent).toBe('open(4)');
		expect(cell(group('Argentina', 'open'), 'hkg:group:country').textContent).toBe('');
	});

	it('shows a group as a row as wide as the grid', async () => {
		await mount({ display: 'rows' });
		const only = group('Argentina').querySelectorAll('[role="gridcell"]');
		expect(only.length).toBe(1);
		expect(only[0].getAttribute('aria-colspan')).toBe('5');
		expect(only[0].textContent).toBe('Argentina(8)Total: 92 · Quantity: 8 lines');
		// A click on the row closes it.
		await userEvent.click(only[0]);
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		await press('{ArrowRight}');
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('true');
	});

	it('keeps the content of a full row in its place when the grid uses the row again', async () => {
		await mount({ display: 'rows', named: true, sticky: true, height: 200, count: 90 });
		const parts = () =>
			all('[data-group] .hkg-full').map((cell) =>
				[...cell.children].filter((e) => !(e as HTMLElement).hidden).map((e) => e.className)
			);
		const first = parts()[0];
		expect(first).toEqual(['hkg-tg', 'hkg-cb', 'hkg-gc', 'hkg-fa']);
		for (const top of [300, 2000, 1000, 0, 900]) {
			grid().scrollTop = top;
			await settle();
			for (const cell of parts()) expect(cell).toEqual(first);
		}
	});

	it('changes its columns while the header of a full row is at the top', async () => {
		await mount({ display: 'rows', sticky: true, height: 200, count: 90 });
		grid().scrollTop = 300;
		await settle();
		expect(all('.hkg-stick [role="row"]').length).toBe(1);
		handle().grid.setHiddenColumns(['state']);
		await settle();
		expect(headers()).toEqual(['pick', 'id', 'total', 'qty']);
		expect(all('.hkg-stick .hkg-full')[0].textContent).toContain('Argentina');
	});

	it('puts the totals of each group and of all rows at the top or at the bottom', async () => {
		await mount({ totals: 'bottom', grand: 'top' });
		expect(rows()[0].getAttribute('data-total')).toBe('');
		expect(name(rows()[0]).textContent).toBe('Total');
		expect(cell(rows()[0], 'total').textContent).toBe('300');
		const after = rows()[1 + 9];
		expect(name(after).textContent).toBe('Total Argentina');
		expect(cell(after, 'total').textContent).toBe('92');
	});

	it('keeps the total of all rows in view', async () => {
		await mount({ grand: 'bottom', pinned: true, height: 200 });
		const fixed = document.querySelector<HTMLElement>('[data-grid-footer] [role="row"]')!;
		expect(cell(fixed, 'total').textContent).toBe('300');
		expect(fixed.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			grid().getBoundingClientRect().bottom + 1
		);
		grid().scrollTop = 1000;
		await settle();
		expect(cell(fixed, 'total').textContent).toBe('300');
		expect(box(fixed)?.checkVisibility() ?? false).toBe(false);
	});

	it('gives a pinned cell of a group row the color of its row', async () => {
		await mount({ pinGroup: true });
		// The styles of a grid that comes later must not take the color away.
		render(Groups, { log: [], count: 3 } as never);
		await settle();
		const top = group('Argentina');
		expect(name(top).getAttribute('data-pinned')).toBe('left');
		expect(getComputedStyle(name(top)).backgroundColor).toBe(getComputedStyle(top).backgroundColor);
		expect(getComputedStyle(name(top)).backgroundColor).not.toBe(
			getComputedStyle(name(row(0))).backgroundColor
		);
	});

	it('keeps the headers of the open groups at the top while their rows scroll', async () => {
		await mount({ by: ['country', 'state'], sticky: true, height: 200, count: 90 });
		grid().scrollTop = 300;
		await settle();
		const stuck = () => all('.hkg-stick [role="row"]');
		expect(stuck().map((r) => r.querySelector('[data-column="hkg:group"]')!.textContent)).toEqual([
			'Argentina(30)',
			'open(15)'
		]);
		expect(stuck()[0].getBoundingClientRect().height).toBe(32);
		expect(document.querySelector('.hkg-stick')!.getAttribute('aria-hidden')).toBe('true');
		// A click on a stuck row goes to the row, and its expander closes it.
		await userEvent.click(stuck()[0].querySelector<HTMLElement>('.hkg-tg')!);
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		expect(focusedRow()).toBe(group('Argentina'));
	});
});

describe('Grid groups: open and close', () => {
	it('closes and opens with the expander, and keeps the focus on the group', async () => {
		const { log } = await mount();
		await userEvent.click(toggle(group('Argentina')));
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		expect(toggle(group('Argentina')).getAttribute('aria-label')).toBe('Expand Argentina');
		expect(row(0)).toBeNull();
		expect(focused()).toBe(name(group('Argentina')));
		expect(log.at(-1)).toEqual(['expanded', { open: true, toggled: [`hkg:g:${id('Argentina')}`] }]);
		await userEvent.click(toggle(group('Argentina')));
		await settle();
		expect(row(0)).not.toBeNull();
	});

	it('gives a click on the name the focus only, and a double click opens or closes', async () => {
		await mount();
		await userEvent.click(name(group('Brasil')), { position: { x: 120, y: 10 } });
		await settle();
		expect(focused()).toBe(name(group('Brasil')));
		expect(group('Brasil').getAttribute('aria-expanded')).toBe('true');
		await userEvent.dblClick(name(group('Brasil')), { position: { x: 120, y: 10 } });
		await settle();
		expect(group('Brasil').getAttribute('aria-expanded')).toBe('false');
	});

	it('does not move the row that the user clicks, also at the end of the list', async () => {
		await mount({ height: 200, count: 60 });
		grid().scrollTop = grid().scrollHeight;
		await settle();
		handle().grid.scrollToRow(`hkg:g:${id('Chile')}`);
		await settle();
		const y = () => group('Chile').getBoundingClientRect().top;
		const before = y();
		await userEvent.click(toggle(group('Chile')));
		await settle();
		expect(y()).toBe(before);
		await userEvent.click(toggle(group('Chile')));
		await settle();
		expect(y()).toBe(before);
	});

	it('follows the keys of a treegrid', async () => {
		await mount({ by: ['country', 'state'] });
		handle().grid.focusRow(`hkg:g:${id('Argentina')}`, 'hkg:group' as never);
		await settle();
		// On the cell with the expander, the arrows open and close.
		await press('{ArrowLeft}');
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		await press('{ArrowRight}');
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('true');
		// Open already: the arrow goes to the next cell, as in each grid.
		await press('{ArrowRight}');
		expect(focused()).toBe(cell(group('Argentina'), 'id'));
		await press('{Enter}');
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		await press('{Enter}');
		await settle();
		// Row focus: left closes, and then goes to the parent.
		await press('{Home}{ArrowDown}');
		await press('{ArrowRight}{ArrowRight}');
		expect(focusedRow()).toBe(group('Argentina', 'open'));
		await press('{Home}{ArrowLeft}');
		expect(focused()).toBe(group('Argentina', 'open'));
		await press('{ArrowLeft}');
		await settle();
		expect(focused()).toBe(group('Argentina', 'open'));
		expect(group('Argentina', 'open').getAttribute('aria-expanded')).toBe('false');
		await press('{ArrowLeft}');
		await settle();
		expect(focused()).toBe(group('Argentina'));
		// `*` opens all the groups of the same parent.
		handle().grid.expansion!.collapse(`hkg:g:${id('Chile')}`);
		await settle();
		await press('*');
		await settle();
		expect(group('Chile').getAttribute('aria-expanded')).toBe('true');
		expect(group('Argentina', 'open').getAttribute('aria-expanded')).toBe('false');
	});

	it('changes the arrows from right to left', async () => {
		await mount({ dir: 'rtl' });
		handle().grid.focusRow(`hkg:g:${id('Argentina')}`, 'hkg:group' as never);
		await settle();
		await press('{ArrowRight}');
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		await press('{ArrowLeft}');
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('true');
	});

	it('opens and closes by code, and gives the state to the application', async () => {
		const { log } = await mount({ by: ['country', 'state'], expanded: 1 });
		const x = handle().grid.expansion!;
		expect(group('Argentina', 'open').getAttribute('aria-expanded')).toBe('false');
		expect(row(0)).toBeNull();
		x.collapseAll();
		await settle();
		expect(rows().length).toBe(3);
		expect(said()).toBeDefined();
		x.expandAll();
		await settle();
		expect(row(0)).not.toBeNull();
		x.expandToLevel(1);
		await settle();
		expect(rows().length).toBe(9);
		expect(x.isExpanded(`hkg:g:${id('Argentina')}`)).toBe(true);
		expect(x.toggle(`hkg:g:${id('Argentina')}`)).toBe(true);
		expect(x.expand('hkg:g:nothing')).toBe(false);
		expect(x.list().length).toBe(9);
		expect(x.list()[0]).toMatchObject({ label: 'Argentina', level: 1, count: 8, field: 'country' });
		expect(x.aggregate(`hkg:g:${id('Argentina')}`, 'total' as never)).toBe(92);
		expect(x.aggregate(null, 'total' as never)).toBe(300);
		expect(x.at(0)).toMatchObject({ kind: 'group' });
		expect(log.filter((l) => l[0] === 'expanded').length).toBe(4);
	});

	it('opens the group of a row that the application shows or focuses', async () => {
		await mount({ expanded: false });
		expect(handle().grid.focusRow(7)).toBe(true);
		await settle();
		expect(row(7)).not.toBeNull();
		expect(group('Brasil').getAttribute('aria-expanded')).toBe('true');
	});
});

describe('Grid groups: selection', () => {
	it('selects the rows of a group, and shows a part as mixed', async () => {
		await mount({ by: ['country', 'state'] });
		await userEvent.click(box(group('Argentina', 'open')));
		await settle();
		expect(box(group('Argentina', 'open')).getAttribute('aria-checked')).toBe('true');
		expect(box(group('Argentina')).getAttribute('aria-checked')).toBe('mixed');
		expect([...handle().grid.selection].sort((a, b) => +a - +b)).toEqual([0, 6, 12, 18]);
		await userEvent.click(box(group('Argentina')));
		await settle();
		expect(handle().grid.selection.size).toBe(8);
		expect(group('Argentina').getAttribute('aria-selected')).toBe('true');
		await userEvent.click(box(group('Argentina')));
		await settle();
		expect(handle().grid.selection.size).toBe(0);
	});

	it('selects only the rows that pass the filter', async () => {
		await mount();
		handle().grid.setFilter((r) => r.total <= 6);
		await settle();
		expect(name(group('Argentina')).textContent).toBe('Argentina(2)');
		expect(cell(group('Argentina'), 'total').textContent).toBe('5');
		await userEvent.click(box(group('Argentina')));
		await settle();
		expect(handle().grid.selection.size).toBe(2);
		handle().grid.setFilter(null);
		await settle();
		expect(box(group('Argentina')).getAttribute('aria-checked')).toBe('mixed');
		expect(cell(group('Argentina'), 'total').textContent).toBe('92');
	});

	it('selects all the rows of a group with groupSelects="all"', async () => {
		await mount({ selects: 'all' });
		handle().grid.setFilter((r) => r.total <= 6);
		await settle();
		await userEvent.click(box(group('Argentina')));
		await settle();
		expect(handle().grid.selection.size).toBe(8);
	});

	it('selects with Space on the row of a group', async () => {
		await mount();
		handle().grid.focusRow(`hkg:g:${id('Chile')}`);
		await settle();
		await press(' ');
		await settle();
		expect(handle().grid.selection.size).toBe(8);
	});
});

describe('Grid groups: changes', () => {
	it('moves a row to its new group after an edit, with the focus', async () => {
		await mount();
		handle().grid.focusRow(3, 'total' as never);
		await settle();
		await press('{Enter}');
		await settle();
		await userEvent.fill(
			document.querySelector<HTMLInputElement>('[data-grid-editor] input')!,
			'100'
		);
		await press('{Enter}');
		await settle();
		expect(cell(group('Argentina'), 'total').textContent).toBe('188');
	});

	it('moves the row when a grouped field changes', async () => {
		await mount({ by: ['country'] });
		const next = handle().items.map((r) => (r.id === 0 ? { ...r, country: 'Chile' } : r));
		handle().setItems(next);
		await settle();
		expect(name(group('Argentina')).textContent).toBe('Argentina(7)');
		expect(name(group('Chile')).textContent).toBe('Chile(9)');
		expect(row(0).getAttribute('aria-posinset')).toBe('1');
		expect(cell(group('Chile'), 'total').textContent).toBe(String(108 + 1));
	});

	it('adds and removes rows', async () => {
		await mount({ height: 1200 });
		const next = handle().items.filter((r) => r.id !== 3);
		next.push({ id: 100, country: 'Peru', state: 'open', total: 5, qty: 1 });
		handle().setItems(next);
		await settle();
		expect(name(group('Argentina')).textContent).toBe('Argentina(7)');
		expect(name(group('Peru')).textContent).toBe('Peru(1)');
		expect(cell(group('Argentina'), 'total').textContent).toBe('88');
		expect(cell(group('Peru'), 'total').textContent).toBe('5');
	});

	it('does not edit a group row', async () => {
		await mount();
		await userEvent.dblClick(cell(group('Argentina'), 'total'));
		await settle();
		expect(document.querySelector('[data-grid-editor]')).toBeNull();
	});

	it('sorts the groups by their totals and by their names', async () => {
		await mount();
		const order = () =>
			rows()
				.filter((r) => r.hasAttribute('data-group'))
				.map((r) => name(r).textContent!.replace(/\(.*/, ''));
		handle().grid.setSort({ column: 'total', direction: 'descending' });
		await settle();
		expect(order()).toEqual(['Chile', 'Brasil', 'Argentina']);
		await userEvent.click(
			document.querySelector<HTMLElement>(
				'[data-column="hkg:group"] [data-grid-sort-trigger], [data-column="hkg:group"] .hkg-st'
			)!
		);
		await settle();
		expect(order()).toEqual(['Argentina', 'Brasil', 'Chile']);
	});

	it('changes the levels with the bound prop, without the callback', async () => {
		const { log } = await mount();
		handle().setGroupBy(['state']);
		await settle();
		expect(name(group('open')).textContent).toBe('open(12)');
		expect(headers()).toContain('country');
		expect(headers()).not.toContain('state');
		expect(log.filter((l) => l[0] === 'groupBy')).toEqual([]);
		handle().grid.expansion!.setGroupBy([]);
		await settle();
		expect(handle().groupBy).toEqual([]);
		expect(grid().getAttribute('aria-rowcount')).toBe('25');
		expect(log.at(-1)).toEqual(['groupBy', []]);
	});

	it('keeps each section with its groups', async () => {
		await mount({ sections: true, height: 1200 });
		const all_ = texts();
		expect(all_[0]).toBe('Block 1');
		expect(all_.filter((t) => t === 'Block 2').length).toBe(1);
		expect(rows().filter((r) => r.hasAttribute('data-group')).length).toBe(6);
		expect(await axeViolations()).toBe('');
	});
});

describe('Grid groups: groups that always show', () => {
	const always = { country: ['Uruguay', 'Chile', 'Bolivia'] };
	const names = () =>
		rows()
			.filter((r) => r.ariaLevel === '1')
			.map((r) => r.textContent!.split(')')[0].trim() + ')');

	it('shows the values without rows, in the order of the list, and the others after them', async () => {
		await mount({ always, height: 1200, display: 'rows' });
		expect(names()).toEqual(['Uruguay(0)', 'Chile(8)', 'Bolivia(0)', 'Argentina(8)', 'Brasil(8)']);
	});

	it.each(['column', 'columns', 'rows'] as const)('opens and closes one: %s', async (display) => {
		await mount({ always, display, totals: 'bottom', grand: 'bottom', sticky: true });
		toggle(group('Uruguay')).click();
		await settle();
		expect(group('Uruguay').getAttribute('aria-expanded')).toBe('false');
		toggle(group('Uruguay')).click();
		await settle();
		expect(group('Uruguay').getAttribute('aria-expanded')).toBe('true');
		expect(await axeViolations(document.body)).toBe('');
	});

	it('works with two levels, and only for the first', async () => {
		await mount({ always, height: 1400, by: ['country', 'state'] });
		expect(group('Bolivia').getAttribute('aria-level')).toBe('1');
		expect(all('[aria-level="2"]').length).toBe(6);
	});

	it('keeps the group when its last row goes and when a row comes', async () => {
		await mount({ always, count: 60, height: 2400, display: 'rows' });
		const { items, setItems } = handle();
		const at = items.findIndex((r) => r.country === 'Chile');
		setItems(items.map((r, i) => (i === at ? { ...r, country: 'Uruguay' } : r)));
		await settle();
		expect(names().slice(0, 3)).toEqual(['Uruguay(1)', 'Chile(19)', 'Bolivia(0)']);
		// A new value must not take the place of an empty group of the list.
		setItems(items.map((r, i) => (i === at ? { ...r, country: 'Perú' } : r)));
		await settle();
		expect(names()).toEqual([
			'Uruguay(0)',
			'Chile(19)',
			'Bolivia(0)',
			'Argentina(20)',
			'Brasil(20)',
			'Perú(1)'
		]);
	});

	it('changes with the list and with the level', async () => {
		const { screen } = await mount({ always, height: 1200, display: 'rows' });
		await screen.rerender({ always: { country: ['Brasil', 'Uruguay'] } } as never);
		await settle();
		expect(names()).toEqual(['Brasil(8)', 'Uruguay(0)', 'Argentina(8)', 'Chile(8)']);
		handle().setGroupBy(['state']);
		await settle();
		expect(names()).toEqual(['open(12)', 'paid(12)']);
	});

	it('has a list of values with no rows at all', async () => {
		await mount({ always, count: 0, display: 'rows' });
		expect(names()).toEqual(['Uruguay(0)', 'Chile(0)', 'Bolivia(0)']);
	});
});

describe('Grid groups: what stays in sight and in reach', () => {
	const root = () => document.querySelector<HTMLElement>('.hkg')!;
	const stops = () => root().querySelectorAll('[tabindex="0"]').length;

	it('shows the last groups when all of them close at the end of the scroll', async () => {
		await mount({ count: 600, by: ['country'], height: 300 });
		handle().grid.expansion!.expandAll();
		await settle();
		root().scrollTop = 1e6;
		await settle();
		handle().grid.expansion!.collapseAll();
		await settle();
		const box = root().getBoundingClientRect();
		const seen = rows().filter((r) => r.getBoundingClientRect().top < box.bottom);
		expect(seen.length).toBeGreaterThan(0);
		expect(seen.at(-1)!.getBoundingClientRect().bottom).toBeGreaterThan(box.top);
	});

	it('has a tab stop after the row with the focus goes and no row is left', async () => {
		await mount({});
		group('Chile').focus();
		handle().setItems([]);
		await settle();
		expect(stops()).toBeGreaterThan(0);
		expect(root().contains(document.activeElement)).toBe(true);
	});

	it('leaves the focus on a control of the application in a group', async () => {
		await mount({ named: true });
		const control = document.createElement('button');
		group('Chile').querySelector('[role="rowheader"]')!.append(control);
		await userEvent.click(control);
		expect(document.activeElement).toBe(control);
	});
});

describe('Grid groups: the names in the column of the rows', () => {
	it('puts the group, its totals and its rows in the columns of the application', async () => {
		await mount({ display: 'inline', totals: 'bottom' });
		expect(all('[role="columnheader"]').some((h) => h.dataset.column === 'hkg:group')).toBe(false);
		const cell = toggle(group('Argentina')).closest<HTMLElement>('[role="rowheader"]')!;
		expect(cell.dataset.column?.startsWith('hkg:')).toBe(false);
		toggle(group('Argentina')).click();
		await settle();
		expect(group('Argentina').getAttribute('aria-expanded')).toBe('false');
		expect(await axeViolations(document.body)).toBe('');
	});

	it('keeps the focus in a total row when the data change', async () => {
		await mount({ totals: 'bottom', height: 1200 });
		const total = () => document.activeElement?.closest<HTMLElement>('[role="row"]')?.dataset.key;
		const row = rows().find((r) => r.dataset.key?.startsWith('hkg:t:'))!;
		row.querySelector<HTMLElement>('[data-column="hkg:group"]')!.click();
		await settle();
		const before = total();
		const { items, setItems } = handle();
		setItems([{ ...items[0], id: 9999 }, ...items]);
		await settle();
		expect(before).toBeTruthy();
		expect(total()).toBe(before);
	});
});

describe('Grid groups: copy, tools and the panel', () => {
	it('copies group rows with their values, and does not change them', async () => {
		const { log } = await mount();
		await (cdp() as unknown as { send(m: string, p: object): Promise<void> }).send(
			'Browser.grantPermissions',
			{ permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }
		);
		handle().grid.ranges!.select([
			{
				anchor: { key: `hkg:g:${id('Argentina')}`, column: 'hkg:group' as never },
				focus: { key: 0, column: 'total' as never }
			}
		]);
		expect(handle().grid.ranges!.copy().split(/\r?\n/)).toEqual([
			'Argentina\t\t\t92',
			'\t0\topen\t1'
		]);
		const result = await handle().grid.ranges!.paste('x');
		expect(result).toBeDefined();
		expect(log.filter((l) => l[0] === 'edit')).toEqual([]);
	});

	it('lists the groups for an agent, also the closed ones', async () => {
		await mount({ expanded: false });
		const tools = handle().tools();
		const tool = (n: string) => tools.find((t) => t.name === `orders_${n}`)!;
		const list = await tool('groups').execute({ columns: ['total'] });
		expect(list).toMatchObject({ ok: true, groupCount: 3, total: { total: 300 } });
		expect((list.groups as unknown[])[0]).toMatchObject({
			name: 'Argentina',
			count: 8,
			open: false,
			totals: { total: 92 }
		});
		expect(await tool('query').execute({ limit: 2 })).toMatchObject({ total: 24 });
		await tool('expand').execute({ all: true });
		await settle();
		expect(row(0)).not.toBeNull();
	});

	it('changes the levels in the panel with the keyboard', async () => {
		await mount({ panel: true, by: ['country'] });
		const panel = document.querySelector<HTMLElement>('[data-grid-group-panel]')!;
		const levels = () =>
			all('[data-grid-group-level]').map((l) => l.getAttribute('data-grid-group-level'));
		panel.querySelector<HTMLElement>('[data-grid-group-add]')!.focus();
		await press('{Enter}');
		await settle();
		await press('{Enter}');
		await wait(100);
		expect(levels().length).toBe(2);
		expect(said()).toContain('Rows grouped by Country');
		panel.querySelector<HTMLElement>('[data-sortable-handle], [role="button"]')!.focus();
		await press('{Delete}');
		await wait(100);
		expect(levels().length).toBe(1);
		expect(panel.contains(focused())).toBe(true);
		await userEvent.click(panel.querySelector<HTMLElement>('[data-grid-group-remove]')!);
		await wait(100);
		expect(levels()).toEqual([]);
		expect(panel.textContent).toContain('Drag a column header here to group');
	});

	it('adds a level when the user drags a header to the panel', async () => {
		await mount({ panel: true, by: ['country'] });
		const header = document.querySelector<HTMLElement>('[data-grid-header] [data-column="state"]')!;
		const panel = document.querySelector<HTMLElement>('[data-grid-group-panel]')!;
		await userEvent.dragAndDrop(header, panel);
		await wait(100);
		expect(handle().groupBy).toEqual(['country', 'state']);
	});

	it('speaks Spanish', async () => {
		await mount({ locale: 'es', panel: true });
		expect(toggle(group('Argentina')).getAttribute('aria-label')).toBe('Contraer Argentina');
		expect(document.querySelector('[data-grid-group-panel]')!.textContent).toContain(
			'Grupos de filas'
		);
	});

	it('has no violation of axe', async () => {
		await mount({ by: ['country', 'state'], panel: true, grand: 'bottom', sticky: true });
		expect(await axeViolations()).toBe('');
	});
});

describe('Grid groups: the first HTML', () => {
	const data = [
		{ id: 1, country: 'Chile', parent: null, total: 2 },
		{ id: 2, country: 'Chile', parent: 1, total: 3 }
	];
	const columns = [
		{ accessorKey: 'country', header: 'Country' },
		{ accessorKey: 'total', header: 'Total', aggregate: 'sum' }
	];
	const html = (options: object) => {
		const host = document.createElement('div');
		host.innerHTML = renderToString({ data, columns, label: 'Orders', ...options } as never);
		return {
			role: host.firstElementChild!.getAttribute('role'),
			count: host.firstElementChild!.getAttribute('aria-rowcount'),
			rows: [...host.querySelectorAll('.hkg-first-body > [role="row"]')].map((r) => [
				r.getAttribute('aria-level'),
				...[...r.children].map((c) => c.textContent)
			])
		};
	};

	it('has the group rows, the levels and the totals', () => {
		expect(html({ grouping, groupBy: ['country'] })).toEqual({
			role: 'treegrid',
			count: '4',
			rows: [
				['1', 'Chile(2)', '5'],
				['2', '', '2'],
				['2', '', '3']
			]
		});
		expect(html({ grouping, groupBy: ['country'], groupDisplay: 'rows' }).rows[0]).toEqual([
			'1',
			'Chile(2)'
		]);
	});

	it('has the rows of a tree, and of a grid with details', () => {
		expect(html({ tree, parentKey: 'parent' }).rows).toEqual([
			['1', 'Chile', '3'],
			['2', 'Chile', '3']
		]);
		expect(html({ detail }).rows).toEqual([
			['1', 'Chile', '2'],
			['1', 'Chile', '3']
		]);
	});
});
