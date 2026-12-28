import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { GridApi, GridTool, PivotModel } from './index.js';
import { cube } from './pivot/engine.js';
import Pivot from './grid-pivot-test.svelte';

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
	model: PivotModel<Order>;
	set(model: PivotModel<Order>): void;
	setItems(items: Order[]): void;
	items(): Order[];
	tools(access?: 'read'): GridTool[];
};
const handle = () => (window as unknown as { pivoted: () => Handle }).pivoted();
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await wait();
	await handle().grid.pivot!.settled();
	await wait();
	await frame();
};
const all = <E extends Element = HTMLElement>(s: string, of: ParentNode = document) => [
	...of.querySelectorAll<E>(s)
];
const pivot = () => document.querySelector<HTMLElement>('[data-grid-pivot] .hkg')!;
const plain = () => document.querySelector<HTMLElement>('[data-grid-root] > .hkg')!;
const clean = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
/** The header cells, without the button of their menu. */
const headers = () =>
	all('[role="columnheader"]', pivot()).map((h) => clean(h.textContent).replace(/⋮$/, '').trim());
/** The rows of the body and of the total, each one as the texts of its cells. */
const rows = () =>
	all('[role="row"]', pivot())
		.filter((r) => r.querySelector('[role="rowheader"]'))
		.sort((a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex))
		.map((r) => all('[role="gridcell"], [role="rowheader"]', r).map((c) => clean(c.textContent)));
const rowNamed = (name: string) =>
	all('[role="row"]', pivot()).find(
		(r) => clean(r.querySelector('[data-column="pv:rows"]')?.textContent) === name
	)!;
const cell = (name: string, column: string) =>
	rowNamed(name).querySelector<HTMLElement>(`[data-column='${column}']`)!;
const header = (text: string) =>
	all('[role="columnheader"]', pivot()).find((h) => clean(h.textContent).startsWith(text))!;
const button = (name: string) =>
	all<HTMLElement>('button, [role="button"]').find(
		(b) => (b.getAttribute('aria-label') ?? clean(b.textContent)) === name
	)!;
const items = (role = 'menuitem') => all(`[role="${role}"]`).map((e) => clean(e.textContent));
const item = (name: string, role = 'menuitem') =>
	all(`[role="${role}"]`).find((e) => clean(e.textContent) === name)!;
const box = (name: string) => all('[role="checkbox"]').find((e) => e.ariaLabel === name)!;
const chips = (area: string) =>
	all(`[data-pivot-area="${area}"] [data-pivot-entry]`).map((e) =>
		clean(e.querySelector('[data-sortable-handle]')?.textContent)
	);
const news = () =>
	clean(document.querySelector('[data-grid-pivot-panel] [role="status"]')?.textContent);
const focused = () => document.activeElement as HTMLElement;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');

async function mount(props: Record<string, unknown> = {}) {
	const log: PivotModel<Order>[] = [];
	const screen = render(Pivot, { log, ...props } as never);
	await settle();
	return { log, screen };
}

