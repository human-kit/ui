/** PDF files of rows: tables with their headers, groups and totals on as many pages as they need. */
import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import { GROUP_ENTRY, TOTAL_ENTRY, type FlatList } from './flat.js';
import { pdfParts } from './pdf-file.js';
import {
	layout,
	type CellModel,
	type RowModel,
	type Setup,
	type TableModel
} from './pdf-layout.js';
import { fontBook, type PdfTextProblem } from './pdf-text.js';
import type { PdfFont } from './pdf-ttf.js';
import type { Field, FieldOf, Present, Scalar } from './types.js';
import { isoDay, scalarFields } from './values.js';

export { PdfFontError, pdfFont, type PdfFont, type PdfFontFiles } from './pdf-ttf.js';
export { PdfTextError, type PdfTextProblem } from './pdf-text.js';

export type PdfStyle = {
	bold?: boolean;
	italic?: boolean;
	/** The size of the text in points. */
	size?: number;
	/** A color as `#RRGGBB`. */
	color?: string;
	fill?: string;
	align?: 'left' | 'center' | 'right';
	valign?: 'top' | 'center' | 'bottom';
	/** `false` cuts a long text with `…`. The default is `true`. */
	wrap?: boolean;
};
export type PdfNumberFormat =
	'integer' | 'decimal' | 'percent' | (Intl.NumberFormatOptions & { decimals?: number });
export type PdfDateFormat = 'date' | 'datetime' | 'time' | Intl.DateTimeFormatOptions;

/** A link. Only `http`, `https`, `mailto` and `tel` become links, and each other one stays text. */
export type PdfLink = { link: string; text?: string };
export type PdfValue = Scalar | PdfLink | null | undefined;
/** A cell of a line that is not a row of data. */
export type PdfCell =
	| PdfValue
	| {
			value: PdfValue;
			style?: PdfStyle;
			format?: PdfNumberFormat | PdfDateFormat;
			/** The number of columns of the cell. The next cells of the line come after them. */
			colSpan?: number;
			/** The number of lines of the cell. The next lines skip its columns. */
			rowSpan?: number;
	  };

type Shared<T, R> = {
	header?: string;
	/** In points, 72 for each inch. Without it, the width fits the content. */
	width?: number;
	style?: PdfStyle | ((value: T, row: R) => PdfStyle | undefined);
	/** The link of the cell. See `PdfLink` for the protocols. */
	href?: (value: T, row: R) => string | null | undefined;
};
/** A function gets `null` for `row` on a line of totals. */
type FormatOf<T, R> =
	| ((value: T, row: R | null) => string)
	| ([T] extends [number | bigint]
			? PdfNumberFormat
			: [T] extends [Date | string]
				? PdfDateFormat
				: never);

/**
 * A field name, a field with its header and format, or a value that a function makes. A field of objects
 * needs a function in `format`. `V` has the computed fields, and `R` is the row.
 */
export type PdfColumn<R, V = R> =
	| FieldOf<V, Scalar>
	| {
			[K in Field<V>]: [Present<V, K>] extends [Scalar]
				? Shared<Present<V, K>, R> & { field: K; format?: FormatOf<Present<V, K>, R> }
				: Shared<Present<V, K>, R> & {
						field: K;
						format: (value: Present<V, K>, row: R | null) => string;
					};
	  }[Field<V>]
	| (Shared<PdfValue, R> & {
			field?: never;
			value: (row: R) => PdfValue;
			format?: PdfNumberFormat | PdfDateFormat;
	  });

/** A total with its own format, for example the number of the rows below a column of texts. */
export type PdfTotal = {
	value: PdfValue;
	format?: PdfNumberFormat | PdfDateFormat;
	style?: PdfStyle;
};

