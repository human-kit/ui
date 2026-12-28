/**
 * The logic of rectangular ranges of cells, without the DOM: selection with the keys of a spreadsheet,
 * copy, fill series, and the aggregates of a status bar. A cell is a pair of positions in the view.
 */
import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import type { ExportColumn } from './delimited.js';
import { isNumberText, neutralize, tsvWriter } from './lines.js';
import type { Area } from './types.js';
import { isBlank, isIsoDate } from './values.js';

export type CellPosition = { row: number; column: number };
/** A rectangle from the cell where it started to the cell where it ends. */
export type Range = { anchor: CellPosition; focus: CellPosition };
/** The ranges, and the last one is the active one. Each function returns a new selection. */
export type Selection = { readonly ranges: readonly Range[] };
/** The number of rows and columns of the view. */
export type ViewSize = { rows: number; columns: number };

export function areaOf({ anchor, focus }: Range): Area {
	return {
		top: Math.min(anchor.row, focus.row),
		left: Math.min(anchor.column, focus.column),
		bottom: Math.max(anchor.row, focus.row),
		right: Math.max(anchor.column, focus.column)
	};
}

export type SelectKeys = { shift?: boolean; ctrl?: boolean };

/**
 * A click on a cell. Alone, it selects the cell. With `shift`, the active range goes from its start to
 * the cell. With `ctrl`, the cell starts one more range, or leaves the selection when it is a range alone.
 * With both, the active range changes and the other ranges stay.
 */
export function selectCell(
	selection: Selection,
	cell: CellPosition,
	{ shift, ctrl }: SelectKeys = {}
): Selection {
	const { ranges } = selection;
	const active = ranges[ranges.length - 1];
	if (shift && active) {
		const next = { anchor: active.anchor, focus: cell };
		return { ranges: ctrl ? [...ranges.slice(0, -1), next] : [next] };
	}
	const next = { anchor: cell, focus: cell };
	if (!ctrl) return { ranges: [next] };
	const at = ranges.findIndex(
		({ anchor, focus }) =>
			anchor.row === cell.row &&
			anchor.column === cell.column &&
			focus.row === cell.row &&
			focus.column === cell.column
	);
	return { ranges: at < 0 ? [...ranges, next] : ranges.filter((_, i) => i !== at) };
}

export type Direction = 'up' | 'down' | 'left' | 'right';
export type MoveOptions = {
	/** The key `shift`: the end of the active range moves, and its start stays. */
	extend?: boolean;
	/** The key `ctrl`: go to the edge of the data. */
	jump?: boolean;
	/** The number of cells of one step, for example the rows of a page. */
	step?: number;
	/** Tells which cells are empty, for `jump`. Without it, `jump` goes to the edge of the view. */
	isEmpty?: (row: number, column: number) => boolean;
};

/** A move with an arrow key. `focus` of the last range is the cell to keep in view. */
export function moveCell(
	selection: Selection,
	direction: Direction,
	size: ViewSize,
	{ extend, jump, step = 1, isEmpty }: MoveOptions = {}
): Selection {
	if (size.rows <= 0 || size.columns <= 0) return { ranges: [] };
	const active = selection.ranges[selection.ranges.length - 1];
	const from = active ? (extend ? active.focus : active.anchor) : { row: 0, column: 0 };
	const vertical = direction === 'up' || direction === 'down';
	const sign = direction === 'up' || direction === 'left' ? -1 : 1;
	const length = vertical ? size.rows : size.columns;
	const start = Math.min(Math.max(vertical ? from.row : from.column, 0), length - 1);
	const inside = (i: number) => i >= 0 && i < length;
	let to = Math.min(Math.max(start + sign * step, 0), length - 1);
	if (jump) {
		const empty = (i: number) =>
			isEmpty ? (vertical ? isEmpty(i, from.column) : isEmpty(from.row, i)) : false;
		to = start;
		if (inside(start + sign) && !empty(start) && !empty(start + sign)) {
			// Inside data: to the last cell before an empty one.
			while (inside(to + sign) && !empty(to + sign)) to += sign;
		} else {
			// At the edge of data: to the next cell with a value, or to the edge of the view.
			while (inside(to + sign)) {
				to += sign;
				if (isEmpty && !empty(to)) break;
			}
		}
	}
	const cell = vertical ? { row: to, column: from.column } : { row: from.row, column: to };
	if (!extend) return { ranges: [{ anchor: cell, focus: cell }] };
	const next = { anchor: active?.anchor ?? cell, focus: cell };
	return { ranges: [...selection.ranges.slice(0, -1), next] };
}