describe('Grid pivot: the view', () => {
	it('shows the rows, the generated columns and the totals', async () => {
		await mount();
		expect(plain().style.display).toBe('none');
		expect(pivot().getAttribute('aria-label')).toBe('Orders, pivot');
		expect(headers()).toEqual(
			expect.arrayContaining(['Sum of Total', 'Country', 'open', 'paid', 'void', 'Grand total'])
		);
		// Argentina has the orders 0, 2, 4, 6, 8 and 10: 10, 30, 50, 70, 90 and 110.
		expect(rows()).toEqual([
			['Argentina', '$80', '$160', '$120', '$360'],
			['Chile', '$140', '$100', '$180', '$420'],
			['Grand total', '$220', '$260', '$300', '$780']
		]);
	});

	it('gives several values their own headers, with percentages and counts', async () => {
		await mount({
			model: {
				columns: ['status'],
				rows: ['country'],
				values: [{ field: 'total', fn: 'sum', showAs: 'percentOfRowTotal' }, { fn: 'count' }]
			}
		});
		expect(headers()).toContain('Sum of Total (% of the row total)');
		expect(headers()).toContain('Count of rows');
		expect(rows()[0].slice(0, 3)).toEqual(['Argentina', '22.2%', '2']);
		expect(rows()[0].slice(-2)).toEqual(['100%', '6']);
	});

	it('nests rows and columns, and a collapsed column group shows its total', async () => {
		await mount({
			model: {
				rows: ['country', 'status'],
				columns: [
					{ field: 'date', by: 'year' },
					{ field: 'date', by: 'quarter' }
				],
				values: [{ field: 'total', fn: 'sum' }]
			}
		});
		expect(pivot().getAttribute('role')).toBe('treegrid');
		expect(header('2023')).toBeDefined();
		expect(header('Q1')).toBeDefined();
		expect(rowNamed('Argentina').getAttribute('aria-expanded')).toBe('true');
		await userEvent.click(header('2023').querySelector('button')!);
		await settle();
		expect(handle().model.collapsed).toEqual(['pv:g:[2023]']);
		expect(header('Total')).toBeDefined();
		// 2023 holds the orders 0 to 5.
		expect(clean(cell('Argentina', 'pv:[2023]:0').textContent)).toBe('$90');
		await userEvent.click(rowNamed('Argentina').querySelector('.hkg-tg')!);
		await settle();
		expect(rowNamed('Argentina').getAttribute('aria-expanded')).toBe('false');
		expect(handle().model.expanded).toBeDefined();
	});

	it('sorts the rows by a generated column', async () => {
		await mount();
		await userEvent.click(header('paid').querySelector('button')!);
		await settle();
		expect(rows().map((r) => r[0])).toEqual(['Chile', 'Argentina', 'Grand total']);
		expect(handle().model.sort).toEqual({ column: 'pv:["paid"]:0', direction: 'ascending' });
	});

	it('filters the items before the pivot, and follows new items', async () => {
		await mount({
			model: {
				rows: ['country'],
				values: [{ field: 'total', fn: 'sum' }],
				filters: [{ field: 'status', values: ['paid'] }]
			}
		});
		expect(rows()).toEqual([
			['Argentina', '$160'],
			['Chile', '$100'],
			['Grand total', '$260']
		]);
		handle().setItems(handle().items().slice(0, 6));
		await settle();
		expect(rows()).toEqual([
			['Argentina', '$50'],
			['Chile', '$20'],
			['Grand total', '$70']
		]);
	});

	it('keeps the state of the plain grid while the pivot shows', async () => {
		await mount({ model: {} });
		const grid = handle().grid;
		expect(grid.pivot!.active).toBe(false);
		expect(pivot()).toBeNull();
		const country = () =>
			all('[role="columnheader"]', plain()).find((h) =>
				clean(h.textContent).startsWith('Country')
			)!;
		await userEvent.click(country().querySelector('button')!);
		await settle();
		const sorted = () =>
			all('[role="gridcell"][data-column="country"]', plain()).map((c) => c.textContent);
		const before = sorted();
		handle().set({ rows: ['status'], values: [{ field: 'qty', fn: 'max' }] });
		await settle();
		expect(plain().style.display).toBe('none');
		expect(rows()[0]).toEqual(['open', '4']);
		grid.pivot!.toggle(false);
		await settle();
		expect(pivot()).toBeNull();
		expect(plain().style.display).toBe('');
		expect(sorted()).toEqual(before);
		expect(country().getAttribute('aria-sort')).toBe('ascending');
		grid.pivot!.toggle(true);
		await settle();
		expect(rows()[0]).toEqual(['open', '4']);
	});

	it('moves the focus with the view, between the pivot and the plain grid', async () => {
		await mount();
		cell('Argentina', 'pv:["paid"]:0').focus();
		handle().grid.pivot!.toggle(false);
		await settle();
		expect(plain().contains(focused())).toBe(true);
		handle().grid.pivot!.toggle(true);
		await settle();
		await expect.poll(() => pivot().contains(focused())).toBe(true);
	});

	it('shows the source rows of a cell with a double click and with Enter', async () => {
		await mount();
		await userEvent.dblClick(cell('Argentina', 'pv:["paid"]:0'));
		await expect.poll(dialog).not.toBeNull();
		expect(clean(dialog()!.textContent)).toContain('Source rows: Argentina, paid');
		expect(clean(dialog()!.textContent)).toContain('Sum of Total: $160 · 2 rows');
		await expect
			.poll(() =>
				all('[role="gridcell"][data-column="total"]', dialog()!).map((c) => c.textContent)
			)
			.toEqual(['$50', '$110']);
		expect(await axeViolations()).toBe('');
		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
		await expect.poll(focused).toBe(cell('Argentina', 'pv:["paid"]:0'));
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await expect.poll(dialog).not.toBeNull();
		expect(clean(dialog()!.textContent)).toContain('Argentina, void');
		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
	});

	it('gives the source rows to your function, and the api gives them too', async () => {
		const seen: unknown[] = [];
		await mount({ drill: (found: unknown) => seen.push(found) });
		await userEvent.dblClick(cell('Chile', 'pv:["open"]:0'));
		await settle();
		expect(seen).toMatchObject([
			{ rowPath: ['Chile'], columnPath: ['open'], value: 140, text: '$140' }
		]);
		expect(dialog()).toBeNull();
		const row = rowNamed('Chile').dataset.key!;
		const found = handle().grid.pivot!.drill(row, 'pv:total:0')!;
		expect(found.rows.map((r) => r.total)).toEqual([20, 40, 60, 80, 100, 120]);
	});

	it('gives the source rows one time for two taps of a finger', async () => {
		const seen: unknown[] = [];
		await mount({ drill: (found: unknown) => seen.push(found) });
		const session = cdp() as unknown as { send(m: string, p: unknown): Promise<unknown> };
		const outer = window.frameElement!.getBoundingClientRect();
		const scale = outer.width / window.innerWidth;
		const box = cell('Chile', 'pv:["open"]:0').getBoundingClientRect();
		const point = {
			x: outer.x + (box.x + box.width / 2) * scale,
			y: outer.y + (box.y + box.height / 2) * scale
		};
		await session.send('Emulation.setTouchEmulationEnabled', { enabled: true });
		try {
			for (let i = 0; i < 2; i++) {
				await session.send('Input.dispatchTouchEvent', {
					type: 'touchStart',
					touchPoints: [point]
				});
				await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
				await wait();
			}
			await settle();
			expect(seen).toHaveLength(1);
		} finally {
			await session.send('Emulation.setTouchEmulationEnabled', { enabled: false });
		}
	});

	it('says why it shows no columns when there are too many', async () => {
		await mount({ limit: 2 });
		expect(document.querySelector('[data-grid-pivot] [role="alert"]')!.textContent).toContain(
			'This pivot has 3 columns, and the limit is 2.'
		);
		expect(handle().grid.pivot!.result).toEqual({ rows: 0, columns: 0, tooMany: 3 });
	});

	it('speaks Spanish', async () => {
		await mount({ locale: 'es-AR' });
		expect(headers()).toEqual(expect.arrayContaining(['Suma de Total', 'Total general']));
		expect(pivot().getAttribute('aria-label')).toBe('Orders, tabla dinámica');
	});

	it('has no violation of axe', async () => {
		await mount({
			model: {
				rows: ['country', 'status'],
				columns: [{ field: 'date', by: 'year' }],
				values: [
					{ field: 'total', fn: 'sum' },
					{ field: 'qty', fn: 'avg' }
				]
			}
		});
		expect(await axeViolations()).toBe('');
	});

	it('calculates a large pivot in parts, and tells it with a progress bar', async () => {
		const data = Array.from({ length: 60000 }, (_, i) => ({
			id: i,
			country: `Customer ${(i * 7919) % 60000}`,
			status: `s${i % 40}`,
			date: new Date(2024, 0, 1),
			total: 1,
			qty: 1
		}));
		await mount({ data, model: {} });
		handle().set({
			rows: ['country'],
			columns: ['status'],
			values: [{ field: 'total', fn: 'sum' }]
		});
		await expect.poll(() => handle().grid.pivot!.busy).toBe(true);
		await expect.poll(() => document.querySelector('[role="progressbar"]')).not.toBeNull();
		await settle();
		expect(handle().grid.pivot!.busy).toBe(false);
		expect(document.querySelector('[role="progressbar"]')).toBeNull();
		expect(handle().grid.pivot!.result).toEqual({ rows: 60000, columns: 41 });
		expect(rows()[1][0]).toBe('Customer 1');
		expect(rows()[10][0]).toBe('Customer 10');
	}, 30000);
});

