/**
 * One export: it collects what the grid shows in a table, and then writes the file. The module of export
 * loads this file with the first export. It works in slices, so that the page stays free.
 */
import { mount, unmount } from 'svelte';
import type { ColumnDef, GridExpansionApi, GridOptions, PluginHost, Renderer } from '../core.js';
import { arrangementOf } from '../columns/arrange.js';
import { localeFormats } from '../data/edit.js';
import { isNumberText, neutralize, writer } from '../data/lines.js';
import type { Cell as SheetCell, CellStyle, CellValue, XlsxSheet } from '../data/xlsx.js';
import { isoDay } from '../data/values.js';
import type { Key } from '../source.js';
import {
	dateCode,
	numberCode,
	type DateParts,
	type DateSample,
	type NumberSample
} from './formats.js';
import type {
	CsvExportOptions,
	ExportCell,
	ExportFormat,
	ExportSheet,
	ExportStyle,
	PdfExportOptions,
	XlsxExportOptions,
	XlsxSheetExtras
} from './index.js';
import { en, es, type GridExportMessages } from './messages.js';
import ProgressPanel from './progress.svelte';
import { spansOf } from '../data/col-span.js';

/** What the module of notes and the one of calculated columns add to the grid for an export. */
type Extras = {
	notes?: { read?(row: Key, column: string): string | undefined };
	calculated?: {
		formula?(id: string, ref: (column: string) => string | undefined): string | undefined;
	};
	formulas?: { sheet: unknown };
};
type Options = CsvExportOptions<unknown> &
	XlsxExportOptions<unknown> &
	Omit<PdfExportOptions<unknown>, 'sheets'> & { messages?: Partial<GridExportMessages> };

type Settings = GridOptions<unknown> & {
	columns: ColumnDef<unknown>[];
	columnGroups?: unknown;
	headerGroups?: unknown;
	rowSpanning?: unknown;
	pagination?: unknown;
	pinnedTopRows?: readonly unknown[];
	pinnedBottomRows?: readonly unknown[];
	footer?: Record<string, unknown>[];
	isSection?: (row: unknown) => boolean;
	locale?: string;
};

/** What `serverRows` adds to a source. */
type Server = {
	fetchAll(options: {
		signal: AbortSignal;
		onProgress(loaded: number, total: number | undefined): void;
	}): Promise<unknown[]>;
	readonly selection: { mode: 'include' | 'exclude'; keys: readonly Key[] };
	keyOf(row: unknown): Key;
};

type Expansion = GridExpansionApi<unknown> & {
	entryAt?(position: number): [index: number, depth: number] | undefined;
};

type Column = {
	id: string;
	def: ColumnDef<unknown>;
	header: string;
	/** In px. */
	width: number;
};

type Kind = 'row' | 'group' | 'total' | 'pinned' | 'footer';
type Line = {
	kind: Kind;
	/** The depth in groups or in a tree. */
	depth: number;
	values: unknown[];
	texts: string[];
	row?: unknown;
	/** The item of the grid. A row of a server or a pinned row has none. */
	item?: number;
	styles?: (ExportStyle | undefined)[];
	notes?: (string | undefined)[];
	/** The columns whose value `cell()` changed. */
	changed?: boolean[];
};
type Head = { col: number; colSpan: number; rowSpan: number; text: string };
/** A line from 0, a column, and the number of lines and columns that one cell covers. */
type Merge = [line: number, col: number, rows: number, cols: number];

type Table = {
	name: string | undefined;
	title: string | undefined;
	raw: boolean;
	columns: Column[];
	head: Head[][];
	lines: Line[];
	merges: Merge[];
	/** The column of the tree or of the groups, or -1. */
	tree: number;
	/** The number of columns pinned at the start. */
	pinned: number;
	/** The options of a sheet of Excel. */
	extras: ExportSheet<unknown> & XlsxSheetExtras<unknown>;
};

/** The work of one export: the pauses, the signal and the progress. */
type Job = {
	signal: AbortSignal;
	/** A promise when it is time to let the page work, and then the job continues. */
	pause(): Promise<void> | undefined;
	progress(done: number): void;
};

const SLICE = 12;
/** The time before the panel of the progress shows. */
const PANEL = 500;

