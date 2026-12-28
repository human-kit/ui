/* eslint-disable @typescript-eslint/no-explicit-any -- the input of a model has no type. */
/**
 * The tools of an agent for the modules of a grid: the filters, the groups, the pages, the charts, the
 * files and the saved state. Each tool is there only when its module is on.
 */
import type { AgentOptions, ToolKit } from './agent.js';
import { defineState } from './data/state.js';
import { operatorsOf, type FilterNode, type FilterType } from './filter/model.js';

type Column = {
	id: string;
	accessorKey?: string;
	agent?: boolean;
	kind?: string;
	pin?: 'left' | 'right';
};

/** What the tools know about the columns that the agent can see. */
export type View = {
	/** The side where each column is pinned now. */
	pinned(id: string): 'left' | 'right' | null;
	/** The columns of the agent. */
	columns(): Column[];
	/** `true` when a field or a column id is one that the agent can see. */
	allowed(name: string): boolean;
	/** `true` when the grid is sorted by a column that the agent cannot see. */
	secret(): boolean;
};

const TYPES = ['bar', 'line', 'area', 'pie', 'donut', 'scatter', 'combo'];
const AGGREGATES = ['sum', 'avg', 'min', 'max', 'count'];
const SOURCES = ['rows', 'range', 'groups', 'pivot'];
const NO_VALUE = new Set(['blank', 'notBlank']);

const object = (properties: Record<string, unknown>, required: string[] = []) => ({
	type: 'object',
	properties,
	required,
	additionalProperties: false
});
const names = { type: 'array', items: { type: 'string' } };

/** The type of the filter of each column of the agent that has a filter. */
export function filterTypes(
	grid: any,
	view: View
): { id: string; field: string; type: FilterType }[] {
	const api = grid.filtering;
	if (!api) return [];
	const kit = api.kit();
	return view
		.columns()
		.filter((c) => api.filterable(c.id))
		.map((c) => {
			const column = kit.column(c.id);
			return { id: c.id, field: column.field as string, type: column.type as FilterType };
		});
}

/** `true` when each field that the filter reads is one of the agent. A quick search with no list is one. */
function readsOnly(node: FilterNode, view: View): boolean {
	if (node.quick !== undefined) return (node.fields ?? []).every((f) => view.allowed(f));
	if (node.field !== undefined) return view.allowed(node.field);
	if (node.not) return readsOnly(node.not, view);
	return (node.and ?? node.or ?? []).every((child) => readsOnly(child, view));
}
const top = (model: FilterNode | undefined): FilterNode[] =>
	!model ? [] : (model.and ?? [model]).slice();
/** The part of the filter of the grid that the agent can read, and if there is more. */
export function visibleFilter(grid: any, view: View) {
	const parts = top(grid.filtering?.model);
	const own = parts.filter((p) => readsOnly(p, view));
	return {
		filter: own.length > 1 ? { and: own } : (own[0] ?? null),
		// The counts depend also on these, so the agent has to know that they are there.
		...(own.length < parts.length && { otherFilters: true })
	};
}
/** Sets the filter of the agent. The parts that read other columns stay. */
function setFilter(grid: any, view: View, next: FilterNode[]) {
	const kept = top(grid.filtering.model).filter((p) => !readsOnly(p, view));
	const all = [...kept, ...next];
	grid.filtering.set(all.length > 1 ? { and: all } : all[0]);
}

