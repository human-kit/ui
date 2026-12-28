/**
 * The numbers of a chart from the rows of a grid. No DOM. It guesses what the model does not give,
 * summarizes the values of each category and reduces large data, with a notice that says how.
 */
import { compareValues, dateDay, isBlank, isoDay } from '../data/values.js';
import type { GridChartMessages } from './messages.js';
import {
	COUNT,
	type ChartAggregate,
	type ChartModel,
	type ChartSource,
	type ChartType
} from './model.js';

export type ChartKind = 'text' | 'number' | 'date' | 'boolean';

/** A column that a chart can read. */
export type ChartColumn = {
	id: string;
	label: string;
	kind: ChartKind;
	/** The field that a filter of the column uses. */
	field: string;
	/** The `aggregate` of the column. */
	aggregate?: unknown;
	/** An identifier or a key: a number that has no sum. */
	key?: boolean;
};

export type ChartInput = {
	columns: readonly ChartColumn[];
	/** The text of a cell, as the grid shows it: the name of a category of texts. */
	text?(row: number, id: string): string;
	/** The rows, in the order of the view: the positions that `value` takes. */
	order: ArrayLike<number>;
	value(row: number, column: string): unknown;
	row(row: number): unknown;
	/** The grid has a sort: the first categories are then the ones that the user wants. */
	sorted: boolean;
	groupBy: readonly string[];
	/** The columns of the selected cells, when two or more cells are selected. */
	range?: readonly string[];
	locale: string | undefined;
	words: GridChartMessages;
};

/** A category of a chart, with what a filter of the grid needs to keep its rows. */
export type ChartCategory = {
	label: string;
	/** The values of the rows: for a filter `in`. */
	values: unknown[];
	/** The first and the last value of an interval of numbers or dates: for a filter `between`. */
	between?: [unknown, unknown];
	/** The place of a date on a time axis. */
	date?: Date;
};

export type ChartSeriesInfo = { id: string; name: string; line: boolean };

/** One value of one series: `c` is the label of the category, `k` its place. */
export type ChartDatum = { c: string; k: number; s: string; v: number; d?: Date };
export type ChartDot = { x: number; y: number; s: string };

export type ChartNotice =
	| { code: 'top' | 'first' | 'sampled' | 'moreSeries'; shown: number; total: number }
	| { code: 'other'; count: number }
	| { code: 'grouped'; unit: 'week' | 'month' | 'quarter' | 'year' }
	| { code: 'bins' | 'partial' };

/** What a chart draws. */
export type ChartTable = {
	source: ChartSource;
	type: ChartType;
	stacked: boolean;
	horizontal: boolean;
	/** The category column, or `undefined` for the pivot. */
	category: string | undefined;
	categoryLabel: string;
	valueLabel: string;
	categories: ChartCategory[];
	series: ChartSeriesInfo[];
	data: ChartDatum[];
	/** The points of a scatter chart. */
	dots: ChartDot[];
	/** The categories are dates on a time axis. */
	time: boolean;
	aggregate: ChartAggregate | undefined;
	notices: ChartNotice[];
	/** Why there is no chart. */
	empty?: 'empty' | 'needRange' | 'needGroups' | 'needPivot';
};

export const MAX_BARS = 40;
export const MAX_SLICES = 8;
export const MAX_POINTS = 500;
/** A line over more dates than this has no readable shape: the dates are then grouped. */
export const MAX_DATES = 150;
export const MAX_DOTS = 1500;
export const MAX_SERIES = 8;
/** A summary of the values of this many rows gives the guess of the category. */
const SAMPLE = 500;

/** What the settings show: the model with all the guesses. */
export type ChartPlan = {
	source: ChartSource;
	type: ChartType;
	category: string | undefined;
	series: string[];
	lines: string[];
	aggregate: ChartAggregate | undefined;
	stacked: boolean;
	horizontal: boolean;
};

const number = (v: unknown): number | undefined =>
	typeof v === 'number' ? (v === v ? v : undefined) : typeof v === 'bigint' ? Number(v) : undefined;