function jobOf(signal: AbortSignal, progress: (done: number) => void): Job {
	let last = performance.now();
	return {
		signal,
		progress,
		pause() {
			if (signal.aborted) return Promise.reject(signal.reason);
			if (performance.now() - last < SLICE) return undefined;
			// A message and not a timer: a timer waits longer each time, and much longer in a hidden tab.
			return new Promise<void>((resolve, reject) => {
				const channel = new MessageChannel();
				channel.port1.onmessage = () => {
					channel.port1.close();
					last = performance.now();
					if (signal.aborted) reject(signal.reason);
					else resolve();
				};
				channel.port2.postMessage(null);
			});
		}
	};
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isLink = (v: unknown): v is { link: string; text?: string } =>
	isObject(v) && typeof v.link === 'string';
const isPicture = (v: unknown): v is { image: Uint8Array; text?: string } =>
	isObject(v) && v.image instanceof Uint8Array;

/** The text of a value without a format, as the grid writes it. */
function plain(v: unknown, options: Settings): string {
	if (v === null || v === undefined) return '';
	if (v instanceof Date)
		return Number.isNaN(v.getTime()) ? '' : v.toLocaleDateString(options.locale);
	if (typeof v === 'boolean') return options.messages![v ? 'yes' : 'no'];
	if (Array.isArray(v)) return v.map((x) => plain(x, options)).join(', ');
	if (isObject(v)) return '';
	return String(v);
}

const own = (c: ColumnDef<unknown>) =>
	c.kind !== 'selection' && (!c.id.startsWith('hkg:') || c.id === 'hkg:group');

/** The columns of a table and their header rows. */
function columnsOf(
	host: PluginHost<unknown>,
	sheet: ExportSheet<unknown>,
	flat: boolean
): { columns: Column[]; pinned: number } {
	const options = host.options() as Settings;
	const laid = host.geometry.columns as readonly (ColumnDef<unknown> & { w: number })[];
	const given = options.columns as ColumnDef<unknown>[];
	const all = host.columns() as ColumnDef<unknown>[];
	const widthOf = (id: string) => laid.find((c) => c.id === id)?.w ?? 120;
	const find = (id: string) => all.find((c) => c.id === id) ?? given.find((c) => c.id === id);
	let list: ColumnDef<unknown>[];
	if (sheet.columns)
		list = sheet.columns.flatMap((id) => {
			const c = find(id);
			return c ? [c] : [];
		});
	else if (sheet.data === 'raw') list = given.filter(own).filter((c) => c.id !== 'hkg:group');
	else {
		list = laid.filter(own);
		// A table without groups has the columns of the groups in the place of the column of the groups.
		if (flat)
			list = list.flatMap((c) =>
				c.id !== 'hkg:group'
					? [c]
					: (options.groupBy ?? []).flatMap((id) => {
							if (list.some((x) => x.id === id)) return [];
							const column = given.find((x) => x.id === id);
							return column ? [column] : [];
						})
			);
	}
	const columns = list.map((def) => {
		const header = def.header ?? def.textValue ?? def.id;
		return {
			id: def.id,
			def,
			header: sheet.header?.({ id: def.id, header }) ?? header,
			width: widthOf(def.id)
		};
	});
	const sides = host.geometry.start;
	const pinned = new Set(laid.slice(0, sides).map((c) => c.id));
	let count = 0;
	while (count < columns.length && pinned.has(columns[count].id)) count++;
	return { columns, pinned: count };
}

/** The rows of titles above the lines: the groups of columns, and then the columns. */
function headOf(host: PluginHost<unknown>, columns: Column[], grouped: boolean): Head[][] {
	const options = host.options() as Settings;
	const arrangement = arrangementOf(host);
	const paths = columns.map((c) =>
		grouped && options.headerGroups ? arrangement.pathOf(c.id) : []
	);
	const depth = Math.max(0, ...paths.map((p) => p.length));
	const rows: Head[][] = [];
	for (let level = 0; level <= depth; level++) {
		const row: Head[] = [];
		for (let col = 0; col < columns.length; col++) {
			const path = paths[col];
			if (level < path.length) {
				let end = col + 1;
				const same = (k: number) =>
					paths[k].length > level && path.slice(0, level + 1).every((id, i) => paths[k][i] === id);
				while (end < columns.length && same(end)) end++;
				row.push({
					col,
					colSpan: end - col,
					rowSpan: 1,
					text: arrangement.titles.get(path[level]) ?? path[level]
				});
				col = end - 1;
			} else if (level === path.length)
				// The name of a column covers the rows down to the last one.
				row.push({ col, colSpan: 1, rowSpan: depth - level + 1, text: columns[col].header });
		}
		rows.push(row);
	}
	return rows;
}

/** Calls the hooks of the application for the cells of a line. */
function hooks(
	line: Line,
	columns: Column[],
	sheet: ExportSheet<unknown>,
	options: Settings,
	note?: (cell: ExportCell<unknown>) => string | null | undefined | void
) {
	const { cell, style } = sheet;
	if (!cell && !style && !note) return;
	for (let c = 0; c < columns.length; c++) {
		const info = () =>
			({
				id: columns[c].id,
				kind: line.kind,
				row: line.row,
				value: line.values[c],
				text: line.texts[c]
			}) as ExportCell<unknown>;
		if (cell) {
			const next = cell(info());
			if (next !== undefined) {
				const { format } = columns[c].def;
				const was = line.values[c];
				// A number in the place of a number, or a date in the place of a date, keeps the format.
				const same =
					line.row !== undefined &&
					!!format &&
					(typeof next === 'number'
						? typeof was === 'number'
						: next instanceof Date && was instanceof Date);
				line.values[c] = next;
				(line.changed ??= [])[c] = true;
				line.texts[c] = same
					? format!(next, line.row)
					: isLink(next)
						? (next.text ?? next.link)
						: isPicture(next)
							? (next.text ?? '')
							: isObject(next) && 'formula' in next
								? String((next as { value?: unknown }).value ?? '')
								: plain(next, options);
			}
		}
		if (style) {
			const next = style(info());
			if (next) (line.styles ??= new Array(columns.length))[c] = next;
		}
		if (note) {
			const next = note(info());
			if (next) (line.notes ??= new Array(columns.length))[c] = next;
		}
	}
}

/** The line of a row of data, from the row itself. */
function rowLine(row: unknown, columns: Column[], options: Settings, depth = 0): Line {
	const values = new Array<unknown>(columns.length);
	const texts = new Array<string>(columns.length);
	const record = row as Record<string, unknown>;
	for (let c = 0; c < columns.length; c++) {
		const def = columns[c].def;
		const value = def.accessor ? def.accessor(row) : record[def.accessorKey ?? def.id];
		values[c] = value;
		texts[c] = def.format ? def.format(value, row) : plain(value, options);
	}
	return { kind: 'row', depth, values, texts, row };
}

type ShownRead = (index: number, column: string) => { value: unknown; text: string } | undefined;

async function collect(
	host: PluginHost<unknown>,
	sheet: ExportSheet<unknown>,
	full: Uint32Array | null,
	job: Job,
	share: [from: number, to: number]
): Promise<Table> {
	const options = host.options() as Settings;
	const grid = host.grid;
	const source = host.source();
	const n = source.length;
	const data = options.data as unknown as Partial<Server>;
	const server = typeof data.fetchAll === 'function' ? (data as Server) : undefined;
	const raw = sheet.data === 'raw';
	const which = sheet.rows ?? 'all';
	const expansion = grid.expansion as Expansion | undefined;
	const grouped = !raw && which === 'all' && !server && !!expansion?.entryAt;
	const { columns, pinned } = columnsOf(host, sheet, !grouped);
	const lines: Line[] = [];
	let tree = grouped ? columns.findIndex((c) => c.id === 'hkg:group' || c.def.tree) : -1;
	if (grouped && tree < 0 && (options.tree || options.grouping || options.groupBy?.length))
		tree = 0;
	const step = (done: number) => job.progress(share[0] + (share[1] - share[0]) * done);
	// Values that show in relation to others, such as a part of a total: the file has what the grid shows.
	const relative = raw
		? undefined
		: (grid as { shownValues?: { read?: ShownRead } }).shownValues?.read;

	/** A line of the grid, from its index, while the items are the ones at the start. */
	const at = (index: number, depth = 0): Line => {
		if (host.source() !== source) return rowLine(source.row(index), columns, options, depth);
		const values = new Array<unknown>(columns.length);
		const texts = new Array<string>(columns.length);
		for (let c = 0; c < columns.length; c++) {
			const def = columns[c].def;
			values[c] = host.value(index, def);
			texts[c] = host.text(index, def);
			if (isObject(values[c]) && !def.format && !(values[c] instanceof Date))
				texts[c] = plain(values[c], options);
			const shown = relative?.(index, def.id);
			if (shown) [values[c], texts[c]] = [shown.value, shown.text];
		}
		return { kind: 'row', depth, values, texts, row: source.row(index), item: index };
	};
	const extras = sheet as Table['extras'];
	const read = (grid as unknown as Extras).notes?.read;
	const add = (line: Line) => {
		const { item } = line;
		hooks(
			line,
			columns,
			sheet,
			options,
			typeof extras.notes === 'function'
				? extras.notes
				: extras.notes && read && item !== undefined
					? (cell) => read(source.key(item), cell.id)
					: undefined
		);
		lines.push(line);
	};
	/** Runs `each` for each position of a list, with pauses. */
	async function each(length: number, run: (i: number) => void, from = 0, to = 1) {
		for (let i = 0; i < length; i++) {
			run(i);
			if ((i & 63) === 63) {
				const wait = job.pause();
				if (wait) {
					step(from + (to - from) * (i / length));
					await wait;
				}
			}
		}
	}
	const usable = (i: number) => {
		const row = source.row(i);
		return row !== undefined && !options.isSection?.(row);
	};
	/** The items in the order of the view, also the ones of other pages and of closed groups. */
	const ordered = (): number[] => {
		if (options.pagination && !expansion) {
			const length = full ? full.length : n;
			return Array.from({ length }, (_, p) => (full ? full[p] : p));
		}
		return grid.withAllRows(() => {
			const out: number[] = [];
			for (let p = 0; p < grid.count; p++) {
				const i = host.at(p);
				if (i < n) out.push(i);
			}
			return out;
		});
	};

	if (which === 'range') {
		const ranges = grid.ranges?.read(n) ?? [];
		const used = new Set(ranges.flatMap((r) => Object.keys(r.values)));
		const keep = columns.filter((c) => used.has(c.id));
		columns.splice(0, columns.length, ...keep);
		await each(ranges.length, (k) => {
			const i = grid.indexOfKey(ranges[k].key);
			if (i < 0) return;
			const line = at(i);
			// A cell outside of the ranges stays empty.
			for (let c = 0; c < columns.length; c++)
				if (!(columns[c].id in ranges[k].values)) {
					line.values[c] = undefined;
					line.texts[c] = '';
				}
			add(line);
		});
	} else if (server) {
		let rows = await server.fetchAll({
			signal: job.signal,
			onProgress: (loaded, total) => total && step(0.5 * Math.min(1, loaded / total))
		});
		if (which === 'selected') {
			const { mode, keys } = server.selection;
			const set = new Set(keys);
			rows = rows.filter((row) => set.has(server.keyOf(row)) === (mode === 'include'));
		}
		await each(rows.length, (i) => add(rowLine(rows[i], columns, options)), 0.5, 1);
	} else if (which === 'selected') {
		const list = ordered();
		const seen = new Set(list);
		// A selected row that a filter hides is still selected.
		for (let i = 0; i < n; i++) if (!seen.has(i)) list.push(i);
		await each(list.length, (k) => {
			const i = list[k];
			if (host.isSelected(i) && usable(i)) add(at(i));
		});
	} else if (raw) {
		await each(n, (i) => {
			if (usable(i)) add(rowLine(source.row(i), columns, options));
		});
	} else if (grouped) {
		const api = expansion!;
		let length = 0;
		while (api.entryAt!(length)) length++;
		const named = Math.max(tree, 0);
		await each(length, (p) => {
			const [i, depth] = api.entryAt!(p)!;
			if (i < n) {
				if (usable(i)) add(at(i, depth));
				return;
			}
			const entry = api.at(p);
			if (entry?.kind !== 'group' && entry?.kind !== 'total') return;
			const values = columns.map((c) => host.value(i, c.def));
			const texts = columns.map((c) => host.text(i, c.def));
			for (let c = 0; relative && c < columns.length; c++) {
				const shown = relative(i, columns[c].def.id);
				if (shown) [values[c], texts[c]] = [shown.value, shown.text];
			}
			if (entry.kind === 'group') {
				texts[named] =
					`${texts[named] || entry.group.label} (${entry.group.count.toLocaleString(options.locale)})`;
				values[named] = texts[named];
			}
			add({
				kind: entry.kind,
				depth: entry.group ? entry.group.level - 1 : 0,
				values,
				texts
			});
		});
		// A grand total that stays in view is not in the rows.
		if (options.pinGrandTotal && options.grandTotal && options.grandTotal !== 'none') {
			const values = columns.map((c) => (c.def.aggregate ? api.aggregate(null, c.id) : undefined));
			const texts = values.map((v, c) => {
				const { format } = columns[c].def;
				return v !== undefined && format && format.length < 2
					? format(v, undefined)
					: typeof v === 'number' && !Number.isInteger(v)
						? String(Number(v.toPrecision(12)))
						: plain(v, options);
			});
			texts[named] ||= api.messages.grandTotal;
			values[named] ??= texts[named];
			const line: Line = { kind: 'total', depth: 0, values, texts };
			if (options.grandTotal === 'top') lines.unshift(line);
			else add(line);
		}
	} else {
		const list = options.pagination
			? Array.from({ length: full ? full.length : n }, (_, p) => (full ? full[p] : p))
			: Array.from({ length: grid.count }, (_, p) => host.at(p));
		await each(list.length, (k) => {
			const i = list[k];
			if (i < n && usable(i)) add(at(i));
		});
	}

	const whole = !raw && which === 'all';
	if (whole) {
		const fixed = (rows: readonly unknown[] | undefined) =>
			(rows ?? []).map((row) => {
				const line: Line = { ...rowLine(row, columns, options), kind: 'pinned' };
				hooks(line, columns, sheet, options);
				return line;
			});
		lines.unshift(...fixed(options.pinnedTopRows));
		lines.push(...fixed(options.pinnedBottomRows));
		for (const record of options.footer ?? []) {
			const texts = columns.map((c) => footerText(host, record[c.id], c.def));
			add({ kind: 'footer', depth: 0, values: [...texts], texts });
		}
	}

	// A column of buttons or of other content has no value: it stays out.
	if (!sheet.columns && lines.length) {
		for (let c = columns.length - 1; c >= 0; c--) {
			const def = columns[c].def;
			if (def.accessor || def.format || def.accessorKey || def.id === 'hkg:group') continue;
			if (lines.some((l) => l.texts[c] || (l.values[c] !== undefined && l.values[c] !== '')))
				continue;
			columns.splice(c, 1);
			for (const line of lines) {
				line.values.splice(c, 1);
				line.texts.splice(c, 1);
				line.styles?.splice(c, 1);
			}
			if (c < tree) tree--;
		}
	}

	const head = headOf(host, columns, !raw);
	const merges: Merge[] = [];
	if (whole && options.rowSpanning) spans(lines, columns, merges);
	if (!raw) columnSpans(lines, columns, merges);
	// The name of a group covers the empty cells after it.
	if (grouped)
		for (let l = 0; l < lines.length; l++) {
			const line = lines[l];
			if (line.kind !== 'group' && line.kind !== 'total') continue;
			const named = Math.max(tree, 0);
			let end = named + 1;
			while (end < columns.length && !line.texts[end]) end++;
			if (end > named + 1 && line.texts[named]) merges.push([l, named, 1, end - named]);
		}
	return {
		name: sheet.name,
		title: sheet.title,
		raw,
		columns,
		head,
		lines,
		merges,
		tree,
		pinned,
		extras
	};
}

/** The cells with `colSpan`: the covered ones are empty, and a file with merged cells merges them. */
function columnSpans(lines: Line[], columns: Column[], merges: Merge[]) {
	if (!columns.some((c) => c.def.colSpan)) return;
	const defs = columns.map((c) => c.def);
	for (let l = 0; l < lines.length; l++) {
		const line = lines[l];
		if ((line.kind !== 'row' && line.kind !== 'pinned') || line.row === undefined) continue;
		const widths = spansOf(defs, line.row);
		for (let c = 0; c < columns.length; c++) {
			if (widths[c] > 1) merges.push([l, c, 1, widths[c]]);
			else if (!widths[c]) {
				line.values[c] = '';
				line.texts[c] = '';
			}
		}
	}
}

/** The cells of columns with `rowSpan` that cover the rows below them. */
function spans(lines: Line[], columns: Column[], merges: Merge[]) {
	for (let c = 0; c < columns.length; c++) {
		const rule = columns[c].def.rowSpan;
		if (!rule) continue;
		const joins = (a: Line, b: Line) => {
			if (a.kind !== 'row' || b.kind !== 'row') return false;
			if (typeof rule === 'function') return rule(b.row, a.row);
			const x = a.values[c],
				y = b.values[c];
			return x instanceof Date && y instanceof Date
				? x.getTime() === y.getTime()
				: x === y && x !== undefined;
		};
		let from = 0;
		for (let l = 1; l <= lines.length; l++) {
			if (l < lines.length && joins(lines[l - 1], lines[l])) continue;
			if (l - from > 1) merges.push([from, c, l - from, 1]);
			from = l;
		}
	}
}

/** The text of a cell of the footer. A snippet renders out of the page to give its text. */
function footerText(host: PluginHost<unknown>, cell: unknown, column: ColumnDef<unknown>): string {
	if (typeof cell === 'string') return cell;
	if (typeof cell !== 'function') return '';
	const element = host.root.ownerDocument.createElement('div');
	const made = (cell as Renderer<{ column: ColumnDef<unknown>; id: string }>)(element, {
		column,
		id: column.id
	});
	const text = element.textContent?.trim() ?? '';
	made.destroy?.();
	return text;
}

// ───── CSV ─────

/** A value of a table of raw data, as a text. */
function rawText(v: unknown): string {
	if (v === null || v === undefined) return '';
	if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString();
	if (isLink(v)) return v.link;
	return typeof v === 'object' ? JSON.stringify(v) : String(v);
}

/** A column whose texts can be dates: the date column of a filter or an editor, or one with a format. */
const holdsDates = ({ filter, edit, format }: ColumnDef<unknown>) =>
	!!format ||
	filter === 'date' ||
	(isObject(filter) && filter.type === 'date') ||
	(isObject(edit) && edit.type === 'date');

/** A date as text, without a time zone: `2024-03-09` or `2024-03-09T13:30:00`. */
const ISO_DATE = /^\d{4}-\d\d-\d\d(?:[T ]\d\d:\d\d(?::\d\d)?)?$/;

/**
 * The values of a CSV that another program reads: a number with the decimal mark of the locale and nothing
 * else, and a date as the short date of the locale or as ISO. `undefined` keeps the text of the grid.
 */
function plainValues(settings: Settings, iso: boolean) {
	const { locale } = settings;
	const decimal =
		new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ??
		'.';
	const short = new Intl.DateTimeFormat(locale, { calendar: 'gregory', numberingSystem: 'latn' });
	// Some locales write a short date that no program reads back. They get ISO.
	const probe = localeFormats(locale).date(short.format(new Date(2001, 10, 22)));
	const readable = probe?.join() === '2001,11,22';
	const two = (n: number) => String(n).padStart(2, '0');
	const date = ({ y, m, d, h, min, s }: DateParts, ms: number) => {
		const time = h || min || s || ms ? `${two(h)}:${two(min)}:${two(s)}` : '';
		if (iso || !readable || ms || y < 1000)
			return (
				`${String(y).padStart(4, '0')}-${two(m)}-${two(d)}` +
				(time && `T${time}${ms ? `.${String(ms).padStart(3, '0')}` : ''}`)
			);
		return short.format(new Date(y, m - 1, d, 12)) + (time && ` ${time}`);
	};
	return {
		decimal,
		text(value: unknown, column: ColumnDef<unknown>): string | undefined {
			// A choice of a list has its label, which the import reads too.
			if (isObject(column.edit) && column.edit.options) return undefined;
			if (typeof value === 'bigint') return String(value);
			if (typeof value === 'number') {
				if (!Number.isFinite(value)) return undefined;
				// Without the noise of binary fractions, such as 0.30000000000000004.
				const exact = Number.isInteger(value) ? value : Number(value.toPrecision(15));
				return String(exact).replace('.', decimal);
			}
			if (typeof value === 'boolean') return settings.messages![value ? 'yes' : 'no'];
			const parts =
				value instanceof Date || (typeof value === 'string' && ISO_DATE.test(value))
					? partsOf(value)
					: undefined;
			if (!parts || (typeof value === 'string' && !holdsDates(column))) return undefined;
			return date(parts, value instanceof Date ? value.getMilliseconds() : 0);
		}
	};
}

async function writeCsv(
	table: Table,
	options: Options,
	settings: Settings,
	job: Job
): Promise<Blob> {
	const shown = options.values === 'shown';
	const dates = options.dates ?? (table.raw ? 'iso' : 'locale');
	const plainText = plainValues(settings, dates === 'iso');
	const {
		separator = plainText.decimal === ',' ? ';' : ',',
		bom = true,
		escapeFormulas = true
	} = options;
	const special = new RegExp(`["\\r\\n${separator === '|' ? '\\|' : separator}]|^ | $`);
	const out = writer(separator, (cell) => special.test(cell));
	const safe = (text: string, number = isNumberText(text)) =>
		escapeFormulas ? neutralize(text, number) : text;
	const { columns, lines } = table;
	for (const row of table.head) {
		const cells = columns.map(() => '');
		for (const head of row) cells[head.col] = safe(head.text, false);
		out.push(cells);
	}
	const cells = new Array<string>(columns.length);
	for (let l = 0; l < lines.length; l++) {
		const { values, texts, depth, kind } = lines[l];
		for (let c = 0; c < columns.length; c++) {
			const v = values[c];
			const raw = table.raw && kind === 'row';
			// Raw data keeps `true` and `false`, and a date in ISO keeps its exact time, with the zone. A
			// number that the grid does not show stays out.
			const exact = raw && ((v instanceof Date && dates === 'iso') || typeof v === 'boolean');
			const value =
				shown || exact || !(raw || texts[c]) ? undefined : plainText.text(v, columns[c].def);
			let text = value ?? (raw ? rawText(v) : texts[c]);
			const number = typeof v === 'number' || typeof v === 'bigint';
			text = safe(text, number);
			// Spaces before a number would make it a text.
			cells[c] =
				c === table.tree && text && !(number && value !== undefined)
					? '  '.repeat(depth) + text
					: text;
		}
		out.push(cells);
		if ((l & 63) === 63) {
			const wait = job.pause();
			if (wait) {
				job.progress(0.7 + 0.3 * (l / lines.length));
				await wait;
			}
		}
	}
	const text = out.text('\r\n');
	return new Blob([bom ? '\ufeff' : '', text], { type: 'text/csv;charset=utf-8' });
}

// ───── Excel ─────

const columnName = (index: number): string => {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	return name;
};
const range = (line: number, col: number, rows: number, cols: number) =>
	`${columnName(col)}${line}:${columnName(col + cols - 1)}${line + rows - 1}` as const;

/** The date and time of a value of a column of dates, or `undefined`. */
function partsOf(v: unknown): DateParts | undefined {
	if (v instanceof Date)
		return Number.isNaN(v.getTime())
			? undefined
			: {
					y: v.getFullYear(),
					m: v.getMonth() + 1,
					d: v.getDate(),
					h: v.getHours(),
					min: v.getMinutes(),
					s: v.getSeconds()
				};
	if (typeof v !== 'string') return undefined;
	const found = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?/.exec(v);
	if (!found || Number.isNaN(isoDay(v))) return undefined;
	const [, y, m, d, h = 0, min = 0, s = 0] = found;
	return { y: +y, m: +m, d: +d, h: +h, min: +min, s: +s };
}

type SheetFormat = { code: string; date: boolean } | 'text' | undefined;

/** The format of each column of a sheet, from a sample of its values and texts. */
function formatsOf(table: Table, locale: string | undefined): SheetFormat[] {
	return table.columns.map((column, c): SheetFormat => {
		const numbers: NumberSample[] = [];
		const dates: DateSample[] = [];
		let times = false;
		let other = false;
		let seen = 0;
		for (const line of table.lines) {
			if (line.kind === 'footer') continue;
			const v = line.values[c];
			if (v === null || v === undefined || v === '' || !line.texts[c]) continue;
			if (line.kind === 'group' && c === table.tree) continue;
			const parts = partsOf(v);
			if (typeof v === 'number') {
				if (Number.isFinite(v)) numbers.push({ value: v, text: line.texts[c] });
			} else if (parts) {
				dates.push({ parts, text: line.texts[c] });
				times ||= !!(parts.h || parts.min || parts.s);
			} else other = true;
			// Thirty lines tell the format.
			if (++seen >= 30) break;
		}
		if (dates.length && !other && !numbers.length) {
			const filter = column.def.filter;
			const declared =
				!!column.def.format ||
				filter === 'date' ||
				(isObject(filter) && filter.type === 'date') ||
				table.lines.some((l) => l.values[c] instanceof Date);
			// A text that looks like a date stays a text, unless the column is one of dates.
			if (!declared) return undefined;
			const code = table.raw ? null : dateCode(dates, locale);
			return { code: code ?? (times ? 'yyyy-mm-dd hh:mm' : 'yyyy-mm-dd'), date: true };
		}
		if (numbers.length && !table.raw && column.def.format) {
			const code = numberCode(numbers);
			return code ? { code, date: false } : 'text';
		}
		return undefined;
	});
}

function sheetOf(
	host: PluginHost<unknown>,
	table: Table,
	name: string | undefined,
	Xlsx: typeof import('../data/xlsx.js'),
	seen: (line: number) => void
): XlsxSheet {
	const options = host.options() as Settings;
	const { columns, lines, head, tree } = table;
	const formats = formatsOf(table, options.locale);
	// One object for each style: the writer knows a style by its object.
	const styles = new Map<string, CellStyle>();
	const style = (next: CellStyle): CellStyle => {
		const key = `${next.bold}${next.italic}${next.color}${next.fill}${next.align}${next.indent}${next.valign}`;
		let found = styles.get(key);
		if (!found) styles.set(key, (found = next));
		return found;
	};
	const header: CellStyle = { bold: true, fill: '#F2F2F2', valign: 'center' };
	const top: SheetCell[][] = [];
	if (table.title) top.push([{ value: table.title, style: { bold: true } }]);
	const before = top.length;
	const merges: `${string}:${string}`[] = [];
	if (before && columns.length > 1) merges.push(range(1, 0, 1, columns.length));
	head.forEach((row, r) => {
		const cells: SheetCell[] = columns.map((column) => ({
			value: '',
			style: style({ ...header, align: column.def.align })
		}));
		for (const cell of row) {
			cells[cell.col] = {
				value: cell.text,
				style: style({
					...header,
					align: cell.colSpan > 1 ? 'center' : columns[cell.col].def.align
				})
			};
			if (cell.colSpan > 1 || cell.rowSpan > 1)
				merges.push(range(before + r + 1, cell.col, cell.rowSpan, cell.colSpan));
		}
		top.push(cells);
	});
	const start = top.length;
	/** The cells that a cell of more than one line or column covers. */
	const covered = new Map<number, Set<number>>();
	for (const [line, col, rows, cols] of table.merges) {
		merges.push(range(start + line + 1, col, rows, cols));
		for (let l = line; l < line + rows; l++)
			for (let c = col; c < col + cols; c++) {
				if (l === line && c === col) continue;
				let set = covered.get(l);
				if (!set) covered.set(l, (set = new Set()));
				set.add(c);
			}
	}
	const spanned = new Set(table.merges.filter((m) => m[2] > 1).map((m) => `${m[0]} ${m[1]}`));
	const { formulas, page, protect, notes } = table.extras;
	const formulaOf = formulas ? formulasOf(host, table, start) : undefined;
	const free = new Set(typeof protect === 'object' ? protect.editable : []);
	const line = (l: number): SheetCell[] => {
		seen(l);
		const { kind, values, texts, depth, styles: given } = lines[l];
		const skip = covered.get(l);
		return columns.map((column, c): SheetCell => {
			if (skip?.has(c)) return '';
			const format = formats[c];
			const v = values[c];
			let value: CellValue;
			let code: string | undefined;
			const formula =
				formulaOf && kind === 'row' && !lines[l].changed?.[c] ? formulaOf(l, c) : undefined;
			if (formula !== undefined) {
				value = formula;
				if (format !== 'text' && format?.code) code = format.code;
			} else if (isLink(v) || isPicture(v) || (isObject(v) && 'formula' in v))
				value = v as unknown as CellValue;
			else if (format === 'text') value = texts[c];
			else if (format?.date && partsOf(v)) {
				value = v as string | Date;
				code = format.code;
			} else if (typeof v === 'number' || typeof v === 'bigint') {
				// A number that the grid does not show, such as one that a function hides.
				value = texts[c] ? v : '';
				if (format && !format.date) code = format.code;
			} else if (table.raw)
				value = v instanceof Date || typeof v !== 'object' ? (v as CellValue) : rawText(v);
			else value = texts[c];
			const bold = kind !== 'row' || undefined;
			const fill = kind === 'group' ? '#F7F7F7' : undefined;
			// The name of a group or of the totals starts its line, also below a column of numbers.
			const label = (kind === 'group' || kind === 'total') && c === Math.max(tree, 0);
			const align = label ? undefined : column.def.align;
			const indent = c === tree && depth ? depth : undefined;
			const valign = spanned.has(`${l} ${c}`) ? ('top' as const) : undefined;
			const next = given?.[c];
			const unlocked = (kind === 'row' && free.has(column.id)) || undefined;
			const full =
				bold || align || indent || valign || unlocked || next
					? style({ bold, fill, align, indent, valign, unlocked, ...next })
					: undefined;
			const note = notes ? lines[l].notes?.[c] : undefined;
			return full || code || note
				? { value, style: full, format: code === undefined ? undefined : { code }, note }
				: value;
		});
	};
	return Xlsx.xlsxSheet([], {
		name,
		header: false,
		columns: columns.map((column) => ({
			header: column.header,
			value: () => null,
			width: Math.min(100, Math.max(6, Math.round((column.width - 5) / 6.5)))
		})),
		top,
		lines: { length: lines.length, line },
		merges,
		freeze: { rows: start, columns: table.pinned },
		rtl: host.geometry.rtl,
		page,
		protect
	});
}

/** The formula that a cell of a line keeps in the file, from the formulas and the calculated columns. */
function formulasOf(
	host: PluginHost<unknown>,
	table: Table,
	/** The number of lines of the sheet before the lines of the table. */
	start: number
): (line: number, column: number) => CellValue {
	const { columns, lines } = table;
	const grid = host.grid as unknown as Extras;
	type Sheet = {
		xlsxColumns(
			fields: string[],
			options: { indexes: Uint32Array; headerLines: number; lenient: boolean }
		): { value(row: unknown): CellValue }[];
	};
	const typed = grid.formulas?.sheet as Sheet | undefined;
	// The formulas of cells, by the field of each column.
	const cells = typed?.xlsxColumns(
		columns.map((c) => c.def.accessorKey ?? c.id),
		{
			indexes: Uint32Array.from(lines, (line) => line.item ?? 0xffffffff),
			headerLines: start,
			lenient: true
		}
	);
	const letters = new Map(columns.map((c, i) => [c.id, columnName(i)]));
	return (l, c) => {
		const { row, item, values } = lines[l];
		if (row === undefined) return undefined;
		const own = item === undefined ? undefined : cells?.[c].value(row);
		if (isObject(own) && 'formula' in own) return own as unknown as CellValue;
		const formula = grid.calculated?.formula?.(columns[c].id, (name) => {
			const letter = letters.get(name);
			return letter === undefined ? undefined : `${letter}${start + l + 1}`;
		});
		if (formula === undefined) return undefined;
		const value = values[c];
		return typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean'
			? { formula, value }
			: { formula };
	};
}

/** Reads a stream of parts to its end, with pauses. */
async function drain(stream: ReadableStream<Uint8Array<ArrayBuffer>>, job: Job, type: string) {
	const reader = stream.getReader();
	const parts: Uint8Array<ArrayBuffer>[] = [];
	try {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) return new Blob(parts, { type });
			parts.push(value);
			const wait = job.pause();
			if (wait) await wait;
		}
	} finally {
		if (job.signal.aborted) reader.cancel().catch(() => {});
	}
}