export type PdfGroups<V> = {
	/** The lines in their order, from `grouping.flatten()`. */
	list: FlatList;
	/** The text of the line of a group. */
	label: (group: number) => string;
	/** The totals of a group by field, for example `(id) => totals.get(id)`. -1 is all rows. */
	totals?: (group: number) => { readonly [K in Field<V>]?: Present<V, K> | PdfTotal | null };
	/**
	 * The text in the first column of a line of totals, when that column has no total. A function gets
	 * `null` for the total of all rows. The default is `Total` and the text of the group.
	 */
	totalLabel?: string | ((group: number | null) => string);
	/**
	 * A page that starts inside a group shows the headings of its groups again. The default text is that
	 * of the group and `(cont.)`. A function gives another text, and `false` leaves them out.
	 */
	continued?: boolean | ((group: number) => string);
};

export type PdfTableOptions<R, V = R> = {
	/** A heading before the table. */
	title?: string;
	/** The default is each field that can go in a cell. */
	columns?: readonly PdfColumn<R, V>[];
	/** The rows and their order. */
	indexes?: Uint32Array;
	/** `false` leaves out the line of the names of the columns. */
	header?: boolean;
	/** Lines above the names of the columns, for example groups of columns. They repeat on each page. */
	top?: readonly (readonly PdfCell[])[];
	/** Lines after the data, for example totals. */
	bottom?: readonly (readonly PdfCell[])[];
	/** Groups and their totals. They give the rows and their order, so do not give `indexes`. */
	groups?: PdfGroups<V>;
	/**
	 * Ranges of cells that become one, for example `A1:A2`. The letters are the columns of the table, and
	 * the lines count from 1 at the first line of the table.
	 */
	merges?: readonly `${string}:${string}`[];
	style?: PdfStyle;
	headerStyle?: PdfStyle;
	/** `index` is the position of the row in the items. */
	rowStyle?: PdfStyle | ((row: R, index: number) => PdfStyle | undefined);
	groupStyle?: PdfStyle;
	totalStyle?: PdfStyle;
	/** A fill for each second row of data. A text is its color. */
	zebra?: boolean | string;
	/** The default is a line below each row. */
	borders?: 'all' | 'rows' | 'none';
	borderColor?: string;
	/** When the columns do not fit, the number of first columns on each page. The default is 1. */
	repeatColumns?: number;
	/** `false` puts the table below the one before it, when it fits. The default is `true`. */
	pageBreak?: boolean;
	/** `false` keeps a narrow table narrow. The default is `true`. */
	stretch?: boolean;
	/** `'utc'` writes the UTC date and time of each `Date`. The default is the local one. */
	timeZone?: 'local' | 'utc';
	/** The locale of the numbers and dates. The default is that of the document. */
	locale?: string;
};

export type PdfTable = { readonly title?: string; readonly model: (locale?: string) => TableModel };

export type PdfPageInfo = {
	page: number;
	pages: number;
	/** The title of the document. */
	title: string;
	/** The title of the table of the page. */
	table: string;
};
export type PdfText = string | ((page: PdfPageInfo) => string);
/** One line of text above or below the tables of each page. */
export type PdfBand = { left?: PdfText; center?: PdfText; right?: PdfText; style?: PdfStyle };

export type PdfPageSize =
	'a3' | 'a4' | 'a5' | 'letter' | 'legal' | 'tabloid' | readonly [width: number, height: number];

export type PdfOptions = {
	/** A name, or a width and a height in points. The default is `'a4'`. */
	pageSize?: PdfPageSize;
	orientation?: 'portrait' | 'landscape';
	/** In points. The default is 36, which is half an inch. */
	margin?: number | { top?: number; right?: number; bottom?: number; left?: number };
	/** The default is 9. */
	fontSize?: number;
	header?: PdfBand;
	footer?: PdfBand;
	/** The default is the title of the first table. */
	title?: string;
	author?: string;
	subject?: string;
	keywords?: string;
	creator?: string;
	/** Without it, the same data gives the same file. */
	created?: Date;
	/** The language of the text, for example `es-AR`. A screen reader uses it. */
	language?: string;
	/** The locale of the numbers and dates. The default is `language`. */
	locale?: string;
	/** A font from `pdfFont` for all the text, in place of the standard one. */
	font?: PdfFont;
	/** Fonts for the characters that the other fonts do not have, in order. */
	fallbackFonts?: readonly PdfFont[];
	/**
	 * A text that the document cannot show correctly, one time for each character. Without this function,
	 * such a text stops the export with `PdfTextError`.
	 */
	onTextProblem?: (problem: PdfTextProblem) => void;
	/** `false` leaves out the structure for screen readers, which makes a smaller file. */
	tagged?: boolean;
	compress?: boolean;
};

