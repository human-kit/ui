/**
 * The state of the charts of one grid: the model that the application saves, the rows that a chart
 * reads and the filter that a click on a category makes. The views, the dialog and the tools of an
 * agent read it.
 */
import { untrack } from 'svelte';
import type { ColumnDef, PluginHost } from '../core.js';
import type { GridFilterApi } from '../filter/index.js';
import { isBlank } from '../data/values.js';
import { columnPart, typeOfValue, withColumn, type FilterNode } from '../filter/model.js';
import type { Key } from '../source.js';
import {
	buildTable,
	emptyTable,
	plan,
	type ChartColumn,
	type ChartInput,
	type ChartKind,
	type ChartPlan,
	type ChartTable
} from './data.js';
import { en, es, type GridChartMessages } from './messages.js';
import type { ChartModel } from './model.js';
import { pivotTable } from './pivot.js';

/** The options that the module reads. The component gives them to the grid. */
export type ChartOptions = {
	chart?: ChartModel;
	defaultChart?: ChartModel;
	onChartChange?: (model: ChartModel) => void;
	chartMessages?: Partial<GridChartMessages>;
};

/** The rows of the selected cells. */
type Kept = { keys: ReadonlySet<Key>; columns: string[] };
/** The filter that a click on a category made, and what it replaced. */
type Cross = {
	field: string;
	label: string;
	part: string;
	before: FilterNode | undefined;
	/** The categories before the click: the chart keeps their order. */
	order: readonly string[];
};

/** `without` is not public: see `filtering`. */
type Filtering = GridFilterApi & {
	without(field: string): (row: unknown, index: number) => boolean;
};

const KEY_NAME = /^(id|key)$|(Id|ID|_id|_key)$/;

export class ChartController<T = unknown> {
	model: ChartModel = $state.raw({});
	/** The dialog is open. */
	dialog = $state(false);
	/** Changes with the rows, the values and the columns of the grid. */
	version = $state(0);
	/** The rows that pass the filters, in their order, before the pages. `null`: all of them. */
	order: Uint32Array | null = null;
	cross: Cross | undefined = $state.raw();

	/** Some rows are not loaded, as with server rows. */
	#partial = false;
	/** Saves the image of the chart in a file. The module sets it: it has the code of the images. */
	download: (format: 'svg' | 'png') => Promise<void> = async () => {};
	#kept: Kept | undefined;
	#selection = '';
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again in each read, not state
	#kinds = new Map<string, ChartKind>();

	constructor(readonly host: PluginHost<T>) {
		const options = this.options;
		this.model = options.chart ?? options.defaultChart ?? {};
	}

	get options() {
		return this.host.options() as ReturnType<PluginHost<T>['options']> & ChartOptions;
	}

	get locale(): string | undefined {
		return this.options.locale;
	}

	get words(): GridChartMessages {
		const own = this.options.chartMessages;
		const base = this.locale?.toLowerCase().startsWith('es') ? es : en;
		return own ? { ...base, ...own } : base;
	}

	bump() {
		untrack(() => this.version++);
	}

	/** The rows or the columns are new. */
	reset() {
		this.#kinds.clear();
		this.#selection = '';
		this.bump();
	}

	set(model: ChartModel, tell = true) {
		this.model = model;
		if (tell) this.options.onChartChange?.(model);
	}

	/** The ids of the columns that a chart can read, with their types. */
	columns(): ChartColumn[] {
		void this.version;
		const source = this.host.source();
		const out: ChartColumn[] = [];
		for (const c of this.host.columns() as ColumnDef<T>[]) {
			if (c.kind === 'selection' || c.id.startsWith('hkg:')) continue;
			const kind = this.#kindOf(c);
			// A column with no values, such as one of buttons, gives nothing to a chart.
			if (!kind || !source) continue;
			out.push({
				id: c.id,
				label: c.header ?? c.textValue ?? c.id,
				kind,
				field: c.accessor ? c.id : (c.accessorKey ?? c.id),
				aggregate: c.aggregate,
				key: KEY_NAME.test(c.accessorKey ?? c.id)
			});
		}
		return out;
	}

