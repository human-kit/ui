import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { Tool } from './agent.js';
import type { GridApi } from './index.js';
import Agentic from './grid-agent-test.svelte';

type Person = { id: number; team: string; name: string; salary: number; score: number };
type Handle = { grid: GridApi<Person>; items(): Person[]; tools(): Tool[] };
const handle = () => (window as unknown as { agentic: () => Handle }).agentic();
type Out = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const call = async (name: string, input: Out = {}) => {
	const tool = handle()
		.tools()
		.find((t) => t.name === `people_${name}`);
	if (!tool) throw new Error(`no tool ${name}`);
	return (await tool.execute(input)) as Out;
};
const names = () =>
	handle()
		.tools()
		.map((t) => t.name.slice('people_'.length));

/** What must never come out of a tool: the hidden column, its values and a field with no column. */
const LEAK = /salary|Salary|\b[1-6]000\b|passport|SECRET/;
const clean = (out: unknown) => expect(JSON.stringify(out)).not.toMatch(LEAK);

async function mount(props: Record<string, unknown> = {}) {
	const asked: unknown[] = [];
	const screen = render(Agentic, { asked, ...props } as never);
	await expect.poll(() => document.querySelector('[role="gridcell"]')).not.toBeNull();
	return { asked, screen };
}

/** The files that the grid makes, as texts, in place of the downloads. */
function files() {
	const made: Blob[] = [];
	vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
		made.push(blob as Blob);
		return 'data:,';
	});
	return made;
}
afterEach(() => vi.restoreAllMocks());