const SIZES: Record<Extract<PdfPageSize, string>, readonly [number, number]> = {
	a3: [841.89, 1190.55],
	a4: [595.28, 841.89],
	a5: [419.53, 595.28],
	letter: [612, 792],
	legal: [612, 1008],
	tabloid: [792, 1224]
};
const NUMBERS: Record<string, Intl.NumberFormatOptions> = {
	integer: { maximumFractionDigits: 0 },
	decimal: { minimumFractionDigits: 2, maximumFractionDigits: 2 },
	percent: { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }
};
const PLAIN: Intl.NumberFormatOptions = { useGrouping: false, maximumFractionDigits: 20 };
const DAY: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
const DATES: Record<string, Intl.DateTimeFormatOptions> = {
	date: DAY,
	datetime: { ...DAY, hour: '2-digit', minute: '2-digit' },
	time: { hour: '2-digit', minute: '2-digit', second: '2-digit' }
};
const TOTAL_KEYS = new Set(['value', 'format', 'style']);
const GROUP_INDENT = 10;
// The rows that give the widths of the columns.
const SAMPLE = 500;

type Format = PdfNumberFormat | PdfDateFormat | ((value: unknown, row: unknown) => string);
type Column = {
	field?: string;
	header?: string;
	width?: number;
	format?: Format;
	style?: PdfStyle | ((value: unknown, row: unknown) => PdfStyle | undefined);
	href?: (value: unknown, row: unknown) => string | null | undefined;
	value?: (row: unknown) => unknown;
};
type BuildOptions = Omit<PdfTableOptions<unknown>, 'columns' | 'rowStyle' | 'groups'> & {
	columns?: readonly unknown[];
	computed?: Computed;
	rowStyle?: PdfStyle | ((row: unknown, index: number) => PdfStyle | undefined);
	groups?: Omit<PdfGroups<unknown>, 'totals'> & {
		totals?: (group: number) => Record<string, unknown>;
	};
};

/** The text of a value, with one `Intl` object for each format. */
function formatter(locale: string | undefined, utc: boolean) {
	const numbers = new Map<unknown, Intl.NumberFormat>();
	const dates = new Map<unknown, Intl.DateTimeFormat>();
	const texts = new Map<unknown, Intl.DateTimeFormat>();

	function number(format: unknown): Intl.NumberFormat {
		let found = numbers.get(format);
		if (!found) {
			let options = PLAIN;
			if (typeof format === 'string') options = NUMBERS[format] ?? PLAIN;
			else if (typeof format === 'object' && format !== null) {
				const { decimals, ...rest } = format as Intl.NumberFormatOptions & { decimals?: number };
				options = {
					...(rest.currency !== undefined && { style: 'currency' }),
					...rest,
					...(decimals !== undefined && {
						minimumFractionDigits: decimals,
						maximumFractionDigits: decimals
					})
				};
			}
			numbers.set(format, (found = new Intl.NumberFormat(locale, options)));
		}
		return found;
	}

	function date(
		cache: typeof dates,
		format: unknown,
		timeZone: string | undefined
	): Intl.DateTimeFormat {
		let found = cache.get(format);
		if (!found) {
			const options =
				typeof format === 'string' ? DATES[format] : (format as Intl.DateTimeFormatOptions);
			cache.set(format, (found = new Intl.DateTimeFormat(locale, { timeZone, ...options })));
		}
		return found;
	}

	return (value: unknown, format: Format | undefined, row: unknown): string => {
		if (value === null || value === undefined || value === '') return '';
		if (typeof format === 'function') return format(value, row);
		if (typeof value === 'number')
			return Number.isFinite(value) ? number(format).format(value) : '';
		if (typeof value === 'bigint') return number(format).format(value);
		if (value instanceof Date) {
			if (Number.isNaN(value.getTime())) return '';
			const time = utc
				? value.getUTCHours() || value.getUTCMinutes()
				: value.getHours() || value.getMinutes();
			return date(dates, format ?? (time ? 'datetime' : 'date'), utc ? 'UTC' : undefined).format(
				value
			);
		}
		if (typeof value === 'string') {
			// A date in a text keeps its date and time. No time zone moves it.
			if (format === undefined || isoDay(value) !== isoDay(value)) return value;
			const part = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?/.exec(value);
			if (!part) return value;
			const [, y, month, d, h = 0, min = 0, s = 0] = part;
			const time = Date.UTC(+y, +month - 1, +d, +h, +min, +s);
			return Number.isNaN(time) ? value : date(texts, format, 'UTC').format(time);
		}
		return typeof value === 'object' ? JSON.stringify(value) : String(value);
	};
}