/** The day of a date or an ISO text as `yyyymmdd`. */
function day(v: unknown): number {
	return v instanceof Date ? dateDay(v, false) : typeof v === 'string' ? isoDay(v) : NaN;
}

/** The number of different values of a column in the first rows. */
function distinct(input: ChartInput, column: string): number {
	const seen = new Set<string>();
	const length = Math.min(input.order.length, SAMPLE);
	for (let k = 0; k < length; k++) seen.add(String(input.value(input.order[k]!, column)));
	return seen.size;
}

function guessCategory(input: ChartInput, among: readonly ChartColumn[]): string | undefined {
	const names = among.filter((c) => c.kind === 'text' || c.kind === 'boolean');
	const sample = Math.min(input.order.length, SAMPLE);
	// A column with a few repeated values groups the rows. A column of names does not.
	const groups = names.find((c) => {
		const n = distinct(input, c.id);
		return n > 1 && n <= MAX_BARS && n < sample;
	});
	return groups?.id ?? among.find((c) => c.kind === 'date')?.id ?? names[0]?.id ?? among[0]?.id;
}

function guessSeries(among: readonly ChartColumn[], category: string | undefined, max: number) {
	const numbers = among.filter((c) => c.kind === 'number' && c.id !== category && !c.key);
	const summed = numbers.filter((c) => c.aggregate);
	const list = max > 3 ? numbers : summed.length ? summed : numbers.slice(0, 1);
	return list.length ? list.slice(0, max).map((c) => c.id) : [COUNT];
}

/** The model with a value for each member. */
export function plan(model: ChartModel, input: ChartInput, pivot: boolean): ChartPlan {
	const source =
		model.source ??
		(pivot ? 'pivot' : input.range ? 'range' : input.groupBy.length ? 'groups' : 'rows');
	const known = new Map(input.columns.map((c) => [c.id, c]));
	const range = source === 'range' ? (input.range ?? []) : undefined;
	const among = range ? input.columns.filter((c) => range.includes(c.id)) : input.columns;
	// A range of numbers only has no category: the rows are the categories.
	const names = among.filter((c) => c.kind !== 'number');
	const scatter =
		model.type === 'scatter' ||
		(!model.type && !!range && !names.length && among.length === 2 && !model.category);
	let category = model.category && known.has(model.category) ? model.category : undefined;
	if (!category && source === 'groups') category = input.groupBy[0];
	if (!category && scatter) category = among.find((c) => c.kind === 'number')?.id;
	if (!category && !(range && !names.length)) category = guessCategory(input, among);
	// The category of a range can be a column next to it, such as the name of each row.
	if (!category && range)
		category = guessCategory(
			input,
			input.columns.filter((c) => c.kind !== 'number')
		);
	// A series of the model that is not in the selected cells, or that is the x of a scatter, is out.
	const given = model.series?.filter(
		(id) =>
			id === COUNT ||
			(known.has(id) && (!range || range.includes(id)) && !(scatter && id === category))
	);
	const series = given?.length
		? [...given]
		: guessSeries(among, category, range ? MAX_SERIES : scatter ? 1 : 3);
	const kind = category ? known.get(category)?.kind : undefined;
	let type = model.type;
	if (!type) type = scatter ? 'scatter' : kind === 'date' ? 'line' : 'bar';
	const combined = type === 'combined';
	const lines = combined
		? (model.lines?.filter((id) => series.includes(id)) ??
			(series.length > 1 ? [series[series.length - 1]!] : []))
		: [];
	let horizontal = model.horizontal;
	if (horizontal === undefined) {
		// Long names read better in horizontal bars.
		horizontal = false;
		if (type === 'bar' && category && (kind === 'text' || kind === 'boolean')) {
			let length = 0;
			const n = Math.min(input.order.length, 100);
			for (let k = 0; k < n; k++)
				length = Math.max(length, String(input.value(input.order[k]!, category) ?? '').length);
			horizontal = length > 12 && distinct(input, category) <= 30;
		}
	}
	return {
		source,
		type,
		category,
		series,
		lines,
		aggregate: model.aggregate,
		stacked: !!model.stacked,
		horizontal: type === 'bar' && horizontal
	};
}