export function moduleTools(
	kit: ToolKit,
	grid: any,
	view: View,
	options: AgentOptions,
	state: () => Record<string, unknown>
): void {
	const write = options.access !== 'read';
	const max = options.maxRows ?? 200;
	const column = (id: unknown) => kit.column(id).id;

	// ───── filters ─────
	const fields = () => filterTypes(grid, view);
	/** One condition of the agent, checked, with the field of the filter. */
	function condition(input: any): FilterNode {
		const id = column(input?.column);
		const field = fields().find((f) => f.id === id);
		if (!field) return kit.fail(`Column has no filter: ${id}`);
		const { op, value } = input;
		const ops = operatorsOf(field.type);
		if (!ops.includes(op))
			return kit.fail(`Unknown op for ${id}: ${String(op)}. Use one of: ${ops.join(', ')}`);
		if (NO_VALUE.has(op)) return { field: field.field, op };
		const one = (v: unknown) =>
			field.type === 'number'
				? typeof v === 'number' && Number.isFinite(v)
				: field.type === 'bigint'
					? /^-?\d+$/.test(String(v))
					: field.type === 'boolean'
						? typeof v === 'boolean'
						: field.type === 'date'
							? typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)
							: typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
		const list = op === 'in' || op === 'notIn';
		const ok =
			op === 'between'
				? Array.isArray(value) && value.length === 2 && value.every(one)
				: list
					? Array.isArray(value) && value.length <= 1000 && value.every((v) => v === null || one(v))
					: one(value);
		if (!ok)
			return kit.fail(
				`${id} ${op} needs ${op === 'between' ? '[from, to]' : list ? 'a list' : 'a value'} of type ${field.type}`
			);
		return { field: field.field, op, value };
	}
	const quick = (text: string): FilterNode => ({
		quick: text,
		// Only the columns of the agent: a search in the others tells what they have.
		fields: fields().map((f) => f.field)
	});

	if (grid.filtering && write)
		kit.add(
			'filter',
			'Sets the filter of the grid that the user sees. It replaces your earlier filter. ' +
				'The tool "describe" gives the operators of each type. Dates are ISO texts.',
			object({
				conditions: {
					type: 'array',
					items: object({ column: { type: 'string' }, op: { type: 'string' }, value: {} }, [
						'column',
						'op'
					])
				},
				join: { type: 'string', enum: ['and', 'or'], description: 'The default is and.' },
				search: { type: 'string', description: 'A text to find in the columns.' },
				clear: { type: 'boolean', description: 'Removes the filter.' }
			}),
			false,
			async (input) => {
				const next: FilterNode[] = [];
				if (!input.clear) {
					if (input.conditions !== undefined && !Array.isArray(input.conditions))
						kit.fail('conditions must be a list');
					const list: FilterNode[] = (input.conditions ?? []).map(condition);
					if (input.join === 'or' && list.length > 1) next.push({ or: list });
					else next.push(...list);
					if (input.search) next.push(quick(String(input.search)));
					if (!next.length) kit.fail('Give conditions, search or clear');
				}
				setFilter(grid, view, next);
				// The filter of a large grid runs in parts.
				while (grid.root.hasAttribute('aria-busy'))
					await new Promise((done) => setTimeout(done, 16));
				return { rowCount: grid.count, ...visibleFilter(grid, view) };
			}
		);

	// ───── groups ─────
	const groupable = () =>
		(grid.expansion?.groupable ?? []).map((c: { id: string }) => c.id).filter(view.allowed);
	if (grid.expansion && write && groupable().length)
		kit.add(
			'group_by',
			'Groups the rows by these columns, the first one first. An empty list removes the groups. ' +
				`Columns: ${groupable().join(', ')}.`,
			object({ columns: names }, ['columns']),
			false,
			(input) => {
				if (!Array.isArray(input.columns)) kit.fail('columns must be a list');
				const next = input.columns.map(column) as string[];
				const can = new Set(groupable());
				for (const id of next) if (!can.has(id)) kit.fail(`Column cannot group: ${id}`);
				grid.expansion.setGroupBy([...new Set(next)]);
				return state();
			}
		);

	// ───── pages ─────
	const pages = grid.pagination;
	const page = () => ({
		page: pages.page,
		pageSize: pages.pageSize,
		pageCount: pages.pageCount,
		total: pages.total
	});
	if (pages && write)
		kit.add(
			'page',
			'Shows another page to the user. The tool "query" reads all pages, so you do not need it to read.',
			object({
				page: { type: 'integer', minimum: 1 },
				pageSize: { type: 'integer', minimum: 1, maximum: 10_000 }
			}),
			false,
			(input) => {
				for (const key of ['page', 'pageSize'] as const)
					if (input[key] !== undefined && !(Number.isInteger(input[key]) && input[key] > 0))
						kit.fail(`${key} must be a whole number from 1`);
				if (input.pageSize !== undefined) pages.setPageSize(Math.min(10_000, input.pageSize));
				if (input.page !== undefined) pages.setPage(input.page);
				return page();
			}
		);

	// ───── charts ─────
	const chart = grid.chart;
	/** The data of a chart, only from the columns of the agent. */
	function chartData(input: any) {
		const { table } = chart.controller.read(chart.model, view.allowed, view.secret());
		const limit = Math.min(max, Math.max(1, (input.limit ?? 100) | 0));
		const from = Math.max(0, input.offset | 0);
		// The data names each series as the legend does. The tools take ids.
		const idOf = new Map<string, string>(table.series.map((s: any) => [s.name, s.id]));
		const points =
			table.type === 'scatter'
				? table.dots.map((d: any) => ({ series: idOf.get(d.s) ?? d.s, x: d.x, y: d.y }))
				: table.data.map((d: any) => ({
						category: table.categories[d.k]?.label ?? d.c,
						series: idOf.get(d.s) ?? d.s,
						value: d.v
					}));
		return {
			open: chart.isOpen,
			source: table.source,
			type: table.type,
			...(table.category && { category: table.category }),
			series: table.series.map((s: any) => ({ id: s.id, name: s.name })),
			total: points.length,
			data: points.slice(from, from + limit),
			nextOffset: from + limit < points.length ? from + limit : null,
			...(table.empty && { empty: table.empty }),
			...(table.notices.length && { notices: table.notices.map((n: any) => n.code) }),
			...(usesOthers() && {
				note: 'The chart on screen also uses columns that you cannot see. This data is without them.'
			})
		};
	}
	/** `true` when the chart on screen reads a column that the agent cannot see. */
	function usesOthers(): boolean {
		const { table } = chart.controller.read(chart.model);
		if (table.source === 'pivot') return !pivotAllowed(grid, view);
		const ids = [table.category, ...table.series.map((s: any) => s.id.split('|')[0])];
		return ids.some((id) => id !== undefined && id !== '$count' && !view.allowed(id));
	}
	if (chart) {
		const paging = {
			offset: { type: 'integer', minimum: 0 },
			limit: { type: 'integer', minimum: 1, maximum: max }
		};
		kit.add(
			'chart_data',
			'Reads the numbers of the chart of the grid: its type, its series and a value for each category.',
			object(paging),
			true,
			chartData
		);
		if (write)
			kit.add(
				'chart',
				'Makes or changes the chart of the grid and shows it to the user. Without "category" and ' +
					'"series" the grid chooses them. With open false, it only changes the settings.',
				object({
					type: { type: 'string', enum: TYPES },
					source: { type: 'string', enum: SOURCES },
					category: { type: 'string' },
					series: { ...names, description: 'Columns of numbers. "$count" counts the rows.' },
					lines: { ...names, description: 'The series of a combo chart that are lines.' },
					aggregate: { type: 'string', enum: AGGREGATES },
					stacked: { type: 'boolean' },
					horizontal: { type: 'boolean' },
					title: { type: 'string' },
					open: { type: 'boolean', description: 'The default is true.' }
				}),
				false,
				(input) => {
					const { open, ...given } = input;
					const one = (name: string, list: string[]) => {
						if (given[name] !== undefined && !list.includes(given[name]))
							kit.fail(`Unknown ${name}: ${String(given[name])}. Use one of: ${list.join(', ')}`);
					};
					one('type', TYPES);
					one('source', SOURCES);
					one('aggregate', AGGREGATES);
					if (given.category !== undefined) column(given.category);
					for (const key of ['series', 'lines'] as const) {
						if (given[key] === undefined) continue;
						if (!Array.isArray(given[key])) kit.fail(`${key} must be a list`);
						for (const id of given[key]) if (id !== '$count') column(id);
					}
					if (given.title !== undefined) given.title = String(given.title).slice(0, 200);
					// Settings of other columns do not stay.
					const next = { ...chart.model };
					if (next.category !== undefined && !view.allowed(next.category)) delete next.category;
					for (const key of ['series', 'lines'] as const)
						if (next[key]?.some((id: string) => id !== '$count' && !view.allowed(id)))
							delete next[key];
					Object.assign(next, given);
					if (open === false) chart.set(next);
					else chart.open(next);
					return chartData({ limit: 50 });
				}
			);
	}

	// ───── files ─────
	const groupBy = (): string[] => grid.expansion?.groupBy ?? [];
	const file = options.export;
	if (file && write && (grid.exports || chart)) {
		const formats = [
			...(grid.exports ? ['csv', 'xlsx', 'pdf'] : []),
			...(chart ? ['png', 'svg'] : [])
		];
		kit.add(
			'export',
			`${file.description ?? 'Downloads a file to the computer of the user.'} ` +
				`csv, xlsx and pdf have the rows; png and svg have the chart. The user must confirm.`,
			object(
				{
					format: { type: 'string', enum: formats },
					rows: { type: 'string', enum: ['all', 'selected', 'range'] },
					columns: names
				},
				['format']
			),
			false,
			async (input) => {
				const { format } = input;
				if (!formats.includes(format)) kit.fail(`Unknown format: ${String(format)}`);
				const image = format === 'png' || format === 'svg';
				const rows = input.rows ?? 'all';
				if (!['all', 'selected', 'range'].includes(rows)) kit.fail('Unknown rows');
				const pivot = !image && grid.pivot?.active ? grid.pivot : undefined;
				if (image && usesOthers())
					kit.fail('The chart uses columns that you cannot see. Change it with the tool "chart".');
				if (pivot && !pivotAllowed(grid, view))
					kit.fail('The pivot uses columns that you cannot see.');
				if (pivot && input.columns) kit.fail('A pivot has no choice of columns');
				const hidden = new Set<string>(grid.hiddenColumns);
				const columns: string[] = image
					? []
					: input.columns
						? input.columns.map(column)
						: view
								.columns()
								.map((c) => c.id)
								.filter((id) => !hidden.has(id));
				if (!image && !pivot && !columns.length) kit.fail('No column to export');
				if ((await file.confirm({ format, rows, columns })) !== true)
					kit.fail('The user did not confirm');
				if (image) {
					await chart.download(format);
					return { format, downloaded: true };
				}
				const exports = pivot ? pivot.grid?.exports : grid.exports;
				if (!exports) kit.fail('The pivot has no export');
				// The lines of the groups name the values of their columns.
				const raw = !pivot && groupBy().some((id) => !view.allowed(id));
				const blob: Blob | null = await exports[format]({
					...(pivot ? {} : { columns }),
					...(raw && { data: 'raw' }),
					rows
				});
				return { format, downloaded: !!blob, ...(blob && { bytes: blob.size }) };
			},
			{ consequentialHint: true }
		);
	}

	// ───── the saved state ─────
	const ids = () => view.columns().map((c) => c.id);
	const definition = () => defineState(ids(), { fields: fields().map((f) => f.field) });
	function snapshot() {
		const columns = view.columns();
		const own = new Set(columns.map((c) => c.id));
		const order: string[] = (grid.menus?.order ?? columns.map((c) => c.id)).filter((id: string) =>
			own.has(id)
		);
		const sort = grid.sorting?.descriptors ?? (grid.sort ? [grid.sort] : []);
		const open = groupBy().every(view.allowed);
		const saved = definition().save({
			order,
			widths: [...grid.columnWidths].filter(([id]) => own.has(id)),
			hidden: [...grid.hiddenColumns].filter((id: string) => own.has(id)),
			pinned: {
				left: columns.filter((c) => view.pinned(c.id) === 'left').map((c) => c.id),
				right: columns.filter((c) => view.pinned(c.id) === 'right').map((c) => c.id)
			},
			sort: sort.filter((s: { column: string }) => own.has(s.column)),
			filter: visibleFilter(grid, view).filter,
			groups: groupBy().filter(view.allowed),
			// The keys of open groups name the values of their columns.
			...(grid.expansion && open && { expanded: grid.expansion.expanded }),
			...(pages && { pageSize: pages.pageSize })
		});
		const { expanded, ...rest } = saved;
		return grid.expansion && open ? { ...rest, expanded } : rest;
	}
	kit.add(
		'state',
		'Gives the state that the user gave the grid: columns, sort, filter and groups. ' +
			'Keep it to put the grid back with the tool "set_state".',
		object({}),
		true,
		() => ({ state: snapshot() })
	);
	if (!write) return;
	/** The order with the other columns in their places. */
	function arrange(next: string[]) {
		const own = new Set(ids());
		const given = [...new Set(next)];
		const queue = [...given, ...ids().filter((id) => !given.includes(id))];
		const all: string[] = grid.menus.order;
		const inMenus = queue.filter((id) => all.includes(id));
		grid.menus.setOrder(all.map((id) => (own.has(id) ? inMenus.shift()! : id)));
	}
	kit.add(
		'set_state',
		'Puts back a state from the tool "state". Only the parts that you give change.',
		object({ state: { type: 'object' } }, ['state']),
		false,
		(input) => {
			const given = input.state;
			if (typeof given !== 'object' || !given) kit.fail('state must be an object');
			const { values, dropped } = definition().parse({ ...given, version: given.version ?? 1 });
			const has = (part: string) => given[part] !== undefined;
			const own = new Set(ids());
			const keep = <T>(list: Iterable<T>, id: (item: T) => string) =>
				[...list].filter((item) => !own.has(id(item)));
			// Each condition is checked as in the tool "filter", before anything changes.
			const filters: FilterNode[] = [];
			if (has('filter') && grid.filtering) {
				const byField = new Map(fields().map((f) => [f.field, f]));
				const check = (node: any): FilterNode => {
					if (node.and) return { and: node.and.map(check) };
					if (node.or) return { or: node.or.map(check) };
					if (node.not) return { not: check(node.not) };
					if (node.quick !== undefined) return quick(String(node.quick));
					return condition({ column: byField.get(node.field)?.id, op: node.op, value: node.value });
				};
				const model = values.filter as FilterNode | null;
				if (model) filters.push(...top(check(model)));
			}
			if (has('columns')) {
				if (grid.menus) {
					arrange(values.order);
					const left = new Set(values.pinned.left),
						right = new Set(values.pinned.right);
					for (const c of view.columns()) {
						const side = left.has(c.id) ? 'left' : right.has(c.id) ? 'right' : null;
						if (side !== view.pinned(c.id)) grid.menus.pin(c.id, side);
					}
				}
				grid.setColumnWidths(
					new Map([
						...keep(grid.columnWidths as Map<string, unknown>, (w) => w[0]),
						...values.widths
					])
				);
				grid.setHiddenColumns([
					...keep(grid.hiddenColumns as string[], (id) => id),
					...values.hidden
				]);
			}
			if (has('sort')) {
				if (grid.sorting) grid.sorting.set(values.sort);
				else grid.setSort(values.sort[0]);
			}
			if (has('filter') && grid.filtering) setFilter(grid, view, filters);
			if (grid.expansion) {
				if (has('groups')) grid.expansion.setGroupBy(values.groups);
				if (has('expanded')) grid.expansion.setExpanded(values.expanded);
			}
			if (pages && has('pageSize') && values.pageSize !== undefined)
				pages.setPageSize(values.pageSize);
			return { ...(dropped.length && { dropped }), state: snapshot() };
		}
	);
}

/** `true` when each field of the pivot is one of the agent. */
export function pivotAllowed(grid: any, view: View): boolean {
	const model = grid.pivot?.model ?? {};
	return ['rows', 'columns', 'values', 'filters'].every((area) =>
		(model[area] ?? []).every((entry: string | { field?: string }) => {
			const field = typeof entry === 'string' ? entry : entry.field;
			return field === undefined || view.allowed(field);
		})
	);
}