const isNumeric = (value: unknown) => typeof value === 'number' || typeof value === 'bigint';
const isDay = (value: unknown) => typeof value === 'string' && isoDay(value) === isoDay(value);
/** A value that reads as one word, such as a number or a date. */
const isWhole = (value: unknown) => isNumeric(value) || value instanceof Date;

function linkOf(target: string): string | undefined {
	const safe =
		/^(https?:|mailto:|tel:)/i.test(target) &&
		target.length < 2080 &&
		// eslint-disable-next-line no-control-regex -- a link cannot hold these characters.
		!/[\u0000-\u001f]/.test(target);
	return safe ? target : undefined;
}

const isLink = (value: unknown): value is PdfLink =>
	typeof value === 'object' && value !== null && typeof (value as PdfLink).link === 'string';

/** The column of a letter such as `AB`, from 0. */
const columnAt = (letters: string) =>
	[...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

type Merge = { col: number; colSpan: number; rowSpan: number };

/** The merged ranges, by the line and column of each cell that they have. */
function mergeMap(merges: readonly string[], columns: number) {
	const lines = new Map<number, Map<number, Merge | null>>();
	for (const range of merges) {
		const match = /^([A-Z]{1,3})(\d{1,7}):([A-Z]{1,3})(\d{1,7})$/.exec(range);
		if (!match) throw new Error(`Not a range of cells: ${range}`);
		const [left, right] = [columnAt(match[1]), columnAt(match[3])].sort((a, b) => a - b);
		const [top, bottom] = [Number(match[2]), Number(match[4])].sort((a, b) => a - b);
		if (right >= columns || top < 1) throw new Error(`A range outside of the table: ${range}`);
		const origin = { col: left, colSpan: right - left + 1, rowSpan: bottom - top + 1 };
		for (let line = top; line <= bottom; line++) {
			let cells = lines.get(line);
			if (!cells) lines.set(line, (cells = new Map()));
			for (let c = left; c <= right; c++) {
				if (cells.has(c)) throw new Error(`Two merged ranges have the same cell: ${range}`);
				cells.set(c, line === top && c === left ? origin : null);
			}
		}
	}
	return lines;
}

function buildTable(
	items: readonly unknown[],
	options: BuildOptions,
	documentLocale: string | undefined
): TableModel {
	const {
		header = true,
		headerStyle,
		top = [],
		bottom = [],
		groups,
		merges = [],
		indexes,
		computed,
		rowStyle,
		zebra
	} = options;
	if (groups && indexes) throw new Error('Give `groups` or `indexes`, not both');
	const format = formatter(options.locale ?? documentLocale, options.timeZone === 'utc');
	const given = options.columns ?? [...scalarFields(items), ...(computed ?? []).map((c) => c.id)];
	const columns = (given as readonly (string | Column)[]).map((c) =>
		typeof c === 'string' ? ({ field: c } as Column) : c
	);
	const getters = columns.map((c) =>
		c.field === undefined ? (c.value ?? (() => undefined)) : getter(c.field, computed)
	);
	const n = indexes ? indexes.length : items.length;
	const at = (i: number) => (indexes ? indexes[i] : i);
	// A column of numbers has its text on the right, also in its header and totals.
	const numeric = columns.map((_, c) => {
		for (let i = 0; i < Math.min(items.length, 100); i++) {
			const v = getters[c](items[i]);
			if (v !== null && v !== undefined) return isNumeric(v);
		}
		return false;
	});

	const base = options.style ?? {};
	const stripe: PdfStyle = {
		...base,
		fill: typeof zebra === 'string' ? zebra : '#F5F5F5'
	};
	const columnStyles = columns.map((c) => (typeof c.style === 'object' ? c.style : undefined));
	const plain = columnStyles.map((s) => (s ? { ...base, ...s } : base));
	const striped = columnStyles.map((s) => (s ? { ...stripe, ...s } : stripe));
	const headStyle: PdfStyle = { bold: true, fill: '#EDEDED', ...base, ...headerStyle };
	const groupStyle: PdfStyle = { bold: true, fill: '#F7F7F7', ...base, ...options.groupStyle };
	const totalStyle: PdfStyle = { bold: true, ...base, ...options.totalStyle };

	const empty = (col: number, style: PdfStyle): CellModel => ({
		col,
		colSpan: 1,
		rowSpan: 1,
		text: '',
		style,
		number: false
	});

	function dataRow(index: number, odd: boolean): RowModel {
		const row = items[index];
		const own = typeof rowStyle === 'function' ? rowStyle(row, index) : rowStyle;
		const cells = columns.map((column, c): CellModel => {
			let value = getters[c](row);
			let target: string | undefined;
			let shown: string;
			if (column.value && isLink(value)) {
				target = value.link;
				shown = value.text ?? target;
				value = shown;
			} else shown = format(value, column.format, row);
			if (column.href && value !== null && value !== undefined)
				target = column.href(value, row) ?? undefined;
			let style = (odd && zebra ? striped : plain)[c];
			const conditional = typeof column.style === 'function' ? column.style(value, row) : undefined;
			if (own || conditional)
				style = { ...(odd && zebra ? stripe : base), ...own, ...columnStyles[c], ...conditional };
			const cell: CellModel = {
				col: c,
				colSpan: 1,
				rowSpan: 1,
				text: shown,
				style,
				number: isNumeric(value),
				whole: isWhole(value) || (column.format !== undefined && isDay(value))
			};
			if (target) cell.link = linkOf(target);
			return cell;
		});
		return { section: 'body', cells };
	}

	/** The columns that a cell of more than one line covers, for each later line. */
	type Taken = Map<number, Set<number>>;

	function freeRow(
		given: readonly PdfCell[],
		section: RowModel['section'],
		style: PdfStyle,
		line: number,
		taken: Taken
	): RowModel {
		const cells: CellModel[] = [];
		const covered = taken.get(line);
		let col = 0;
		let next = 0;
		while (col < columns.length) {
			if (covered?.has(col)) {
				col++;
				continue;
			}
			const input = given[next++];
			const full =
				typeof input === 'object' && input !== null && 'value' in input ? input : undefined;
			let value = full ? full.value : (input as PdfValue);
			let target: string | undefined;
			if (isLink(value)) {
				target = value.link;
				value = value.text ?? target;
			}
			let colSpan = 1;
			while (colSpan < (full?.colSpan ?? 1) && col + colSpan < columns.length) colSpan++;
			const rowSpan = Math.max(1, Math.floor(full?.rowSpan ?? 1));
			for (let r = 1; r < rowSpan; r++) {
				let set = taken.get(line + r);
				if (!set) taken.set(line + r, (set = new Set()));
				for (let c = col; c < col + colSpan; c++) set.add(c);
			}
			const own: PdfStyle = full?.style ? { ...style, ...full.style } : style;
			cells.push({
				col,
				colSpan,
				rowSpan,
				text: format(value, full?.format, null),
				style: own,
				number: section !== 'head' && isNumeric(value),
				whole: isWhole(value),
				link: target ? linkOf(target) : undefined,
				header: section === 'head' ? 'Column' : undefined
			});
			col += colSpan;
		}
		if (given.slice(next).some((cell) => cell !== null && cell !== undefined))
			throw new Error('A line has more cells than the table has columns');
		return { section, cells };
	}

	const titles = (): RowModel => ({
		section: 'head',
		cells: columns.map((c, i) => ({
			col: i,
			colSpan: 1,
			rowSpan: 1,
			text: c.header ?? computed?.find((v) => v.id === c.field)?.header ?? c.field ?? '',
			style: {
				...headStyle,
				align: columnStyles[i]?.align ?? (numeric[i] ? 'right' : headStyle.align)
			},
			number: false,
			header: 'Column'
		}))
	});

	const labelOf = (group: number) => {
		const label = groups!.totalLabel;
		if (typeof label === 'function') return label(group < 0 ? null : group);
		return label ?? (group < 0 ? 'Total' : `Total ${groups!.label(group)}`);
	};

	function groupRow(group: number, depth: number, text = groups!.label(group)): RowModel {
		return {
			section: 'body',
			cells: [
				{
					...empty(0, groupStyle),
					colSpan: columns.length,
					text,
					header: 'Row',
					indent: depth * GROUP_INDENT
				}
			]
		};
	}

	function totalRow(group: number, depth: number): RowModel {
		const values = groups!.totals?.(group);
		const cells = columns.map((column, c): CellModel => {
			const key = column.field;
			let value = key !== undefined && values && Object.hasOwn(values, key) ? values[key] : null;
			let own = column.format;
			let style: PdfStyle = columnStyles[c]
				? { ...totalStyle, ...columnStyles[c], bold: totalStyle.bold }
				: totalStyle;
			if (
				typeof value === 'object' &&
				value !== null &&
				'value' in value &&
				Object.keys(value).every((k) => TOTAL_KEYS.has(k))
			) {
				const total = value as PdfTotal;
				value = total.value;
				own = total.format;
				if (total.style) style = { ...style, ...total.style };
			}
			const shown = isLink(value) ? (value.text ?? value.link) : format(value, own, null);
			return { ...empty(c, style), text: shown, number: isNumeric(value), whole: isWhole(value) };
		});
		// The label takes the first column and the columns after it that have no total.
		const label = labelOf(group);
		if (label && cells.length && !cells[0].text) {
			let span = 1;
			while (span < cells.length && !cells[span].text) span++;
			cells.splice(0, span, {
				...cells[0],
				colSpan: span,
				text: label,
				header: 'Row',
				indent: depth * GROUP_INDENT
			});
		}
		return { section: 'body', cells, rule: true };
	}

	// The lines of the table count from 1: the lines above the names, the names, the data and the bottom.
	const merged = mergeMap(merges, columns.length);
	function merge(row: RowModel, line: number, until: { line: number }): RowModel {
		const map = merged.get(line);
		if (map) {
			const cells: CellModel[] = [];
			for (const cell of row.cells) {
				const origin = map.get(cell.col);
				if (origin === null) continue;
				cells.push(origin ? { ...cell, ...origin } : cell);
			}
			row.cells = cells;
		}
		for (const cell of row.cells) until.line = Math.max(until.line, line + cell.rowSpan - 1);
		if (line < until.line) row.keep = true;
		return row;
	}

	const head: RowModel[] = [];
	{
		const taken: Taken = new Map();
		const until = { line: 0 };
		for (let i = 0; i < top.length; i++)
			head.push(merge(freeRow(top[i], 'head', headStyle, i + 1, taken), i + 1, until));
		if (header && columns.length) {
			// A cell of the lines above can cover the name of a column.
			const row = titles();
			const covered = taken.get(top.length + 1);
			if (covered) row.cells = row.cells.filter((cell) => !covered.has(cell.col));
			head.push(merge(row, top.length + 1, until));
		}
	}

	/**
	 * The lines of the groups. A heading goes on the page of its first line, and a line of totals on the
	 * page of the two lines before it.
	 */
	function* grouped(until: { line: number }): Iterable<RowModel> {
		const { list } = groups!;
		const { length, kind, depth } = list;
		// The lines of `bottom` are totals too.
		const totals = (i: number) => (i < length ? kind[i] === TOTAL_ENTRY : bottom.length > 0);
		/** A heading with lines below it. */
		const opens = (i: number) =>
			kind[i] === GROUP_ENTRY && i + 1 < length && depth[i + 1] > depth[i];
		/** A line that a total counts: a row, or the heading of a closed group. */
		const item = (i: number) => i < length && kind[i] !== TOTAL_ENTRY && !opens(i);
		const keeps = (i: number) => {
			if (opens(i) || totals(i + 1)) return true;
			// A total above its rows goes with the first of them.
			if (kind[i] === TOTAL_ENTRY) return i + 1 < length && depth[i + 1] >= depth[i];
			if (!item(i + 1)) return false;
			return totals(i + 2) || (i > 0 && kind[i - 1] === TOTAL_ENTRY && depth[i - 1] <= depth[i]);
		};
		/** The groups that hold a line of each depth. */
		const paths: number[][] = [[]];
		let data = 0;
		for (let i = 0; i < length; i++) {
			const context = paths[Math.min(depth[i], paths.length - 1)];
			let row: RowModel;
			if (kind[i] === GROUP_ENTRY) {
				data = 0;
				paths.length = context.length + 1;
				paths.push([...context, list.group[i]]);
				row = groupRow(list.group[i], depth[i]);
				row.heading = opens(i);
			} else if (kind[i] === TOTAL_ENTRY) row = totalRow(list.group[i], depth[i]);
			else row = dataRow(list.row[i], data++ % 2 === 1);
			row.context = context;
			row.keep = keeps(i);
			yield merge(row, head.length + i + 1, until);
		}
	}

	function* body(): Iterable<RowModel> {
		const until = { line: 0 };
		let line = head.length;
		if (groups) {
			yield* grouped(until);
			line += groups.list.length;
		} else
			for (let i = 0; i < n; i++) {
				const row = dataRow(at(i), i % 2 === 1);
				row.keep = bottom.length > 0 && i >= n - 2;
				yield merge(row, ++line, until);
			}
		const taken: Taken = new Map();
		for (let i = 0; i < bottom.length; i++) {
			const row = freeRow(bottom[i], 'foot', totalStyle, ++line, taken);
			row.rule = i === 0;
			row.keep = i < bottom.length - 1;
			yield merge(row, line, until);
		}
	}

	const continued = groups?.continued ?? true;
	const repeated =
		groups && continued !== false
			? (group: number, depth: number) =>
					groupRow(
						group,
						depth,
						continued === true ? `${groups.label(group)} (cont.)` : continued(group)
					)
			: undefined;

	function* sample(): Iterable<RowModel> {
		if (groups) {
			const { list } = groups;
			const step = Math.max(1, Math.floor(list.length / SAMPLE));
			for (let i = 0; i < list.length; i++) {
				if (list.kind[i] === TOTAL_ENTRY) {
					// The total of all rows is usually the widest one.
					if (i % step === 0 || list.group[i] < 0) yield totalRow(list.group[i], list.depth[i]);
				} else if (i % step === 0 && list.kind[i] !== GROUP_ENTRY)
					yield dataRow(list.row[i], false);
			}
		} else {
			const step = Math.max(1, Math.floor(n / SAMPLE));
			for (let i = 0; i < n; i += step) yield dataRow(at(i), false);
		}
		const taken: Taken = new Map();
		for (let i = 0; i < bottom.length; i++) yield freeRow(bottom[i], 'foot', totalStyle, i, taken);
	}

	return {
		title: options.title,
		columns: columns.map((c) => ({ width: c.width })),
		head,
		body,
		sample,
		continued: repeated,
		borders: options.borders ?? 'rows',
		borderColor: options.borderColor ?? '#D0D0D0',
		repeatColumns: options.repeatColumns ?? 1,
		pageBreak: options.pageBreak ?? true,
		stretch: options.stretch ?? true
	};
}

/** One table of a file, from rows and columns. */
export function pdfTable<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	options: PdfTableOptions<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>> & { computed?: C } = {}
): PdfTable {
	return {
		title: options.title,
		model: (locale) => buildTable(items, options as unknown as BuildOptions, locale)
	};
}