type Total = {
	n: number;
	sum: number;
	min: number;
	max: number;
	rows?: number[];
	values?: unknown[];
};
const total = (): Total => ({ n: 0, sum: 0, min: Infinity, max: -Infinity });

function add(to: Total, v: number) {
	to.n++;
	to.sum += v;
	if (v < to.min) to.min = v;
	if (v > to.max) to.max = v;
}

function merge(to: Total, from: Total) {
	to.n += from.n;
	to.sum += from.sum;
	if (from.min < to.min) to.min = from.min;
	if (from.max > to.max) to.max = from.max;
	if (from.rows) (to.rows ??= []).push(...from.rows);
	if (from.values) (to.values ??= []).push(...from.values);
}

type Bucket = { label: string; raw: Set<unknown>; key: number; date?: Date; totals: Total[] };

const UNITS = ['day', 'week', 'month', 'quarter', 'year'] as const;
type Unit = (typeof UNITS)[number];

/** The first day of the unit of a day, as `yyyymmdd`. */
function start(d: number, unit: Unit): number {
	const y = Math.floor(d / 10000),
		m = Math.floor(d / 100) % 100;
	if (unit === 'year') return y * 10000 + 101;
	if (unit === 'quarter') return y * 10000 + (m - ((m - 1) % 3)) * 100 + 1;
	if (unit === 'month') return y * 10000 + m * 100 + 1;
	if (unit === 'week') {
		const date = new Date(y, m - 1, d % 100);
		// Monday.
		date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
		return dateDay(date, false);
	}
	return d;
}

const dateOf = (d: number) =>
	new Date(Math.floor(d / 10000), (Math.floor(d / 100) % 100) - 1, d % 100);

function dateLabels(locale: string | undefined, unit: Unit, words: GridChartMessages) {
	const format = new Intl.DateTimeFormat(
		locale,
		unit === 'year'
			? { year: 'numeric' }
			: unit === 'month'
				? { year: 'numeric', month: 'short' }
				: { year: 'numeric', month: 'short', day: 'numeric' }
	);
	return (d: number) =>
		unit === 'quarter'
			? words.quarter(Math.floor(((Math.floor(d / 100) % 100) - 1) / 3) + 1, Math.floor(d / 10000))
			: format.format(dateOf(d));
}

/** A round width of an interval: 1, 2 or 5 times a power of ten. */
function niceStep(span: number, count: number): number {
	const rough = span / count;
	const power = 10 ** Math.floor(Math.log10(rough));
	const rest = rough / power;
	return (rest <= 1 ? 1 : rest <= 2 ? 2 : rest <= 5 ? 5 : 10) * power;
}