// ───── PDF ─────

/** The most lines of one merged cell. */
const SPAN = 25;

async function writePdf(
	host: PluginHost<unknown>,
	tables: Table[],
	options: Options,
	job: Job
): Promise<Blob> {
	const Pdf = await import('../data/pdf.js');
	const settings = host.options() as Settings;
	let widest = 0;
	const total = tables.reduce((sum, t) => sum + t.lines.length, 0) || 1;
	let before = 0;
	const list = tables.map((table) => {
		const { columns, lines, head, tree } = table;
		const points = columns.map((c) => c.width * 0.75);
		const sum = points.reduce((a, b) => a + b, 0);
		widest = Math.max(widest, sum);
		const offset = before;
		before += lines.length;
		let last = -1;
		// A cell of many lines stays on one page, so a long one becomes several, each with its value.
		const merges = table.merges.flatMap(([line, col, rows, cols]) =>
			Array.from({ length: Math.ceil(rows / SPAN) }, (_, k) =>
				range(head.length + line + k * SPAN + 1, col, Math.min(SPAN, rows - k * SPAN), cols)
			).filter((_, k) => cols > 1 || rows - k * SPAN > 1)
		);
		return {
			table,
			points,
			sum,
			make: (scale: number) =>
				Pdf.pdfTable(
					Array.from({ length: lines.length }, (_, i) => i),
					{
						title: table.title ?? (tables.length > 1 ? table.name : undefined),
						header: false,
						top: head.map((row) =>
							row.map((cell) => ({
								value: cell.text,
								colSpan: cell.colSpan,
								rowSpan: cell.rowSpan,
								style: {
									align:
										cell.colSpan > 1 ? ('center' as const) : (columns[cell.col].def.align ?? 'left')
								}
							}))
						),
						merges,
						columns: columns.map((column, c) => ({
							header: column.header,
							width: scale ? points[c] * scale : undefined,
							value: (k: number) => {
								if (k > last) {
									last = k;
									job.progress(0.6 + 0.4 * ((offset + k) / total));
								}
								const { values, texts } = lines[k];
								const v = values[c];
								// A number or a date stays on one line.
								return (typeof v === 'number' && Number.isFinite(v)) || v instanceof Date
									? v
									: isLink(v)
										? { link: v.link, text: texts[c] }
										: texts[c];
							},
							format: (_: unknown, k: number) => {
								const text = lines[k].texts[c];
								return c === tree && text
									? '\u00a0\u00a0\u00a0'.repeat(lines[k].depth) + text
									: text;
							},
							style: (_: unknown, k: number) => ({
								align:
									(lines[k].kind === 'group' || lines[k].kind === 'total') &&
									c === Math.max(tree, 0)
										? 'left'
										: (column.def.align ?? 'left'),
								...(lines[k].kind !== 'row' && { bold: true }),
								...(lines[k].kind === 'group' && { fill: '#F7F7F7' }),
								...lines[k].styles?.[c]
							})
						}))
					} as never
				)
		};
	});
	const landscape = options.orientation
		? options.orientation === 'landscape'
		: widest > 523 && !options.pageSize;
	let warned = false;
	const stream = Pdf.pdfStream(
		list.map((t) => {
			const room = landscape ? 769 : 523;
			// Columns that are a little too wide become narrower. Much wider ones go on more pages.
			const scale = t.sum <= room ? 1 : room / t.sum >= 0.6 ? room / t.sum : 1;
			return t.make(scale);
		}),
		{
			pageSize: options.pageSize,
			orientation: landscape ? 'landscape' : 'portrait',
			// `false` leaves out the structure for screen readers, which makes a smaller file.
			tagged: options.tagged,
			title: options.title ?? host.root.getAttribute('aria-label') ?? undefined,
			language: settings.locale,
			created: new Date(),
			font: options.font,
			fallbackFonts: options.fallbackFonts,
			footer: { center: ({ page, pages }) => `${page} / ${pages}` },
			onTextProblem: () => {
				if (warned) return;
				warned = true;
				console.warn(
					'[Grid]: The PDF has characters that its font cannot show. Pass "font" or "fallbackFonts".'
				);
			}
		}
	);
	return drain(stream, job, 'application/pdf');
}