const NO_TABLES = 'A document needs one table or more';

function file(tables: readonly PdfTable[], options: PdfOptions) {
	if (!tables.length) throw new Error(NO_TABLES);
	const given = options.pageSize ?? 'a4';
	let [width, height] = typeof given === 'string' ? SIZES[given] : given;
	const { orientation } = options;
	if (orientation && (orientation === 'landscape') !== width > height)
		[width, height] = [height, width];
	// The largest page of the format is 14 400 points.
	if (!(width > 0 && height > 0 && width <= 14400 && height <= 14400))
		throw new Error('A page has a width and a height from 1 to 14400 points');
	const margin = options.margin ?? 36;
	const sides = typeof margin === 'number' ? undefined : margin;
	const all = typeof margin === 'number' ? margin : 36;
	const fontSize = options.fontSize ?? 9;
	if (!(fontSize > 0)) throw new Error('`fontSize` is a number above 0');
	const setup: Setup = {
		width,
		height,
		margin: {
			top: sides?.top ?? all,
			right: sides?.right ?? all,
			bottom: sides?.bottom ?? all,
			left: sides?.left ?? all
		},
		fontSize,
		header: options.header,
		footer: options.footer,
		info: {
			title: options.title ?? tables.find((t) => t.title !== undefined)?.title,
			author: options.author,
			subject: options.subject,
			keywords: options.keywords,
			creator: options.creator,
			created: options.created
		},
		language: options.language,
		tagged: options.tagged ?? true
	};
	let next = 1;
	const alloc = () => next++;
	const root = alloc();
	const info = alloc();
	const book = fontBook(options.font, options.fallbackFonts ?? [], options.onTextProblem);
	function* objects() {
		const models = tables.map((t) => t.model(options.locale ?? options.language));
		yield* layout(models, setup, book, alloc, { root, info });
	}
	return pdfParts(objects(), alloc, { compress: options.compress ?? true, root, info });
}