/** The categories of the rows, in the order of their first appearance, and the totals of each one. */
function collect(
	input: ChartInput,
	columns: readonly (ChartColumn | undefined)[],
	custom: readonly boolean[],
	category: ChartColumn | undefined,
	cap: number
): { buckets: Bucket[]; notices: ChartNotice[]; time: boolean } {
	const notices: ChartNotice[] = [];
	const { order, locale, words } = input;
	const length = order.length;
	const kind = category?.kind;
	const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
	// The key of each row: a text, a day or a number. `undefined` is a blank.
	let keyOf: (v: unknown) => unknown = (v) => v;
	let labelOf: (key: unknown) => string = (key) => String(key);
	let sorted = false;
	let time = false;
	if (!category) {
		// Without a category column, each row is a category.
		keyOf = () => undefined;
	} else if (kind === 'date') {
		const days = new Int32Array(length);
		const found = new Set<number>();
		for (let k = 0; k < length; k++) {
			const d = day(input.value(order[k]!, category.id));
			days[k] = d === d ? d : 0;
			if (d === d) found.add(d);
		}
		let unit: Unit = 'day';
		let keys = found;
		for (let u = 1; keys.size > cap && u < UNITS.length; u++) {
			unit = UNITS[u]!;
			keys = new Set([...found].map((d) => start(d, UNITS[u]!)));
		}
		if (unit !== 'day') notices.push({ code: 'grouped', unit });
		const cache = new Map<number, number>();
		keyOf = (v) => {
			const d = day(v);
			if (d !== d) return undefined;
			let key = cache.get(d);
			if (key === undefined) cache.set(d, (key = start(d, unit)));
			return key;
		};
		const format = dateLabels(locale, unit, words);
		labelOf = (key) => format(key as number);
		sorted = true;
		time = true;
	} else if (kind === 'number') {
		const found = new Set<number>();
		let min = Infinity,
			max = -Infinity;
		for (let k = 0; k < length; k++) {
			const v = number(input.value(order[k]!, category.id));
			if (v === undefined) continue;
			if (found.size <= cap) found.add(v);
			if (v < min) min = v;
			if (v > max) max = v;
		}
		sorted = true;
		if (found.size > cap) {
			const step = niceStep(max - min, Math.min(20, cap));
			const low = Math.floor(min / step) * step;
			keyOf = (v) => {
				const n = number(v);
				return n === undefined ? undefined : Math.floor((n - low) / step);
			};
			labelOf = (key) =>
				`${numbers.format(low + (key as number) * step)}–${numbers.format(low + ((key as number) + 1) * step)}`;
			notices.push({ code: 'bins' });
		} else {
			keyOf = number;
			labelOf = (key) => numbers.format(key as number);
		}
	} else if (kind === 'boolean') {
		labelOf = (key) => (key ? words.yes : words.no);
	}

	const buckets = new Map<unknown, Bucket>();
	for (let k = 0; k < length; k++) {
		const i = order[k]!;
		const raw = category ? input.value(i, category.id) : undefined;
		let key: unknown = category ? (isBlank(raw) ? undefined : keyOf(raw)) : k;
		if (typeof key === 'object' && key !== null) key = String(key);
		let bucket = buckets.get(key);
		if (!bucket) {
			const label = !category
				? numbers.format(k + 1)
				: key === undefined
					? words.blank
					: kind === 'text' && input.text
						? input.text(i, category!.id)
						: labelOf(key);
			buckets.set(
				key,
				(bucket = {
					label,
					raw: new Set(),
					key: key === undefined ? Infinity : typeof key === 'number' ? key : 0,
					date: time && key !== undefined ? dateOf(key as number) : undefined,
					totals: columns.map(total)
				})
			);
		}
		if (category && bucket.raw.size < 1000) bucket.raw.add(isBlank(raw) ? null : raw);
		for (let s = 0; s < columns.length; s++) {
			const column = columns[s];
			const to = bucket.totals[s]!;
			if (!column) {
				add(to, 1);
				continue;
			}
			const v = input.value(i, column.id);
			if (custom[s]) {
				(to.values ??= []).push(v);
				(to.rows ??= []).push(i);
				to.n++;
				continue;
			}
			const n = number(v);
			if (n !== undefined) add(to, n);
			// A count counts the values that are not blank.
			else if (column.kind !== 'number' && !isBlank(v)) to.n++;
		}
	}
	const list = [...buckets.values()];
	if (sorted) list.sort((a, b) => a.key - b.key);
	return { buckets: list, notices, time };
}

function result(
	input: ChartInput,
	t: Total,
	aggregate: ChartAggregate | ((values: unknown[], rows: unknown[]) => unknown)
): number | undefined {
	if (typeof aggregate === 'function') {
		return number(
			aggregate(
				t.values ?? [],
				(t.rows ?? []).map((i) => input.row(i))
			)
		);
	}
	if (aggregate === 'count') return t.n;
	if (!t.n) return undefined;
	if (aggregate === 'sum') return t.sum;
	if (aggregate === 'avg') return t.sum / t.n;
	return aggregate === 'min' ? t.min : t.max;
}

const AGGREGATES = new Set(['sum', 'avg', 'min', 'max', 'count']);

/** A name that no series before it has. */
function unique(name: string, taken: Set<string>): string {
	let next = name;
	for (let n = 2; taken.has(next); n++) next = `${name} (${n})`;
	taken.add(next);
	return next;
}