describe('Grid pivot: the engine', () => {
	it('sorts a list that is longer than one part', () => {
		const names = Array.from({ length: 9000 }, (_, i) => `n${(i * 6007) % 9000}`);
		const work = cube({
			items: names,
			rows: [{ get: (row) => row as string }],
			columns: [],
			measures: []
		});
		let step = work.next();
		while (!step.done) step = work.next();
		const { rows: nodes, rowRoots } = step.value;
		expect(rowRoots.map((id) => nodes[id].value)).toEqual(
			[...names].sort(new Intl.Collator(undefined, { numeric: true }).compare)
		);
	});
});

describe('Grid pivot: the panel', () => {
	it('shows the fields and the areas, and has no violation of axe', async () => {
		await mount({ panel: true });
		expect(box('Country').getAttribute('aria-checked')).toBe('true');
		expect(box('Qty').getAttribute('aria-checked')).toBe('false');
		expect(chips('rows')).toEqual(['Country']);
		expect(chips('columns')).toEqual(['Status']);
		expect(chips('values')).toEqual(['Sum of Total']);
		expect(await axeViolations()).toBe('');
	});

	it('adds with the menu and the checkbox, and says each change', async () => {
		const { log } = await mount({ panel: true });
		await userEvent.click(button('Add Date'));
		await expect.poll(() => items().length).toBe(4);
		await userEvent.click(item('Add to Columns'));
		await settle();
		expect(chips('columns')).toEqual(['Status', 'Date (year)']);
		expect(news()).toBe('Date added to Columns, 2 of 2');
		expect(log.at(-1)!.columns).toEqual(['status', { field: 'date', by: 'year' }]);
		await userEvent.click(box('Qty'));
		await settle();
		expect(chips('values')).toEqual(['Sum of Total', 'Sum of Qty']);
		await userEvent.click(box('Qty'));
		await settle();
		expect(chips('values')).toEqual(['Sum of Total']);
		expect(news()).toBe('Qty removed from Pivot mode');
	});

	it('does each change with the keyboard alone, and keeps the focus', async () => {
		await mount({ panel: true });
		const options = () => button('Options of Country');
		options().focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => items()).toContain('Move to Columns');
		item('Move to Columns').focus();
		await userEvent.keyboard('{Enter}');
		await settle();
		expect(chips('rows')).toEqual([]);
		expect(chips('columns')).toEqual(['Status', 'Country']);
		expect(news()).toBe('Country moved to Columns, 2 of 2');
		await expect.poll(focused).toBe(options());
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => items()).toContain('Move up');
		item('Move up').focus();
		await userEvent.keyboard('{Enter}');
		await settle();
		expect(chips('columns')).toEqual(['Country', 'Status']);
		await expect.poll(focused).toBe(options());
		// Delete on the handle removes the field.
		document
			.querySelector<HTMLElement>('[data-pivot-entry="columns:country:0"] [data-sortable-handle]')!
			.focus();
		await userEvent.keyboard('{Delete}');
		await settle();
		expect(chips('columns')).toEqual(['Status']);
		await expect
			.poll(() => focused().closest('[data-pivot-entry]')?.getAttribute('data-pivot-entry'))
			.toBe('columns:status:0');
	});

	it('moves a field with a drag of the keyboard', async () => {
		await mount({ panel: true });
		document.querySelector<HTMLElement>('[data-pivot-field="qty"] [data-sortable-handle]')!.focus();
		await userEvent.keyboard(' ');
		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard(' ');
		await settle();
		expect(chips('filters')).toEqual(['Qty']);
	});

	it('changes the aggregate and how a value shows', async () => {
		await mount({ panel: true });
		await userEvent.click(button('Options of Sum of Total'));
		await expect.poll(() => items()).toContain('Summarize by');
		await userEvent.click(item('Summarize by'));
		await expect.poll(() => items('menuitemradio')).toContain('Average');
		await userEvent.click(item('Average', 'menuitemradio'));
		await settle();
		expect(chips('values')).toEqual(['Average of Total']);
		await userEvent.click(button('Options of Average of Total'));
		await expect.poll(() => items()).toContain('Show as');
		await userEvent.click(item('Show as'));
		await expect.poll(() => items('menuitemradio')).toContain('% of the grand total');
		await userEvent.click(item('% of the grand total', 'menuitemradio'));
		await settle();
		expect(handle().model.values).toEqual([
			{ field: 'total', fn: 'avg', showAs: 'percentOfTotal' }
		]);
	});

	it('filters by the values of a field', async () => {
		await mount({
			panel: true,
			model: {
				rows: ['country'],
				values: [{ field: 'total', fn: 'sum' }],
				filters: [{ field: 'status' }]
			}
		});
		await userEvent.click(button('Values of Status: All'));
		await expect.poll(() => items('option')).toEqual(['open 4', 'paid 4', 'void 4']);
		await userEvent.click(item('open 4', 'option'));
		await settle();
		expect(handle().model.filters).toEqual([{ field: 'status', values: ['paid', 'void'] }]);
		expect(rows().at(-1)).toEqual(['Grand total', '$560']);
		// The popover is modal, thus the rest of the page is out of reach while it is open.
		expect(await axeViolations(dialog()!)).toBe('');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => focused().ariaLabel).toBe('Values of Status: 2 of 3');
	});

	it('waits for Apply with "defer"', async () => {
		const { log } = await mount({ panel: true, defer: true });
		await userEvent.click(box('Status'));
		await settle();
		expect(chips('columns')).toEqual([]);
		expect(header('paid')).toBeDefined();
		expect(log).toEqual([]);
		await userEvent.click(button('Cancel'));
		expect(chips('columns')).toEqual(['Status']);
		await userEvent.click(box('Status'));
		await userEvent.click(button('Apply'));
		await settle();
		expect(header('paid')).toBeUndefined();
		expect(log).toHaveLength(1);
	});

	it('turns the pivot off and on, and searches the fields', async () => {
		await mount({ panel: true });
		const mode = document.querySelector<HTMLElement>('[data-grid-pivot-panel] [role="switch"]')!;
		await userEvent.click(mode);
		await settle();
		expect(pivot()).toBeNull();
		expect(handle().model.active).toBe(false);
		await userEvent.click(mode);
		await settle();
		expect(pivot()).not.toBeNull();
		const search = document.querySelector<HTMLElement>(
			'[data-grid-pivot-panel] input[type="search"]'
		)!;
		await userEvent.fill(search, 'qt');
		expect(all('[data-pivot-field]').map((f) => f.getAttribute('data-pivot-field'))).toEqual([
			'qty'
		]);
	});
});

