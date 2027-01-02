import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { ChartModel, GridApi } from './index.js';
import Charts from './grid-chart-test.svelte';

type Order = {
	id: number;
	country: string;
	status: string;
	date: Date;
	total: number;
	qty: number;
};
type Handle = {
	grid: GridApi<Order>;
	model: ChartModel;
	setItems(items: Order[]): void;
	items(): Order[];
};
const handle = () => (window as unknown as { charted: () => Handle }).charted();
const chart = () => handle().grid.chart!;
const all = <E extends Element = HTMLElement>(s: string, of: ParentNode = document) => [
	...of.querySelectorAll<E>(s)
];
const panel = () => document.querySelector<HTMLElement>('[data-grid-chart]')!;
const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
/** The names of the points of the chart of a part. */
const points = (of: ParentNode = panel()) =>
	all<SVGElement>('[data-point]', of).map((e) => e.getAttribute('aria-label'));
const notice = () => clean(panel().querySelector('.hkg-gc-notice')?.textContent);
const cell = (key: number, column: string) =>
	document.querySelector<HTMLElement>(`[role="row"][data-key="${key}"] [data-column="${column}"]`)!;
const item = (name: string, role = 'menuitem') =>
	all(`[role="${role}"]`).find((e) => clean(e.textContent) === name);
const button = (name: string, of: ParentNode = document) =>
	all<HTMLElement>('button', of).find(
		(b) => (b.getAttribute('aria-label') ?? clean(b.textContent)) === name
	)!;
const combobox = (name: string, of: ParentNode = document) =>
	all<HTMLElement>('[role="combobox"]', of).find(
		(b) =>
			(b.getAttribute('aria-label') ??
				clean(b.parentElement?.querySelector('label')?.textContent)) === name
	)!;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');

async function mount(props: Record<string, unknown> = {}) {
	const log: ChartModel[] = [];
	const screen = render(Charts, { log, ...props } as never);
	await expect.poll(() => document.querySelector('[role="gridcell"]')).not.toBeNull();
	return { log, screen };
}