/** The empty table of a source without data. */
export function emptyTable(chart: ChartPlan, empty: NonNullable<ChartTable['empty']>): ChartTable {
	return {
		source: chart.source,
		type: chart.type,
		stacked: chart.stacked,
		horizontal: chart.horizontal,
		category: chart.category,
		categoryLabel: '',
		valueLabel: '',
		categories: [],
		series: [],
		data: [],
		dots: [],
		time: false,
		aggregate: chart.aggregate,
		notices: [],
		empty
	};
}

/** The table of a chart of rows. */
export function buildTable(input: ChartInput, chart: ChartPlan): ChartTable {
	if (chart.source === 'range' && !input.range) return emptyTable(chart, 'needRange');
	if (chart.source === 'groups' && !input.groupBy.length) return emptyTable(chart, 'needGroups');
	if (!input.order.length || (!chart.category && !chart.series.length))
		return emptyTable(chart, 'empty');
	const { words } = input;
	const known = new Map(input.columns.map((c) => [c.id, c]));
	const category = chart.category ? known.get(chart.category) : undefined;
	if (chart.type === 'scatter') return scatter(input, chart, category, known);

	const pie = chart.type === 'pie' || chart.type === 'donut';
	const ids = chart.series.slice(0, pie ? 1 : MAX_SERIES);
	const columns = ids.map((id) => (id === COUNT ? undefined : known.get(id)));
	const aggregates = columns.map((column) => {
		if (!column) return 'count' as const;
		if (chart.aggregate) return chart.aggregate;
		const own = column.aggregate;
		if (typeof own === 'function') return own as (values: unknown[], rows: unknown[]) => unknown;
		if (typeof own === 'string' && AGGREGATES.has(own)) return own as ChartAggregate;
		return column.kind === 'number' ? 'sum' : 'count';
	});
	const line = chart.type === 'line' || chart.type === 'area';
	const cap = !line ? MAX_BARS : category?.kind === 'date' ? MAX_DATES : MAX_POINTS;
	const collected = collect(
		input,
		columns,
		aggregates.map((a) => typeof a === 'function'),
		category,
		cap
	);
	const { notices } = collected;
	let buckets = collected.buckets;
	const value = (b: Bucket, s: number) => result(input, b.totals[s]!, aggregates[s]!);
	const limit = pie ? MAX_SLICES : cap;
	if (buckets.length > limit) {
		const count = buckets.length;
		const largest = [...buckets].sort((a, b) => (value(b, 0) ?? 0) - (value(a, 0) ?? 0));
		if (pie) {
			const kept = largest.slice(0, limit - 1);
			const rest: Bucket = {
				label: words.other,
				raw: new Set(),
				key: Infinity,
				totals: columns.map(total)
			};
			for (const bucket of largest.slice(limit - 1)) {
				for (const raw of bucket.raw) if (rest.raw.size < 1000) rest.raw.add(raw);
				bucket.totals.forEach((t, s) => merge(rest.totals[s]!, t));
			}
			notices.push({ code: 'other', count: count - kept.length });
			buckets = [...kept, rest];
		} else if (input.sorted || line || collected.time || category?.kind === 'number' || !category) {
			buckets = buckets.slice(0, limit);
			notices.push({ code: 'first', shown: limit, total: count });
		} else {
			buckets = largest.slice(0, limit);
			notices.push({ code: 'top', shown: limit, total: count });
		}
	} else if (pie) {
		buckets = [...buckets].sort((a, b) => (value(b, 0) ?? 0) - (value(a, 0) ?? 0));
	}
	if (chart.series.length > ids.length && !pie)
		notices.push({ code: 'moreSeries', shown: ids.length, total: chart.series.length });

	const taken = new Set<string>();
	const series: ChartSeriesInfo[] = ids.map((id, s) => {
		const column = columns[s];
		const aggregate = aggregates[s]!;
		// The name says the summary when it is not the sum of a number: the number alone would lie.
		const name = !column
			? words.count
			: typeof aggregate === 'function' || aggregate === 'sum'
				? column.label
				: words.measure(aggregate, column.label);
		return { id, name: unique(name, taken), line: chart.lines.includes(id) };
	});
	const labels = new Set<string>();
	const categories: ChartCategory[] = [];
	const data: ChartDatum[] = [];
	const time = collected.time && line && !pie;
	for (const bucket of buckets) {
		const values = series.map((_, s) => value(bucket, s));
		// A slice of zero or less has no size.
		if (pie && !(values[0]! > 0)) continue;
		if (time && !bucket.date) continue;
		const label = unique(bucket.label, labels);
		const k = categories.length;
		const raw = [...bucket.raw];
		let between: [unknown, unknown] | undefined;
		if (
			category &&
			(collected.time || notices.some((n) => n.code === 'bins')) &&
			bucket.key < Infinity
		) {
			let low: unknown, high: unknown;
			for (const v of raw) {
				if (v === null) continue;
				if (low === undefined || compareValues(v, low) < 0) low = v;
				if (high === undefined || compareValues(v, high) > 0) high = v;
			}
			if (low !== undefined) between = [low, high];
		}
		categories.push({ label, values: raw, between, date: bucket.date });
		values.forEach((v, s) => {
			if (v === undefined) return;
			const datum: ChartDatum = { c: label, k, s: series[s]!.name, v };
			if (time) datum.d = bucket.date;
			data.push(datum);
		});
	}
	const table: ChartTable = {
		source: chart.source,
		type: chart.type,
		stacked: chart.stacked && series.length > 1,
		horizontal: chart.horizontal,
		category: chart.category,
		categoryLabel: category?.label ?? '',
		valueLabel: series.length === 1 ? series[0]!.name : '',
		categories,
		series,
		data,
		dots: [],
		time,
		aggregate: chart.aggregate,
		notices
	};
	if (!data.length) table.empty = 'empty';
	return table;
}