// ───── the export ─────

function fileName(wanted: string | undefined, extension: string): string {
	const base =
		(wanted ?? '')
			// eslint-disable-next-line no-control-regex -- a name of a file cannot hold these characters.
			.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
			.replace(/^[.\s]+|[.\s]+$/g, '')
			.slice(0, 120) || 'export';
	return base.toLowerCase().endsWith(`.${extension}`) ? base : `${base}.${extension}`;
}

/** A panel with the progress and a button to cancel, at the lower end of the grid. */
function panel(
	host: PluginHost<unknown>,
	label: string,
	cancel: string,
	oncancel: () => void
): { set(done: number): void; destroy(): void } {
	const root = host.root,
		doc = root.ownerDocument;
	const box = doc.createElement('div');
	box.setAttribute('data-grid-export', '');
	box.popover = 'manual';
	box.style.cssText =
		'position:fixed;inset:auto;margin:0;padding:0;border:0;background:none;overflow:visible';
	const place = () => {
		const rect = root.getBoundingClientRect(),
			view = doc.defaultView!;
		box.style.bottom = `${Math.max(8, view.innerHeight - rect.bottom + 12)}px`;
		const side = host.geometry.rtl ? rect.left : view.innerWidth - rect.right;
		box.style[host.geometry.rtl ? 'left' : 'right'] = `${Math.max(8, side + 12)}px`;
	};
	box.dir = host.geometry.rtl ? 'rtl' : 'ltr';
	place();
	(root.parentElement ?? doc.body).append(box);
	const view = mount(ProgressPanel, {
		target: box,
		props: { label, cancel, oncancel, locale: (host.options() as Settings).locale },
		context: host.options().context
	});
	box.showPopover?.();
	return {
		set: (done) => view.set(done),
		destroy() {
			void unmount(view);
			box.remove();
		}
	};
}