/** All cells of the view, or of some of its columns or rows. */
export function selectAll({ rows, columns }: ViewSize): Selection {
	if (rows <= 0 || columns <= 0) return { ranges: [] };
	return {
		ranges: [{ anchor: { row: 0, column: 0 }, focus: { row: rows - 1, column: columns - 1 } }]
	};
}

export function isSelected(selection: Selection, { row, column }: CellPosition): boolean {
	return selection.ranges.some((range) => {
		const a = areaOf(range);
		return row >= a.top && row <= a.bottom && column >= a.left && column <= a.right;
	});
}

/** The rows from `top` to `bottom` that have the same intervals of columns. */
type Band = { top: number; bottom: number; columns: [from: number, to: number][] };

/** The union of the ranges, so that no cell counts two times. */
function bands(selection: Selection): Band[] {
	const areas = selection.ranges.map(areaOf);
	const edges = [...new Set(areas.flatMap((a) => [a.top, a.bottom + 1]))].sort((a, b) => a - b);
	const out: Band[] = [];
	for (let e = 0; e + 1 < edges.length; e++) {
		const top = edges[e];
		const inside = areas
			.filter((a) => a.top <= top && a.bottom >= top)
			.sort((a, b) => a.left - b.left);
		if (!inside.length) continue;
		const columns: [number, number][] = [];
		for (const { left, right } of inside) {
			const last = columns[columns.length - 1];
			if (last && left <= last[1] + 1) last[1] = Math.max(last[1], right);
			else columns.push([left, right]);
		}
		out.push({ top, bottom: edges[e + 1] - 1, columns });
	}
	return out;
}

/** The selection as rectangles that do not cover each other, from the top and then from the left. */
export function selectedAreas(selection: Selection): Area[] {
	return bands(selection).flatMap(({ top, bottom, columns }) =>
		columns.map(([left, right]) => ({ top, left, bottom, right }))
	);
}

/** Calls `visit` one time for each selected cell, line by line. */
export function forEachCell(
	selection: Selection,
	visit: (row: number, column: number) => void
): void {
	for (const { top, bottom, columns } of bands(selection))
		for (let row = top; row <= bottom; row++)
			for (const [from, to] of columns)
				for (let column = from; column <= to; column++) visit(row, column);
}

/** The rows and the columns that the user sees. `V` has the computed fields, and `R` is the row. */
export type RangeView<R, V = R> = {
	/** The position in the items of each row. -1 is a row without data, such as a group. */
	rows?: ArrayLike<number>;
	/** The columns in the order in which they show. */
	columns: readonly ExportColumn<R, V>[];
};

type Column = {
	field?: string;
	header?: string;
	format?: (value: unknown, row: unknown) => string;
	value?: (row: unknown) => unknown;
};
type AnyView = { rows?: ArrayLike<number>; columns: readonly unknown[]; computed?: Computed };

/** The function that gives the value of each column of the view. */
function readers({ columns, computed }: AnyView) {
	return (columns as readonly (string | Column)[]).map((given) => {
		const column = typeof given === 'string' ? ({ field: given } as Column) : given;
		return { column, get: column.value ?? getter(column.field as string, computed) };
	});
}

export type CopyOptions = {
	/**
	 * `'formatted'` gives the texts that the grid shows, and `'raw'` gives values that an editor with the
	 * same `locale` and `timeZone` reads back. The default is `'formatted'`.
	 */
	values?: 'formatted' | 'raw';
	/** A first line with the headers. */
	header?: boolean;
	locale?: string;
	timeZone?: 'local' | 'utc';
	/** See `serializeTsv`. The default is `false`. */
	escapeFormulas?: boolean;
};

const two = (n: number) => String(n).padStart(2, '0');

function dateText(d: Date, utc: boolean): string {
	if (Number.isNaN(d.getTime())) return '';
	const [y, month, day, h, min, s, ms] = utc
		? [
				d.getUTCFullYear(),
				d.getUTCMonth() + 1,
				d.getUTCDate(),
				d.getUTCHours(),
				d.getUTCMinutes(),
				d.getUTCSeconds(),
				d.getUTCMilliseconds()
			]
		: [
				d.getFullYear(),
				d.getMonth() + 1,
				d.getDate(),
				d.getHours(),
				d.getMinutes(),
				d.getSeconds(),
				d.getMilliseconds()
			];
	let out = `${String(y).padStart(4, '0')}-${two(month)}-${two(day)}`;
	if (h || min || s || ms) out += ` ${two(h)}:${two(min)}`;
	if (s || ms) out += `:${two(s)}`;
	if (ms) out += `.${String(ms).padStart(3, '0')}`;
	return out;
}

/**
 * The clipboard text of the selection. With more than one range, it has each selected row and column
 * one time, and a cell that is not selected is empty. A row without data does not show.
 */