describe('the chart of a grid', () => {
	it('guesses the categories, the series and the summary from the columns', async () => {
		await mount();
		await expect
			.poll(() => points())
			.toEqual([
				'Country Argentina, Total 220',
				'Country Chile, Total 260',
				'Country Peru, Total 300'
			]);
		expect(all('[data-bar]', panel())).toHaveLength(3);
		expect(await axeViolations()).toBe('');
	});

	it('follows the items, the filter and the sort', async () => {
		await mount({ model: { category: 'country', series: ['total'] } });
		await expect.poll(() => points().length).toBe(3);

		handle().setItems(
			handle()
				.items()
				.map((o) => (o.id === 0 ? { ...o, total: 1000 } : o))
		);
		await expect.poll(() => points()[0]).toBe('Country Argentina, Total 1,210');

		handle().grid.filtering!.set({ field: 'status', op: 'equals', value: 'paid' });
		await expect
			.poll(() => points())
			.toEqual([
				'Country Chile, Total 100',
				'Country Argentina, Total 140',
				'Country Peru, Total 180'
			]);

		handle().grid.filtering!.set(undefined);
		handle().grid.setSort({ column: 'country', direction: 'descending' });
		await expect.poll(() => points()[0]).toBe('Country Peru, Total 300');
	});

	it('counts and averages, and names the series with its summary', async () => {
		await mount({ model: { category: 'status', series: ['$count'] } });
		await expect
			.poll(() => points())
			.toEqual(['Status open, Count of rows 6', 'Status paid, Count of rows 6']);
		chart().set({ category: 'status', series: ['total'], aggregate: 'avg' });
		await expect
			.poll(() => points())
			.toEqual(['Status open, Average of Total 60', 'Status paid, Average of Total 70']);
	});

	it('draws each type', async () => {
		await mount({ model: { category: 'country', series: ['total', 'qty'] } });
		await expect.poll(() => all('[data-bar]', panel()).length).toBe(6);
		const drawn = async (type: ChartModel['type']) => {
			chart().set({ category: 'country', series: ['total', 'qty'], type });
			await expect
				.poll(() =>
					panel().querySelector('[data-grid-chart-view]')?.getAttribute('data-grid-chart-view')
				)
				.toBe(type);
			return new Set(all('[data-mark]', panel()).map((m) => m.getAttribute('data-mark')));
		};
		expect(await drawn('line')).toContain('line');
		expect(await drawn('area')).toContain('area');
		expect(await drawn('combined')).toEqual(new Set(['bar', 'line']));
		expect(await drawn('pie')).toContain('arc');
		// A pie has one series, and its legend names the categories.
		expect(all('[data-legend-item]', panel()).map((e) => clean(e.textContent))).toEqual([
			'Peru',
			'Chile',
			'Argentina'
		]);
		chart().set({ type: 'scatter', category: 'qty', series: ['total'] });
		await expect.poll(() => all('[data-mark="dot"] [data-point]', panel()).length).toBe(12);
	});

	it('draws the dates on a time axis, one point for each day', async () => {
		await mount({ model: { category: 'date', series: ['total'] } });
		await expect.poll(() => all('[data-mark="line"] [data-point]', panel()).length).toBe(12);
		expect(points()[0]).toContain('10');
	});

	it('reduces large data and says how', async () => {
		const data = Array.from({ length: 400 }, (_, i) => ({
			id: i,
			country: `c${i % 50}`,
			status: 'open',
			date: new Date(2020, 0, 1 + i * 3),
			total: i % 50,
			qty: i
		}));
		await mount({ data, model: { category: 'country', series: ['total'] } });
		await expect.poll(() => all('[data-bar]', panel()).length).toBe(40);
		expect(notice()).toBe('The 40 largest of 50 categories.');
		// With a sort, the first ones are what the user asked for.
		handle().grid.setSort({ column: 'country', direction: 'ascending' });
		await expect.poll(notice).toBe('The first 40 of 50 categories.');
		chart().set({ category: 'country', series: ['total'], type: 'pie' });
		await expect.poll(() => all('[data-mark="arc"] [data-point]', panel()).length).toBe(8);
		expect(notice()).toBe('"Other" has 43 categories.');
		chart().set({ category: 'date', series: ['total'] });
		await expect.poll(notice).toBe('The dates are grouped by month.');
		chart().set({ category: 'qty', series: ['total'], type: 'bar' });
		await expect.poll(notice).toBe('The numbers are grouped in equal intervals.');
		chart().set({ type: 'scatter', category: 'qty', series: ['total', 'total', 'total', 'total'] });
		await expect.poll(notice).toMatch(/of 1,600 points show/);
	});

	it('takes the groups of the rows and the pivot', async () => {
		await mount({ model: { series: ['total'] } });
		handle().grid.expansion!.setGroupBy(['status']);
		await expect.poll(() => points()).toEqual(['Status open, Total 360', 'Status paid, Total 420']);
		// A closed group is in the chart too.
		handle().grid.expansion!.collapseAll();
		await expect.poll(() => points().length).toBe(2);

		handle().grid.expansion!.setGroupBy([]);
		handle().grid.pivot!.set({
			rows: ['country'],
			columns: ['status'],
			values: [{ field: 'total', fn: 'sum' }]
		});
		handle().grid.pivot!.toggle(true);
		await expect.poll(() => points().length).toBe(6);
		expect(points()[0]).toContain('Argentina');
		expect(points()[0]).toContain('open');
	});

	it('charts the selected cells from the menu of a cell, and keeps them', async () => {
		await mount({ panel: false });
		await userEvent.click(cell(0, 'country'));
		await userEvent.click(cell(3, 'total'), { modifiers: ['Shift'] });
		// The menu keeps the selected cells.
		await userEvent.click(cell(1, 'status'), { button: 'right' });
		await expect.poll(() => item('Chart')).toBeDefined();
		expect(handle().grid.ranges!.selected[0]!.focus.key).toBe(3);
		await userEvent.click(item('Chart')!);
		await expect.poll(() => dialog()).not.toBeNull();
		await expect.poll(() => points(dialog()!).length).toBe(3);
		expect(points(dialog()!)[0]).toBe('Country Argentina, Total 50');
		expect(handle().model.source).toBe('range');
		expect(await axeViolations()).toBe('');

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => dialog()).toBeNull();
		await expect.poll(() => document.activeElement?.getAttribute('data-column')).toBe('status');

		// One cell is selected again: the chart stays on its cells, and shows their new values.
		await userEvent.click(cell(5, 'qty'));
		handle().setItems(
			handle()
				.items()
				.map((o) => (o.id === 0 ? { ...o, total: 500 } : o))
		);
		await userEvent.click(cell(5, 'qty'));
		chart().open();
		await expect
			.poll(() => (dialog() ? points(dialog()!)[0] : ''))
			.toBe('Country Argentina, Total 540');
	});

	it('has no menu item for one cell', async () => {
		await mount({ panel: false });
		await userEvent.click(cell(1, 'status'), { button: 'right' });
		await expect.poll(() => item('Copy')).toBeDefined();
		expect(item('Chart')).toBeUndefined();
	});

	it('filters the grid with a click or a key on a category, when the model asks for it', async () => {
		await mount({ model: { category: 'country', series: ['total'], crossFilter: true } });
		const bar = (k: number) => all<SVGElement>('[data-bar]', panel())[k]!;
		await expect.poll(() => all('[data-bar]', panel()).length).toBe(3);
		await userEvent.click(bar(1));
		await expect.poll(() => handle().grid.count).toBe(4);
		expect(handle().grid.filtering!.model).toEqual({
			field: 'country',
			op: 'in',
			value: ['Chile']
		});
		// The chart keeps all its categories, and the other ones fade.
		await expect.poll(() => bar(0).hasAttribute('data-muted')).toBe(true);
		expect(points()).toHaveLength(3);
		expect(bar(1).hasAttribute('data-muted')).toBe(false);

		bar(2).focus();
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => handle().grid.filtering!.model)
			.toEqual({
				field: 'country',
				op: 'in',
				value: ['Peru']
			});
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => handle().grid.count).toBe(12);
		expect(handle().grid.filtering!.model).toBeUndefined();
		expect(all('[data-muted]', panel())).toHaveLength(0);
	});

	it('keeps the filter of the user when the click goes away', async () => {
		await mount({ model: { category: 'country', series: ['total'], crossFilter: true } });
		handle().grid.filtering!.set({ field: 'country', op: 'notIn', value: ['Peru'] });
		await expect.poll(() => points().length).toBe(2);
		await userEvent.click(all<SVGElement>('[data-bar]', panel())[0]!);
		await expect.poll(() => handle().grid.count).toBe(4);
		await userEvent.click(all<SVGElement>('[data-bar]', panel())[0]!);
		await expect
			.poll(() => handle().grid.filtering!.model)
			.toEqual({
				field: 'country',
				op: 'notIn',
				value: ['Peru']
			});
	});

	it('changes its model with the controls, by keyboard', async () => {
		const { log } = await mount();
		await expect.poll(() => combobox('Chart type', panel())).toBeDefined();
		combobox('Chart type', panel()).focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('option');
		await userEvent.keyboard('{ArrowDown}{Enter}');
		await expect.poll(() => log.at(-1)).toEqual({ type: 'line' });
		expect(handle().model).toEqual({ type: 'line' });
		await expect.poll(() => all('[data-mark="line"]', panel()).length).toBe(1);

		await userEvent.click(button('Settings', panel()));
		await expect.poll(() => combobox('Categories', panel())).toBeDefined();
		await userEvent.click(combobox('Categories', panel()));
		await userEvent.click(item('Status', 'option')!);
		await expect.poll(() => log.at(-1)).toEqual({ type: 'line', category: 'status' });
		await userEvent.click(combobox('Series', panel()));
		await userEvent.click(item('Qty', 'option')!);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => log.at(-1)?.series).toEqual(['total', 'qty']);
		await userEvent.fill(panel().querySelector('input.hkg-in')!, 'Sales');
		await expect.poll(() => clean(panel().querySelector('figcaption')?.textContent)).toBe('Sales');
		expect(await axeViolations()).toBe('');

		await userEvent.click(button('Data table', panel()));
		await expect
			.poll(() =>
				all('table th', panel())
					.map((th) => clean(th.textContent))
					.join()
			)
			.toContain('Qty');
	});

	it('gives its image as SVG and PNG, with its title and legend', async () => {
		await mount({
			model: { category: 'country', series: ['total', 'qty'], title: 'Sales' }
		});
		const svg = new DOMParser().parseFromString(await chart().svg(), 'image/svg+xml');
		const texts = all('text', svg).map((t) => t.textContent);
		expect(texts).toEqual(expect.arrayContaining(['Sales', 'Total', 'Qty', 'Argentina']));
		expect((await chart().png()).type).toBe('image/png');
		// The image leaves nothing in the page.
		expect(all('[data-grid-chart-view]')).toHaveLength(1);
	});

	it('has Spanish texts', async () => {
		await mount({ locale: 'es-AR', model: { series: ['$count'] } });
		await expect.poll(() => combobox('Tipo de gráfico', panel())).toBeDefined();
		expect(points()[0]).toBe('Country Argentina, Cantidad de filas 4');
		expect(panel().getAttribute('aria-label')).toBe('Gráfico');
	});

	it('says why it has no chart', async () => {
		await mount({ model: { source: 'range' } });
		await expect
			.poll(() => clean(panel().querySelector('[role="status"]')?.textContent))
			.toBe('Select two or more cells to make a chart of them.');
		chart().set({ source: 'groups' });
		await expect
			.poll(() => clean(panel().querySelector('[role="status"]')?.textContent))
			.toBe('Group the rows to make a chart of the groups.');
	});
});