describe('Grid pivot: agent tools', () => {
	const run = async (tools: GridTool[], name: string, input = {}) =>
		(await tools.find((t) => t.name === `orders_${name}`)!.execute(input)) as Record<
			string,
			unknown
		>;

	it('reads and sets the pivot', async () => {
		await mount({ model: {} });
		const tools = handle().tools();
		const set = await run(tools, 'set_pivot', {
			rows: [{ field: 'country' }],
			values: [{ field: 'total', fn: 'sum' }]
		});
		expect(set).toMatchObject({ ok: true, active: true, rows: 2 });
		await settle();
		expect(rows()[0]).toEqual(['Argentina', '$360']);
		expect(await run(tools, 'pivot')).toMatchObject({
			ok: true,
			active: true,
			rows: [
				[['Argentina'], 360],
				[['Chile'], 420]
			],
			total: [780]
		});
		expect(await run(tools, 'set_pivot', { active: false })).toMatchObject({ active: false });
		await settle();
		expect(pivot()).toBeNull();
	});

	it('refuses a field or an aggregate that does not exist, and cannot set with read access', async () => {
		await mount();
		const tools = handle().tools();
		expect(await run(tools, 'set_pivot', { rows: [{ field: 'nope' }] })).toMatchObject({
			ok: false
		});
		expect(
			await run(tools, 'set_pivot', { values: [{ field: 'country', fn: 'sum' }] })
		).toMatchObject({ ok: false });
		expect(handle().model.values).toEqual([{ field: 'total', fn: 'sum' }]);
		const names = handle()
			.tools('read')
			.map((t) => t.name);
		expect(names).toContain('orders_pivot');
		expect(names).not.toContain('orders_set_pivot');
	});
});