export function copyRange<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	selection: Selection,
	options: RangeView<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>> &
		CopyOptions & { computed?: C }
): string {
	const { rows, values = 'formatted', header, locale, timeZone, escapeFormulas } = options;
	const raw = values === 'raw';
	const utc = timeZone === 'utc';
	const columns = readers(options as unknown as AnyView);
	const list = bands(selection);
	const used = new Set<number>();
	for (const band of list)
		for (const [from, to] of band.columns)
			for (let c = from; c <= Math.min(to, columns.length - 1); c++) used.add(c);
	const order = [...used].sort((a, b) => a - b);
	const decimal =
		raw && locale
			? (new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')
					?.value ?? '.')
			: '.';

	const out = tsvWriter();
	/** Writes one line, and stops formulas when the caller asks. */
	const push = (cells: string[]) => {
		if (escapeFormulas)
			for (let i = 0; i < cells.length; i++)
				cells[i] = neutralize(cells[i], isNumberText(cells[i]));
		out.push(cells);
	};
	if (header && order.length) {
		const computed = (options as unknown as AnyView).computed;
		push(
			order.map((c) => {
				const { header, field } = columns[c].column;
				return header ?? computed?.find((v) => v.id === field)?.header ?? field ?? '';
			})
		);
	}
	const count = rows ? rows.length : items.length;
	// The writer makes a text from the cells at once, so one list serves each line.
	const line = new Array<string>(order.length);
	for (const { top, bottom, columns: inside } of list) {
		const selected = order.map((c) => inside.some(([from, to]) => c >= from && c <= to));
		for (let r = top; r <= Math.min(bottom, count - 1); r++) {
			const index = rows ? rows[r] : r;
			if (index < 0) continue;
			const row = items[index];
			line.fill('');
			for (let i = 0; i < order.length; i++) {
				if (!selected[i]) continue;
				const { column, get } = columns[order[i]];
				const v = get(row);
				if (v === null || v === undefined) continue;
				if (column.format && (!raw || (typeof v === 'object' && !(v instanceof Date))))
					line[i] = column.format(v, row);
				else if (v instanceof Date)
					line[i] = raw ? dateText(v, utc) : Number.isNaN(v.getTime()) ? '' : v.toISOString();
				else if (typeof v === 'number') line[i] = String(v).replace('.', decimal);
				else line[i] = String(v);
			}
			push(line);
		}
	}
	return out.text('\r\n');
}

export type RangeSummary = {
	/** The cells that have a value. */
	count: number;
	/** The cells with a number. `sum`, `avg`, `min` and `max` use only these. */
	numbers: number;
	sum: number;
	avg: number | null;
	min: number | null;
	max: number | null;
};

/**
 * The aggregates of the selected cells, for a status bar. A value of type `bigint` counts as a number,
 * and a very large one loses digits.
 */
export function summarizeRange<
	R,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	selection: Selection,
	options: RangeView<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>> & { computed?: C }
): RangeSummary {
	const { rows } = options;
	const columns = readers(options as unknown as AnyView);
	const size = rows ? rows.length : items.length;
	let count = 0;
	let numbers = 0;
	let sum = 0;
	let min = Infinity;
	let max = -Infinity;
	for (const { top, bottom, left, right } of selectedAreas(selection)) {
		const end = Math.min(bottom, size - 1);
		for (let c = left; c <= Math.min(right, columns.length - 1); c++) {
			const { get } = columns[c];
			for (let r = top; r <= end; r++) {
				const index = rows ? rows[r] : r;
				if (index < 0) continue;
				let v = get(items[index]);
				if (typeof v === 'bigint') v = Number(v);
				if (typeof v === 'number') {
					if (v !== v) continue;
					count++;
					numbers++;
					sum += v;
					if (v < min) min = v;
					if (v > max) max = v;
				} else if (!isBlank(v)) count++;
			}
		}
	}
	return {
		count,
		numbers,
		sum,
		avg: numbers ? sum / numbers : null,
		min: numbers ? min : null,
		max: numbers ? max : null
	};
}

/** `true` when each step from one value to the next is the same. */
function steady(list: readonly number[], tolerance = 0): boolean {
	const step = list[1] - list[0];
	for (let i = 2; i < list.length; i++)
		if (Math.abs(list[i] - list[i - 1] - step) > tolerance) return false;
	return true;
}

function decimals(v: number): number {
	const [mantissa, power = '0'] = String(v).split('e');
	const point = mantissa.indexOf('.');
	return Math.max(0, (point < 0 ? 0 : mantissa.length - point - 1) - Number(power));
}

const DAY = 86400000;