	#kindOf(column: ColumnDef<T>): ChartKind | undefined {
		let kind = this.#kinds.get(column.id);
		if (kind) return kind;
		const source = this.host.source();
		const length = Math.min(source.length, 200);
		for (let i = 0; i < length; i++) {
			const row = source.row(i);
			if (row === undefined || this.options.isSection?.(row)) continue;
			const value = this.host.value(i, column);
			if (isBlank(value)) continue;
			if (typeof value === 'object' && !(value instanceof Date)) return undefined;
			const type = typeOfValue(value);
			kind = type === 'bigint' ? 'number' : type;
			this.#kinds.set(column.id, kind);
			return kind;
		}
		return undefined;
	}

	/** The source rows of the view: the filtered rows in their order, also of closed groups. */
	#rows(): number[] {
		const host = this.host;
		const source = host.source();
		const { isSection, getChildren } = this.options;
		const out: number[] = [];
		const take = (i: number) => {
			// Rows of groups and of details are not items.
			if (i >= source.length) return;
			const row = source.row(i);
			if (row === undefined) this.#partial = true;
			else if (!isSection?.(row) && !getChildren?.(row)?.length) out.push(i);
		};
		const grid = host.grid;
		this.#partial = false;
		if (grid.expansion)
			grid.withAllRows(() => {
				const count = grid.count;
				for (let p = 0; p < count; p++) take(host.at(p));
			});
		else if (this.order) for (let k = 0; k < this.order.length; k++) take(this.order[k]!);
		else for (let i = 0; i < source.length; i++) take(i);
		return out;
	}

	/** The rows without the filter that the chart made, so that all the categories stay. */
	#unfiltered(field: string): number[] {
		const source = this.host.source();
		const { isSection, getChildren } = this.options;
		const test = (this.host.grid.filtering as Filtering).without(field);
		const out: number[] = [];
		for (let i = 0; i < source.length; i++) {
			const row = source.row(i);
			if (row === undefined || isSection?.(row) || getChildren?.(row)?.length) continue;
			if (test(row, i)) out.push(i);
		}
		return out;
	}

	/** The cross filter while the model of the grid still has it. */
	#crossNow(): Cross | undefined {
		const cross = this.cross;
		const filtering = this.host.grid?.filtering;
		if (!cross || !filtering) return undefined;
		const part = columnPart(filtering.model as FilterNode | undefined, cross.field);
		return JSON.stringify(part) === cross.part ? cross : undefined;
	}

	/** The rows and the columns of the selected cells: two or more cells. */
	#range(): Kept | undefined {
		const ranges = this.host.grid.ranges;
		if (!ranges) return undefined;
		const selected = ranges.selected;
		const first = selected[0];
		const many =
			selected.length > 1 ||
			(!!first &&
				(first.anchor.key !== first.focus.key || first.anchor.column !== first.focus.column));
		if (!many) return undefined;
		const signature = `${this.host.grid.sort?.column} ${this.host.grid.sort?.direction} ${JSON.stringify(selected)}`;
		if (signature !== this.#selection) {
			this.#selection = signature;
			const rows = ranges.read();
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again in each read, not state
			const columns = new Set<string>();
			for (const row of rows) for (const id in row.values) columns.add(id);
			this.#kept = {
				// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again in each read, not state
				keys: new Set(rows.map((row) => row.key)),
				columns: this.host.grid.visibleColumns.map((c) => c.id).filter((id) => columns.has(id))
			};
		}
		return this.#kept;
	}

	#input(model: ChartModel, allow?: (column: string) => boolean, unsorted?: boolean): ChartInput {
		const host = this.host;
		const source = host.source();
		let columns = this.columns();
		if (allow) columns = columns.filter((c) => allow(c.id));
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made again in each read, not state
		const defs = new Map((host.columns() as ColumnDef<T>[]).map((c) => [c.id, c]));
		// The cells that the user selected stay the data of the chart while the selection is one cell:
		// an edit of one of them must show.
		const live = this.#range();
		const range = model.source === 'range' ? (live ?? this.#kept) : model.source ? undefined : live;
		const cross = this.#crossNow();
		let order = cross ? this.#unfiltered(cross.field) : this.#rows();
		if (range) order = order.filter((i) => range.keys.has(source.key(i)));
		// The order of the data. A server sorts its rows, so there the order of the keys takes its place.
		if (unsorted)
			order.sort(
				Array.isArray(this.options.data)
					? (a, b) => a - b
					: (a, b) => (source.key(a) < source.key(b) ? -1 : 1)
			);
		const groupBy = host.grid.expansion?.groupBy ?? [];
		return {
			columns,
			order,
			value: (row, id) => host.value(row, defs.get(id)!),
			text: (row, id) => host.text(row, defs.get(id)!),
			row: (row) => source.row(row),
			sorted: !unsorted && !!host.grid.sort,
			groupBy: groupBy.filter((id) => columns.some((c) => c.id === id)),
			range: range?.columns.filter((id) => columns.some((c) => c.id === id)),
			locale: this.locale,
			words: this.words
		};
	}

	/**
	 * The settings with all the guesses, and the data that they give. `allow` leaves out columns, as
	 * for an agent, and `unsorted` takes the rows in the order of the data.
	 */
	read(
		model: ChartModel = this.model,
		allow?: (column: string) => boolean,
		unsorted?: boolean
	): { plan: ChartPlan; table: ChartTable } {
		void this.version;
		const pivot = this.host.grid.pivot;
		const active = !!pivot?.active;
		if (model.source === 'pivot' || (!model.source && active)) {
			const chart = plan({ ...model, source: 'pivot' }, this.#none(), true);
			const view = pivot?.active ? pivot.controller.view : undefined;
			const table = view
				? pivotTable(view, chart, { model: pivot!.model as never, allow })
				: emptyTable(chart, 'needPivot');
			return { plan: { ...chart, type: table.type, horizontal: table.horizontal }, table };
		}
		const input = this.#input(model, allow, unsorted);
		const chart = plan(model, input, false);
		const table = buildTable(input, chart);
		if (this.#partial) table.notices = [...table.notices, { code: 'partial' }];
		const cross = this.#crossNow();
		if (cross && !table.time && !unsorted) sortLike(table, cross.order);
		return { plan: chart, table };
	}

	/** An input with no rows, for the plan of a pivot. */
	#none(): ChartInput {
		return {
			columns: [],
			order: [],
			value: () => undefined,
			row: () => undefined,
			sorted: false,
			groupBy: [],
			locale: this.locale,
			words: this.words
		};
	}

	/** A click filters the grid: the model asks for it, and the grid has `filtering`. */
	get filters(): boolean {
		return !!this.model.crossFilter && !!this.host.grid.filtering;
	}

	/** The category whose filter is on. */
	get picked(): string | undefined {
		void this.version;
		return this.#crossNow()?.label;
	}

	/** Filters the grid to the rows of one category. The same category again removes the filter. */
	filter(table: ChartTable, k: number) {
		const filtering = this.host.grid.filtering;
		const category = table.categories[k];
		const column = this.columns().find((c) => c.id === table.category);
		if (!filtering || !category || !column) return;
		const { field } = column;
		const model = filtering.model as FilterNode | undefined;
		const current = this.#crossNow();
		const before = current?.field === field ? current.before : columnPart(model, field);
		if (current && current.field === field && current.label === category.label) {
			this.cross = undefined;
			filtering.set(withColumn(model, field, before) as never);
			return;
		}
		// The filter of a second chart column replaces the filter of the first one.
		const base =
			current && current.field !== field ? withColumn(model, current.field, current.before) : model;
		const part = (
			category.between
				? { field, op: 'between', value: category.between }
				: { field, op: 'in', value: category.values }
		) as FilterNode;
		this.cross = {
			field,
			label: category.label,
			part: JSON.stringify(part),
			before,
			order: current?.order ?? table.categories.map((c) => c.label)
		};
		filtering.set(withColumn(base, field, part) as never);
	}
}

/** Puts the categories of a table in the order of `labels`. */
function sortLike(table: ChartTable, labels: readonly string[]) {
	const place = new Map(labels.map((label, k) => [label, k]));
	const at = (label: string) => place.get(label) ?? labels.length;
	table.categories.sort((a, b) => at(a.label) - at(b.label));
	const index = new Map(table.categories.map((c, k) => [c.label, k]));
	for (const datum of table.data) datum.k = index.get(datum.c)!;
	table.data.sort((a, b) => a.k - b.k);
}