function scatter(
	input: ChartInput,
	chart: ChartPlan,
	x: ChartColumn | undefined,
	known: ReadonlyMap<string, ChartColumn>
): ChartTable {
	const columns = chart.series
		.filter((id) => id !== COUNT && known.get(id)?.kind === 'number')
		.slice(0, MAX_SERIES)
		.map((id) => known.get(id)!);
	if (x?.kind !== 'number' || !columns.length) return emptyTable(chart, 'empty');
	const notices: ChartNotice[] = [];
	const { order } = input;
	const step = Math.max(1, Math.ceil((order.length * columns.length) / MAX_DOTS));
	const taken = new Set<string>();
	const series = columns.map((c) => ({ id: c.id, name: unique(c.label, taken), line: false }));
	const dots: ChartDot[] = [];
	for (let k = 0; k < order.length; k += step) {
		const i = order[k]!;
		const at = number(input.value(i, x.id));
		if (at === undefined) continue;
		columns.forEach((c, s) => {
			const v = number(input.value(i, c.id));
			if (v !== undefined) dots.push({ x: at, y: v, s: series[s]!.name });
		});
	}
	if (step > 1)
		notices.push({
			code: 'sampled',
			shown: dots.length,
			total: order.length * columns.length
		});
	const table = emptyTable(chart, 'empty');
	Object.assign(table, {
		categoryLabel: x.label,
		valueLabel: series.length === 1 ? series[0]!.name : '',
		series,
		dots,
		notices
	});
	if (dots.length) delete table.empty;
	return table;
}

/** The text of a notice. */
export function noticeText(
	notice: ChartNotice,
	words: GridChartMessages,
	locale: string | undefined
): string {
	const n = (v: number) => v.toLocaleString(locale);
	switch (notice.code) {
		case 'top':
			return words.top(n(notice.shown), n(notice.total));
		case 'first':
			return words.first(n(notice.shown), n(notice.total));
		case 'sampled':
			return words.sampled(n(notice.shown), n(notice.total));
		case 'moreSeries':
			return words.moreSeries(n(notice.shown), n(notice.total));
		case 'other':
			return words.other8(n(notice.count));
		case 'grouped':
			return words.grouped(notice.unit);
		default:
			return words[notice.code];
	}
}