/** The next dates of a list. Dates move by months or by days of the calendar, or by a fixed time. */
function dates(list: readonly Date[], count: number, single: number, utc: boolean): Date[] {
	const part = (d: Date) =>
		utc
			? {
					y: d.getUTCFullYear(),
					m: d.getUTCMonth(),
					d: d.getUTCDate(),
					time: d.getTime() - Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
				}
			: {
					y: d.getFullYear(),
					m: d.getMonth(),
					d: d.getDate(),
					time:
						(d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) * 1000 +
						d.getMilliseconds()
				};
	const parts = list.map(part);
	const last = parts[parts.length - 1];
	const make = (y: number, m: number, d: number) => {
		const out = new Date(0);
		if (utc) {
			out.setUTCFullYear(y, m, d);
			out.setTime(out.getTime() - (out.getTime() % DAY) + last.time);
		} else {
			out.setFullYear(y, m, d);
			const t = last.time;
			out.setHours(Math.floor(t / 3600000), Math.floor(t / 60000) % 60, 0, t % 60000);
		}
		return out;
	};
	const sameTime = parts.every((p) => p.time === last.time);
	const length = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
	const day = Math.max(...parts.map((p) => p.d));
	// The same day of each month, or the last day of a shorter month.
	const monthly =
		list.length > 1 &&
		sameTime &&
		parts.every((p) => p.d === Math.min(day, length(p.y, p.m))) &&
		parts.some((p, i) => i > 0 && p.m + p.y * 12 !== parts[0].m + parts[0].y * 12) &&
		steady(parts.map((p) => p.y * 12 + p.m));
	const out: Date[] = [];
	if (monthly) {
		const step =
			last.y * 12 + last.m - (parts[parts.length - 2].y * 12 + parts[parts.length - 2].m);
		for (let k = 1; k <= count; k++) {
			const month = last.y * 12 + last.m + step * k;
			const y = Math.floor(month / 12);
			const m = month - y * 12;
			out.push(make(y, m, Math.min(day, length(y, m))));
		}
		return out;
	}
	const days = parts.map((p) => Date.UTC(p.y, p.m, p.d) / DAY);
	if (sameTime && (list.length === 1 || steady(days))) {
		const step = list.length === 1 ? single : days[days.length - 1] - days[days.length - 2];
		for (let k = 1; k <= count; k++) out.push(make(last.y, last.m, last.d + step * k));
		return out;
	}
	const times = list.map((d) => d.getTime());
	if (times.length < 2 || !steady(times)) return repeat(list, count);
	const step = times[times.length - 1] - times[times.length - 2];
	for (let k = 1; k <= count; k++) out.push(new Date(times[times.length - 1] + step * k));
	return out;
}

function repeat<V>(list: readonly V[], count: number): V[] {
	return Array.from({ length: count }, (_, i) => list[i % list.length]);
}

/**
 * The values of a fill handle: the next `count` values after `values`. Numbers and dates with one step
 * continue it, one date goes one day more, and each other list repeats. With `reverse`, the values go
 * before the first one, and the nearest comes first.
 */
export function fillSeries<V>(
	values: readonly V[],
	count: number,
	{ reverse = false, timeZone }: { reverse?: boolean; timeZone?: 'local' | 'utc' } = {}
): V[] {
	if (!values.length || count <= 0) return [];
	const list = reverse ? [...values].reverse() : values;
	const single = reverse ? -1 : 1;
	const all = (test: (v: unknown) => boolean) => list.every(test);
	const n = list.length;
	if (n > 1 && all((v) => Number.isFinite(v))) {
		const numbers = list as readonly number[];
		const size = Math.max(1, ...numbers.map(Math.abs));
		if (steady(numbers, size * 1e-12)) {
			const step = (numbers[n - 1] - numbers[0]) / (n - 1);
			const places = Math.min(15, Math.max(...numbers.map(decimals)));
			return Array.from(
				{ length: count },
				(_, i) => Number((numbers[n - 1] + step * (i + 1)).toFixed(places)) as V
			);
		}
	}
	if (n > 1 && all((v) => typeof v === 'bigint')) {
		const numbers = list as unknown as readonly bigint[];
		const step = numbers[1] - numbers[0];
		if (numbers.every((v, i) => !i || v - numbers[i - 1] === step))
			return Array.from({ length: count }, (_, i) => (numbers[n - 1] + step * BigInt(i + 1)) as V);
	}
	if (all((v) => v instanceof Date && !Number.isNaN(v.getTime())))
		return dates(list as readonly Date[], count, single, timeZone === 'utc') as V[];
	if (all((v) => typeof v === 'string' && v.length === 10 && isIsoDate(v))) {
		const given = (list as readonly string[]).map((v) => new Date(`${v}T00:00:00Z`));
		if (given.every((d) => !Number.isNaN(d.getTime())))
			return dates(given, count, single, true).map((d) => d.toISOString().slice(0, 10) as V);
	}
	return repeat(list, count);
}