describe('the tools of a grid for an agent', () => {
	it('has a tool for each module of the grid', async () => {
		await mount();
		expect(names()).toEqual([
			'describe',
			'query',
			'aggregate',
			'sort',
			'reveal',
			'columns',
			'select',
			'edit',
			'selection',
			'select_cells',
			'groups',
			'expand',
			'pivot',
			'set_pivot',
			'filter',
			'group_by',
			'page',
			'chart_data',
			'chart',
			'export',
			'state',
			'set_state'
		]);
		for (const tool of handle().tools()) clean([tool.description, tool.inputSchema]);
	});

	it('only reads with the access "read"', async () => {
		await mount({ access: 'read' });
		expect(names()).toEqual([
			'describe',
			'query',
			'aggregate',
			'selection',
			'groups',
			'pivot',
			'chart_data',
			'state'
		]);
		expect(
			handle()
				.tools()
				.every((t) => t.annotations.readOnlyHint)
		).toBe(true);
	});

	it('tells what is on, the columns and the state in one short answer', async () => {
		await mount();
		const out = await call('describe');
		expect(out.columns).toEqual([
			{ id: 'team', label: 'Team', type: 'string', sortable: true, filter: 'text' },
			{ id: 'name', label: 'Name', type: 'string', sortable: true, filter: 'text' },
			{ id: 'score', label: 'Score', type: 'number', filter: 'number' },
			{ id: 'bonus', label: 'Bonus', type: 'number', filter: 'number' }
		]);
		expect(out.features).toContain('pivot');
		expect(out.filterOps.number).toContain('between');
		expect(out).toMatchObject({ rowCount: 6, page: { page: 1, total: 6 }, selectedCount: 0 });
		expect(JSON.stringify(out).length).toBeLessThan(1200);
		clean(out);
	});

	it('filters with the operators of each type, and never by a hidden column', async () => {
		await mount();
		const out = await call('filter', {
			conditions: [
				{ column: 'score', op: '>=', value: 30 },
				{ column: 'team', op: 'equals', value: 'North' }
			]
		});
		expect(out).toMatchObject({ ok: true, rowCount: 2 });
		expect(out.filter.and).toHaveLength(2);
		expect(await call('filter', { search: 'Person 4' })).toMatchObject({ rowCount: 1 });
		// The search does not look in the hidden column or in the fields with no column.
		expect(await call('filter', { search: 'SECRET' })).toMatchObject({ rowCount: 0 });
		expect(await call('filter', { search: '5000' })).toMatchObject({ rowCount: 0 });
		const hidden = await call('filter', { conditions: [{ column: 'salary', op: '>', value: 1 }] });
		expect(hidden).toMatchObject({ ok: false, error: 'Unknown column: salary' });
		expect(hidden.validColumns).not.toContain('salary');
		expect(
			await call('filter', { conditions: [{ column: 'score', op: 'contains' }] })
		).toMatchObject({ ok: false });
		expect(
			await call('filter', { conditions: [{ column: 'score', op: '=', value: 'ten' }] })
		).toMatchObject({ ok: false });
		expect(await call('filter', { clear: true })).toMatchObject({ rowCount: 6, filter: null });
	});

	it('keeps the filter of the user on a hidden column, and does not show it', async () => {
		await mount();
		handle().grid.filtering!.set({ field: 'salary', op: '>', value: 2000 } as never);
		await expect.poll(() => handle().grid.count).toBe(4);
		const out = await call('filter', {
			conditions: [{ column: 'team', op: 'equals', value: 'North' }]
		});
		expect(out).toMatchObject({ rowCount: 2, otherFilters: true });
		clean(out);
		clean(await call('describe'));
		clean(await call('state'));
		expect(await call('filter', { clear: true })).toMatchObject({
			rowCount: 4,
			otherFilters: true
		});
	});

	it('reads, sorts and aggregates without the hidden column', async () => {
		await mount();
		clean(await call('query', {}));
		expect(await call('query', { columns: ['salary'] })).toMatchObject({ ok: false });
		expect(
			await call('query', { where: [{ column: 'salary', op: 'gt', value: 1 }] })
		).toMatchObject({
			ok: false
		});
		expect(await call('aggregate', { metrics: [{ op: 'sum', column: 'salary' }] })).toMatchObject({
			ok: false
		});
		expect(await call('sort', { column: 'salary' })).toMatchObject({ ok: false });
		const out = await call('sort', {
			by: [{ column: 'team' }, { column: 'name', direction: 'descending' }]
		});
		expect(out.sorts).toEqual([
			{ column: 'team', direction: 'ascending' },
			{ column: 'name', direction: 'descending' }
		]);
		clean(out);
	});

	it('does not give the order of a hidden sorted column', async () => {
		await mount();
		const grid = handle().grid;
		const inData = ['Person 1', 'Person 2', 'Person 3', 'Person 4', 'Person 5', 'Person 6'];
		const read = async (input: Out = {}) =>
			(await call('query', { columns: ['name'], ...input })).rows.flat();
		const charted = async () => (await call('chart_data')).data.map((point: Out) => point.category);
		await call('chart', { category: 'name', series: ['score'], aggregate: 'sum' });

		// The user sorts by the salary, which grows with the order of the data: descending turns it over.
		grid.setSort({ column: 'salary', direction: 'descending' });
		expect(grid.keyAt(0)).toBe(6);
		expect(await read()).toEqual(inData);
		// Also the first page is not the one of the screen.
		expect(await read({ limit: 2 })).toEqual(['Person 1', 'Person 2']);
		expect(await read({ offset: 2, limit: 2 })).toEqual(['Person 3', 'Person 4']);
		expect(await charted()).toEqual(inData);
		expect(await call('describe')).not.toHaveProperty('visibleRows');
		await call('select_cells', {
			ranges: [{ from: { key: 5, column: 'name' }, to: { key: 2, column: 'name' } }]
		});
		expect((await call('selection')).rows.map((row: Out) => row.key)).toEqual([2, 3, 4, 5]);

		// The totals of the hidden column order the groups on the screen: here the names do.
		await call('group_by', { columns: ['team'] });
		grid.setSort({ column: 'salary', direction: 'descending' });
		expect(String(grid.keyAt(0))).toContain('South');
		const groups = await call('groups', { columns: ['score'] });
		expect(groups.groups.map((g: Out) => g.name)).toEqual(['North', 'South']);
		expect(await read()).toEqual(inData);
		await call('group_by', { columns: [] });

		// With a column that the agent can see, the order is the one of the screen.
		grid.setSort({ column: 'name', direction: 'descending' });
		expect(await read()).toEqual([...inData].reverse());
		expect(await charted()).toEqual([...inData].reverse());
		expect(await call('describe')).toHaveProperty('visibleRows');
	});

	it('moves, pins, resizes and hides columns', async () => {
		await mount();
		const out = await call('columns', {
			order: ['bonus', 'score'],
			pinLeft: ['name'],
			width: [{ column: 'team', pixels: 90 }],
			hide: ['bonus']
		});
		expect(out).toMatchObject({ ok: true, hiddenColumns: ['bonus'], pinned: { name: 'left' } });
		// The hidden column keeps its place.
		expect(handle().grid.menus!.order).toEqual(['bonus', 'score', 'salary', 'team', 'name']);
		expect(handle().grid.columnWidths.get('team' as never)).toBe(90);
		clean(out);
		expect(await call('columns', { hide: ['salary'] })).toMatchObject({ ok: false });
		expect(await call('columns', { order: ['salary'] })).toMatchObject({ ok: false });
	});

	it('groups, and hides the names of the groups after a hidden level', async () => {
		await mount();
		expect(await call('group_by', { columns: ['salary'] })).toMatchObject({ ok: false });
		expect(await call('group_by', { columns: ['team'] })).toMatchObject({ groupBy: ['team'] });
		const groups = await call('groups', { columns: ['score'] });
		expect(groups.groups.map((g: Out) => g.name)).toEqual(['North', 'South']);
		// The user groups by the hidden column.
		handle().grid.expansion!.setGroupBy(['team', 'salary'] as never);
		await expect.poll(() => handle().grid.expansion!.list().length).toBe(8);
		const hidden = await call('groups');
		expect(hidden.groups.map((g: Out) => g.name)).toEqual(['North', 'South']);
		expect(hidden.groupBy).toEqual(['team']);
		clean(hidden);
		clean(await call('describe'));
		clean(await call('query'));
		clean(await call('state'));
		const inner = handle()
			.grid.expansion!.list()
			.find((g) => g.field === ('salary' as never))!;
		expect(await call('expand', { key: inner.key, open: false })).toMatchObject({ ok: false });
	});

	it('reads the selected cells without the hidden column, also in the totals', async () => {
		await mount();
		// From the name to the score: the hidden column is between them.
		handle().grid.ranges!.select([
			{ anchor: { key: 1, column: 'name' }, focus: { key: 2, column: 'score' } }
		] as never);
		const out = await call('selection');
		expect(out.rows[0]).toEqual({ key: 1, values: { name: 'Person 1', score: 10 } });
		expect(out.summary).toMatchObject({ count: 4, numbers: 2, sum: 30, max: 20 });
		clean(out);
		expect(await call('selection', { offset: 1 })).toMatchObject({ rows: [{ key: 2 }] });
		handle().grid.ranges!.select([
			{ anchor: { key: 1, column: 'salary' }, focus: { key: 2, column: 'salary' } }
		] as never);
		const only = await call('selection');
		expect(only).toMatchObject({ ranges: [], summary: { count: 0, sum: 0 } });
		clean(only);
		expect(
			await call('select_cells', { ranges: [{ from: { key: 1, column: 'salary' } }] })
		).toMatchObject({ ok: false });
	});

	it('pivots only with the fields of its columns', async () => {
		await mount();
		const read = await call('pivot');
		expect(read.fields.map((f: Out) => f.id)).toEqual(['team', 'name', 'score', 'bonus']);
		clean(read);
		for (const field of ['salary', 'passport'])
			expect(await call('set_pivot', { rows: [{ field }] })).toMatchObject({ ok: false });
		expect(
			await call('set_pivot', {
				rows: [{ field: 'team' }],
				values: [{ field: 'score', fn: 'sum' }]
			})
		).toMatchObject({ ok: true, active: true });
		clean(await call('pivot'));
		// The user puts the hidden column in the pivot.
		handle().grid.pivot!.set({
			active: true,
			rows: [{ field: 'salary' }],
			values: [{ field: 'score', fn: 'sum' }]
		} as never);
		await handle().grid.pivot!.settled();
		const hidden = await call('pivot');
		expect(hidden.note).toContain('cannot see');
		clean(hidden);
		clean(await call('chart_data'));
		clean(await call('describe'));
		expect(await call('set_pivot', { active: true })).toMatchObject({ ok: false });
		expect(await call('export', { format: 'csv' })).toMatchObject({ ok: false });
		expect(await call('export', { format: 'svg' })).toMatchObject({ ok: false });
	});

	it('makes a chart, and reads its numbers without the hidden column', async () => {
		await mount();
		const out = await call('chart', { type: 'bar', category: 'team', series: ['score'] });
		expect(out).toMatchObject({ ok: true, open: true, type: 'bar', category: 'team', total: 2 });
		expect(out.data).toEqual([
			{ category: 'North', series: 'score', value: 90 },
			{ category: 'South', series: 'score', value: 120 }
		]);
		await expect.poll(() => document.querySelector('[role="dialog"] [data-point]')).not.toBeNull();
		expect(await call('chart_data', { offset: 1, limit: 1 })).toMatchObject({
			data: [{ category: 'South' }],
			nextOffset: null
		});
		expect(await call('chart', { series: ['salary'] })).toMatchObject({ ok: false });
		expect(await call('chart', { category: 'salary' })).toMatchObject({ ok: false });
		// The user makes a chart of the hidden column.
		handle().grid.chart!.set({ category: 'team', series: ['salary', 'score'] } as never);
		const hidden = await call('chart_data');
		expect(hidden.series).toEqual([{ id: 'score', name: 'Score' }]);
		expect(hidden.note).toContain('cannot see');
		clean(hidden);
		expect(await call('export', { format: 'png' })).toMatchObject({ ok: false });
	});

	it('downloads files after the user confirms, without the hidden column', async () => {
		const { asked } = await mount();
		const made = files();
		const out = await call('export', { format: 'csv' });
		expect(out).toMatchObject({ ok: true, downloaded: true });
		expect(asked).toEqual([
			{ format: 'csv', rows: 'all', columns: ['team', 'name', 'score', 'bonus'] }
		]);
		const text = await made[0].text();
		expect(text).toContain('Person 1');
		clean(text);
		expect(await call('export', { format: 'csv', columns: ['salary'] })).toMatchObject({
			ok: false
		});
		// Groups of the hidden column would name its values, also with its totals.
		handle().grid.expansion!.setGroupBy(['salary'] as never);
		await expect.poll(() => handle().grid.expansion!.list().length).toBe(6);
		await call('export', { format: 'csv' });
		clean(await made[1].text());
		expect(made[1].size).toBeGreaterThan(20);
	});

	it('changes and downloads nothing that the user does not confirm', async () => {
		await mount({ answer: false });
		const made = files();
		expect(await call('export', { format: 'xlsx' })).toMatchObject({
			ok: false,
			error: 'The user did not confirm'
		});
		expect(await call('edit', { changes: [{ key: 1, column: 'score', value: 99 }] })).toMatchObject(
			{
				ok: false,
				error: 'The user did not confirm'
			}
		);
		expect(made).toHaveLength(0);
		expect(handle().items()[0].score).toBe(10);
	});

	it('saves the state and puts it back, and the hidden column keeps its own', async () => {
		await mount();
		handle().grid.setColumnWidth('salary' as never, 222);
		const first = await call('state');
		clean(first);
		await call('columns', { order: ['score'], hide: ['bonus'], pinLeft: ['name'] });
		await call('sort', { column: 'name', direction: 'descending' });
		await call('group_by', { columns: ['team'] });
		await call('filter', { conditions: [{ column: 'score', op: '<', value: 40 }] });
		const second = await call('state');
		const back = await call('set_state', { state: first.state });
		expect(back).toMatchObject({ ok: true, state: { sort: [], filter: null, groups: [] } });
		expect(handle().grid.hiddenColumns).toEqual([]);
		expect(handle().grid.columnWidths.get('salary' as never)).toBe(222);
		const again = await call('set_state', { state: second.state });
		expect(again.state).toEqual(second.state);
		clean(again);
		// Only the parts that the agent gives change.
		await call('set_state', { state: { sort: [{ column: 'team', direction: 'ascending' }] } });
		expect(handle().grid.hiddenColumns).toEqual(['bonus']);
		const bad = await call('set_state', {
			state: {
				columns: [{ id: 'salary', hidden: true }],
				filter: { field: 'salary', op: '>', value: 1 }
			}
		});
		expect(bad.dropped).toEqual(
			expect.arrayContaining([expect.objectContaining({ reason: 'unknown-column' })])
		);
		expect(handle().grid.hiddenColumns).not.toContain('salary');
		expect(
			await call('set_state', { state: { filter: { field: 'score', op: 'contains', value: 'x' } } })
		).toMatchObject({ ok: false });
	});

	it('reads and writes formulas without the hidden column', async () => {
		await mount({ formula: true });
		expect(names()).toContain('set_formulas');
		// `D1` is the salary: a letter names a field by its place among the fields of the rows.
		for (const formula of [
			'=[salary]',
			'=[salary#1]',
			'=SUM([salary#*])',
			'=[name#1]:[score#2]',
			'=D1'
		])
			expect(
				await call('set_formulas', { changes: [{ key: 1, column: 'bonus', formula }] }),
				formula
			).toMatchObject({ ok: false, error: expect.stringContaining('cannot use') });
		expect(
			await call('set_formulas', { changes: [{ key: 1, column: 'bonus', formula: '=[score]+1' }] })
		).toMatchObject({ ok: true });
		const out = await call('formulas');
		expect(out.cells).toEqual([{ key: 1, column: 'bonus', formula: '=[score]+1', value: 11 }]);
		clean(out);
		// The user writes a formula on the hidden column.
		handle().grid.formulas!.set(2 as never, 'bonus' as never, '=[salary]');
		const hidden = await call('formulas');
		expect(hidden.cells).toHaveLength(1);
		clean({ ...hidden, functions: undefined });
	});

	it('gives the tools to WebMCP from the `agent` prop, and takes them back', async () => {
		const given: string[] = [];
		let signal: AbortSignal | undefined;
		Object.defineProperty(document, 'modelContext', {
			configurable: true,
			value: {
				registerTool: (tool: Tool, options: { signal: AbortSignal }) => {
					given.push(tool.name);
					signal = options.signal;
				}
			}
		});
		const { screen } = await mount({ agent: { name: 'crm' } });
		await expect.poll(() => given).toContain('crm_describe');
		expect(signal!.aborted).toBe(false);
		await screen.unmount();
		expect(signal!.aborted).toBe(true);
		delete (document as { modelContext?: unknown }).modelContext;
	});
});