async function collect(parts: AsyncIterable<Uint8Array<ArrayBuffer>>) {
	const out: Uint8Array<ArrayBuffer>[] = [];
	for await (const part of parts) out.push(part);
	return out;
}

/** Writes a PDF file as bytes. It reads the rows one page at a time. */
export async function writePdf(
	tables: readonly PdfTable[],
	options: PdfOptions = {}
): Promise<Uint8Array<ArrayBuffer>> {
	const list = await collect(file(tables, options));
	const result = new Uint8Array(list.reduce((n, part) => n + part.length, 0));
	let at = 0;
	for (const part of list) {
		result.set(part, at);
		at += part.length;
	}
	return result;
}

/** The same file as a `Blob`, for a download. */
export async function pdfBlob(
	tables: readonly PdfTable[],
	options: PdfOptions = {}
): Promise<Blob> {
	return new Blob(await collect(file(tables, options)), { type: 'application/pdf' });
}

/** The same file as a stream. It makes each page when the reader asks for it. */
export function pdfStream(
	tables: readonly PdfTable[],
	options: PdfOptions = {}
): ReadableStream<Uint8Array<ArrayBuffer>> {
	const list = file(tables, options);
	return new ReadableStream<Uint8Array<ArrayBuffer>>({
		async pull(controller) {
			const { value, done } = await list.next();
			if (done) controller.close();
			else controller.enqueue(value);
		},
		async cancel() {
			await list.return(undefined);
		}
	});
}