export async function runExport(
	host: PluginHost<unknown>,
	format: ExportFormat,
	options: Options,
	signal: AbortSignal,
	{ full, cancel }: { full: Uint32Array | null; cancel(): void }
): Promise<Blob | null> {
	const settings = host.options() as Settings;
	const words: GridExportMessages = {
		...(settings.locale?.toLowerCase().startsWith('es') ? es : en),
		...options.messages
	};
	const name = { csv: 'CSV', xlsx: 'Excel', pdf: 'PDF' }[format];
	let done = 0;
	let shown: ReturnType<typeof panel> | undefined;
	const job = jobOf(signal, (next) => {
		done = Math.max(done, Math.min(1, next));
		shown?.set(done);
		options.onProgress?.(done);
	});
	const timer =
		options.progress === false
			? undefined
			: setTimeout(() => {
					shown = panel(host, words.exporting(name), words.cancel, cancel);
					shown.set(done);
				}, PANEL);
	try {
		const label = host.root.getAttribute('aria-label') ?? undefined;
		const specs = (format === 'csv' ? undefined : options.sheets) ?? [{}];
		const tables: (Table | XlsxSheet)[] = [];
		for (let k = 0; k < specs.length; k++) {
			const spec = specs[k];
			if ('build' in spec) tables.push(spec);
			else
				tables.push(
					await collect(host, { ...(options as ExportSheet<unknown>), ...spec }, full, job, [
						(0.6 * k) / specs.length,
						(0.6 * (k + 1)) / specs.length
					])
				);
		}
		let blob: Blob;
		if (format === 'csv') blob = await writeCsv(tables[0] as Table, options, settings, job);
		else if (format === 'pdf') blob = await writePdf(host, tables as Table[], options, job);
		else {
			const Xlsx = await import('../data/xlsx.js');
			const total = tables.reduce((sum, t) => sum + ('build' in t ? 0 : t.lines.length), 0) || 1;
			let before = 0;
			const sheets = tables.map((table) => {
				if ('build' in table) return table;
				const offset = before;
				before += table.lines.length;
				return sheetOf(
					host,
					table,
					table.name ?? (specs.length > 1 ? undefined : label),
					Xlsx,
					(l) => (l & 255) === 0 && job.progress(0.6 + 0.4 * ((offset + l) / total))
				);
			});
			blob = await drain(
				Xlsx.xlsxStream(sheets),
				job,
				'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
			);
		}
		if (signal.aborted) throw signal.reason;
		job.progress(1);
		if (options.download !== false) {
			const doc = host.root.ownerDocument;
			const url = URL.createObjectURL(blob);
			const link = doc.createElement('a');
			link.href = url;
			link.download = fileName(options.fileName ?? label, format);
			link.click();
			setTimeout(() => URL.revokeObjectURL(url), 30_000);
		}
		if (shown) host.say(words.done);
		return blob;
	} catch (error) {
		if (signal.aborted) {
			host.say(words.canceled);
			return null;
		}
		host.say(words.failed);
		throw error;
	} finally {
		clearTimeout(timer);
		shown?.destroy();
	}
}
