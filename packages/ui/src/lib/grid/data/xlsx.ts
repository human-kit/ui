import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import type { Field, FieldOf, Present, Scalar } from './types.js';
import { isoDay, scalarFields } from './values.js';
import { zip, zipParts, zipStream, type ZipEntry } from './zip.js';

export type CellStyle = {
	bold?: boolean;
	italic?: boolean;
	/** A color as `#RRGGBB`. */
	color?: string;
	fill?: string;
	align?: 'left' | 'center' | 'right';
	valign?: 'top' | 'center' | 'bottom';
	wrap?: boolean;
	/** Steps of space before the text, from the side where the cell starts. */
	indent?: number;
	/** The user can change this cell in a sheet with `protect`. */
	unlocked?: boolean;
};
export type NumberFormat =
	'integer' | 'decimal' | 'percent' | { currency: string; decimals?: number } | { code: string };
export type DateFormat = 'date' | 'datetime' | 'time' | { code: string };
type FormatFor<V> = [V] extends [number | bigint]
	? NumberFormat
	: [V] extends [Date | string]
		? DateFormat
		: never;

export type Formula = { formula: string; value?: string | number | boolean };
/** A link. Only `http`, `https`, `mailto` and `tel` become links, and each other one stays text. */
export type Link = { link: string; text?: string };
/**
 * A picture that sits on its cell: the bytes of a PNG, a JPEG or a GIF. The size is in px. Without it, the
 * picture has its own size, and 64 px of height at most. `text` is its alternative text.
 */
export type Picture = { image: Uint8Array; width?: number; height?: number; text?: string };
export type CellValue = Scalar | Formula | Link | Picture | null | undefined;
/** A cell of a row that is not a row of data. */
export type Cell =
	| CellValue
	| {
			value: CellValue;
			style?: CellStyle;
			format?: NumberFormat | DateFormat;
			/** A note that the spreadsheet shows on the cell. */
			note?: string;
	  };

/** How a sheet prints. */
export type XlsxPage = {
	size?: 'letter' | 'legal' | 'a3' | 'a4' | 'a5';
	orientation?: 'portrait' | 'landscape';
	/** All the columns go on the width of one page. */
	fitToWidth?: boolean;
	/** The lines between the cells print. */
	gridLines?: boolean;
	/** The table is in the middle of the width of the page. */
	center?: boolean;
	/** In inches. */
	margins?: Partial<Record<'left' | 'right' | 'top' | 'bottom' | 'header' | 'footer', number>>;
	/** The text of the top of each page. It accepts the codes of a spreadsheet, such as `&P`. */
	header?: string;
	footer?: string;
	/** The lines of the headers, and the lines before them, print on each page. */
	repeatHeaders?: boolean;
};
/**
 * Stops changes of the user, except in cells with the style `unlocked`. It prevents mistakes, and it is not
 * a security control: the data stays readable, and a program can remove the protection.
 */
export type XlsxProtection = boolean | { password?: string };

type Shared = { header?: string; width?: number; style?: CellStyle };
// The name is not `link`: a text has a method with that name, and the value of the function would lose its
// type.
type HrefOf<V, R> = (value: V, row: R) => string | null | undefined;
/** `V` has the computed fields, and `R` is the row. */
export type XlsxColumn<R, V = R> =
	| FieldOf<V, Scalar>
	| {
			[K in Field<V>]: [Present<V, K>] extends [Scalar]
				? Shared & {
						field: K;
						format?: FormatFor<Present<V, K>>;
						/** The link of the cell. See `Link` for the protocols. */
						href?: HrefOf<Present<V, K>, R>;
					}
				: never;
	  }[Field<V>]
	| (Shared & {
			field?: never;
			value: (row: R) => CellValue;
			format?: NumberFormat | DateFormat;
	  })
	| (Shared & {
			field?: never;
			/** `line` is the number of the line of the row in the sheet, from 1. */
			formula: (line: number, row: R) => string;
			format?: NumberFormat | DateFormat;
	  });

export type SheetOptions<R, V = R> = {
	name?: string;
	/** The default is each field that can go in a cell. */
	columns?: readonly XlsxColumn<R, V>[];
	/** `false` leaves out the line of headers. */
	header?: boolean;
	headerStyle?: CellStyle;
	/** Lines before the headers, for example a title. */
	top?: readonly (readonly Cell[])[];
	/** Lines after the data, for example totals with formulas. */
	bottom?: readonly (readonly Cell[])[];
	/**
	 * Lines that a function makes, one at a time, after the data and before `bottom`. Each cell can have its
	 * own style and format, and a large sheet does not hold all the cells in memory.
	 */
	lines?: { readonly length: number; line(index: number): readonly Cell[] };
	/** The number of lines and columns that stay in view. */
	freeze?: { rows?: number; columns?: number };
	/** The first column is on the right, for a language that is written from right to left. */
	rtl?: boolean;
	/** Filter buttons on the line of headers. */
	autoFilter?: boolean;
	/** Ranges of cells that become one, for example `A1:C1`. */
	merges?: readonly `${string}:${string}`[];
	/** The rows and their order. */
	indexes?: Uint32Array;
	/** `'utc'` writes the UTC date and time of each `Date`. The default is the local one. */
	timeZone?: 'local' | 'utc';
	page?: XlsxPage;
	protect?: XlsxProtection;
};

/** The parts that all sheets of a file share. */
export type Book = {
	style(style: CellStyle | undefined, format: string | undefined, link?: boolean): number;
	/** The number of a shared text, or -1 for a text that stays in its cell. */
	text(value: string): number;
};
export type Sheet = {
	chunks(book: Book): Iterable<string>;
	/** The links, which `chunks` fills. */
	links: string[];
	/** The range of the filter buttons. */
	filter?: string;
	/** The notes and the pictures, which `chunks` fills. */
	notes: { line: number; column: number; text: string }[];
	pictures: (Picture & { line: number; column: number; width: number; height: number })[];
	/** The last line that prints on each page. */
	repeat?: number;
};
export type XlsxSheet = { readonly name?: string; readonly build: () => Sheet };

const MAX_LINES = 1048576;
const MAX_COLUMNS = 16384;
const MAX_TEXT = 32767;
const MAX_LINKS = 65530;
// The shared texts stay in memory until the end. After these limits, each new text goes in its cell.
const MAX_SHARED = 65536;
const MAX_SHARED_LENGTH = 4000000;

/** Text for the content of XML. The format keeps some characters as `_xHHHH_`. */
function escapeText(value: string): string {
	// eslint-disable-next-line no-control-regex -- a fast test for the texts that need no change.
	if (!/[&<>"_\u0000-\u001f\ud800-\uffff]/.test(value)) return value;
	return (
		value
			.replace(/_(?=x[0-9A-Fa-f]{4}_)/g, '_x005F_')
			.replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '\ufffd')
			// eslint-disable-next-line no-control-regex -- XML cannot hold these characters.
			.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, (c) => {
				return `_x${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}_`;
			})
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
			.replace(/\r/g, '&#13;')
	);
}

/** A URL for an attribute. Spaces and control characters become `%XX`. */
function escapeUrl(url: string): string {
	return (
		url
			// eslint-disable-next-line no-control-regex -- a URL cannot hold these characters.
			.replace(/[\u0000-\u0020]/g, (c) => encodeURIComponent(c))
			.replace(/&/g, '&amp;')
			.replace(/</g, '&lt;')
			.replace(/>/g, '&gt;')
			.replace(/"/g, '&quot;')
	);
}

function columnName(index: number): string {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	return name;
}

const EPOCH = Date.UTC(1899, 11, 30);

/**
 * The number of a date in a spreadsheet: days from 1899-12-30. The format counts a 29 February 1900 that
 * did not exist, so each date before March 1900 is one less. `NaN` for a year before 1900.
 */
export function dateSerial(y: number, month: number, d: number, ms = 0): number {
	if (!(y >= 1900 && y <= 9999)) return NaN;
	let days = (Date.UTC(y, month - 1, d) - EPOCH) / 86400000;
	if (days < 61) days--;
	return days + ms / 86400000;
}

function serialOfDate(v: Date, utc: boolean): number {
	const time = utc
		? v.getTime()
		: Date.UTC(
				v.getFullYear(),
				v.getMonth(),
				v.getDate(),
				v.getHours(),
				v.getMinutes(),
				v.getSeconds(),
				v.getMilliseconds()
			);
	const at = new Date(time);
	const ms = ((time % 86400000) + 86400000) % 86400000;
	return dateSerial(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate(), ms);
}

/** The date and time as the text shows them. A time zone in the text does not move them. */
function serialOfText(v: string): number {
	const day = isoDay(v);
	if (day !== day) return NaN;
	const time = /^.{10}[T ](\d\d):(\d\d)(?::(\d\d(?:\.\d+)?))?/.exec(v);
	const ms = time
		? Number(time[1]) * 3600000 + Number(time[2]) * 60000 + Number(time[3] ?? 0) * 1000
		: 0;
	return dateSerial(Math.floor(day / 10000), Math.floor(day / 100) % 100, day % 100, ms);
}

function formatCode(format: NumberFormat | DateFormat | undefined): string | undefined {
	if (format === undefined) return undefined;
	if (format === 'integer') return '#,##0';
	if (format === 'decimal') return '#,##0.00';
	if (format === 'percent') return '0.00%';
	if (format === 'date') return 'yyyy-mm-dd';
	if (format === 'datetime') return 'yyyy-mm-dd hh:mm';
	if (format === 'time') return 'hh:mm:ss';
	if ('code' in format) return format.code;
	const decimals = format.decimals ?? 2;
	const digits = decimals > 0 ? `.${'0'.repeat(decimals)}` : '';
	return `"${format.currency.replaceAll('"', '')}" #,##0${digits}`;
}

const isDateCode = (code: string) => /[ymdhs]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''));

type Column = Shared & {
	field?: string;
	format?: NumberFormat | DateFormat;
	href?: (value: unknown, row: unknown) => string | null | undefined;
	value?: (row: unknown) => CellValue;
	formula?: (line: number, row: unknown) => string;
};

/** The reference and the style of a cell, as XML attributes. */
function at(
	book: Book,
	ref: string,
	style: CellStyle | undefined,
	format: string | undefined,
	link: string | undefined
): string {
	const s = book.style(style, format, link !== undefined);
	return s ? ` r="${ref}" s="${s}"` : ` r="${ref}"`;
}

/** One sheet of a file, from rows and columns. */
export function xlsxSheet<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	options: SheetOptions<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>> & { computed?: C } = {}
): XlsxSheet {
	return {
		name: options.name,
		build: () => buildSheet<R>(items, options as unknown as BuildOptions<R>)
	};
}

type BuildOptions<R> = Omit<SheetOptions<R>, 'columns'> & {
	columns?: readonly unknown[];
	computed?: Computed;
};

/** A cell with a text. */
function textCell(book: Book, attributes: string, value: string): string {
	const shared = book.text(value);
	return shared < 0
		? `<c${attributes} t="inlineStr"><is><t xml:space="preserve">${escapeText(value.slice(0, MAX_TEXT))}</t></is></c>`
		: `<c${attributes} t="s"><v>${shared}</v></c>`;
}

function buildSheet<R>(items: readonly R[], options: BuildOptions<R>): Sheet {
	const {
		header = true,
		headerStyle = { bold: true },
		top = [],
		bottom = [],
		lines: more,
		freeze,
		rtl,
		autoFilter,
		merges,
		indexes,
		timeZone,
		computed,
		page,
		protect
	} = options;
	const utc = timeZone === 'utc';
	const given = options.columns ?? [...scalarFields(items), ...(computed ?? []).map((c) => c.id)];
	const columns = (given as readonly (string | Column)[]).map((c) =>
		typeof c === 'string' ? ({ field: c } as Column) : c
	);
	/** The title of a column: its header, the header of its computed column, or its field. */
	const titleOf = (c: Column) =>
		c.header ?? computed?.find((v) => v.id === c.field)?.header ?? c.field ?? '';
	const getters = columns.map((c) =>
		c.field === undefined ? undefined : getter(c.field, computed)
	);
	const n = indexes ? indexes.length : items.length;
	const lines = top.length + (header ? 1 : 0) + n + (more?.length ?? 0) + bottom.length;
	let width = columns.length;
	for (const row of top) width = Math.max(width, row.length);
	for (const row of bottom) width = Math.max(width, row.length);
	if (lines > MAX_LINES || width > MAX_COLUMNS)
		throw new Error(`A sheet holds ${MAX_LINES} lines and ${MAX_COLUMNS} columns at most`);
	const letters = Array.from({ length: width }, (_, i) => columnName(i));
	const sheet: Sheet = { chunks, links: [], notes: [], pictures: [] };
	const links: string[] = [];
	const headerLine = top.length + 1;
	if (page?.repeatHeaders) sheet.repeat = top.length + (header ? 1 : 0) || undefined;
	/** The height in px that the pictures of the line in work need. */
	let tall = 0;
	if (autoFilter && header && columns.length)
		sheet.filter = `A${headerLine}:${letters[columns.length - 1]}${headerLine + n}`;

	function cell(
		book: Book,
		ref: string,
		value: CellValue,
		style: CellStyle | undefined,
		format: string | undefined
	): string {
		let link: string | undefined;
		if (typeof value === 'object' && value !== null && 'image' in value) {
			const size = sizeOf(value);
			if (size) {
				const [line, column] = [
					Number(/\d+$/.exec(ref)![0]),
					letters.indexOf(ref.match(/^[A-Z]+/)![0])
				];
				sheet.pictures.push({ ...value, ...size, line, column });
				tall = Math.max(tall, size.height);
				value = '';
			} else value = value.text ?? '';
		}
		if (typeof value === 'object' && value !== null && 'link' in value) {
			const target = value.link;
			value = value.text ?? target;
			if (
				/^(https?:|mailto:|tel:)/i.test(target) &&
				target.length < 2080 &&
				sheet.links.length < MAX_LINKS
			) {
				sheet.links.push(target);
				link = ref;
				links.push(ref);
			}
		}
		if (value === null || value === undefined || value === '')
			return style || format ? `<c${at(book, ref, style, format, link)}/>` : '';
		if (typeof value === 'string') {
			if (format && isDateCode(format)) {
				const serial = serialOfText(value);
				if (serial === serial)
					return `<c${at(book, ref, style, format, link)}><v>${serial}</v></c>`;
			}
			return textCell(book, at(book, ref, style, format, link), value);
		}
		if (typeof value === 'number')
			return Number.isFinite(value)
				? `<c${at(book, ref, style, format, link)}><v>${value}</v></c>`
				: '';
		if (typeof value === 'boolean')
			return `<c${at(book, ref, style, format, link)} t="b"><v>${value ? 1 : 0}</v></c>`;
		if (typeof value === 'bigint') {
			// A spreadsheet number holds 15 digits. A larger value stays exact as text.
			return value >= -999999999999999n && value <= 999999999999999n
				? `<c${at(book, ref, style, format, link)}><v>${value}</v></c>`
				: textCell(book, at(book, ref, style, format, link), String(value));
		}
		if (value instanceof Date) {
			const serial = serialOfDate(value, utc);
			if (serial !== serial) {
				return Number.isNaN(value.getTime())
					? ''
					: textCell(book, at(book, ref, style, format, link), value.toISOString());
			}
			return `<c${at(book, ref, style, format ?? (serial % 1 ? 'yyyy-mm-dd hh:mm' : 'yyyy-mm-dd'), link)}><v>${serial}</v></c>`;
		}
		const formula = escapeText((value as Formula).formula.replace(/^=/, ''));
		const cached = (value as Formula).value;
		if (cached === undefined)
			return `<c${at(book, ref, style, format, link)}><f>${formula}</f></c>`;
		if (typeof cached === 'string')
			return `<c${at(book, ref, style, format, link)} t="str"><f>${formula}</f><v>${escapeText(cached)}</v></c>`;
		if (typeof cached === 'boolean')
			return `<c${at(book, ref, style, format, link)} t="b"><f>${formula}</f><v>${cached ? 1 : 0}</v></c>`;
		return `<c${at(book, ref, style, format, link)}><f>${formula}</f><v>${cached}</v></c>`;
	}

	function* chunks(book: Book): Iterable<string> {
		// The build can run again for the same sheet.
		sheet.links.length = 0;
		links.length = 0;
		yield '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
		sheet.notes.length = 0;
		sheet.pictures.length = 0;
		if (page?.fitToWidth) yield '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
		yield `<dimension ref="A1:${letters[width - 1] ?? 'A'}${Math.max(lines, 1)}"/>`;
		const x = freeze?.columns ?? 0;
		const y = freeze?.rows ?? 0;
		yield `<sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ''}>`;
		if (x || y) {
			const pane = x && y ? 'bottomRight' : y ? 'bottomLeft' : 'topRight';
			yield `<pane${x ? ` xSplit="${x}"` : ''}${y ? ` ySplit="${y}"` : ''} topLeftCell="${columnName(x)}${y + 1}" activePane="${pane}" state="frozen"/>`;
		}
		yield '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>';
		if (columns.length) {
			yield '<cols>';
			for (let c = 0; c < columns.length; c++) {
				const column = columns[c];
				const title = titleOf(column);
				const size = column.width ?? Math.min(60, Math.max(12, title.length + 4));
				yield `<col min="${c + 1}" max="${c + 1}" width="${size}" customWidth="1"/>`;
			}
			yield '</cols>';
		}
		yield '<sheetData>';
		let line = 0;
		// A line with a picture is as high as the picture, in points.
		const lineXml = (cells: string): string => {
			const height = tall ? ` ht="${Math.max(15, (tall + 4) * 0.75)}" customHeight="1"` : '';
			tall = 0;
			return `<row r="${line}"${height}>${cells}</row>`;
		};
		const free = function (row: readonly Cell[]): string {
			line++;
			let out = '';
			for (let c = 0; c < row.length; c++) {
				const given = row[c];
				const full =
					typeof given === 'object' && given !== null && 'value' in given && !('formula' in given)
						? given
						: undefined;
				if (full?.note) sheet.notes.push({ line, column: c, text: full.note });
				out += cell(
					book,
					`${letters[c]}${line}`,
					full ? (full.value as CellValue) : (given as CellValue),
					full?.style,
					formatCode(full?.format)
				);
			}
			return lineXml(out);
		};
		for (const row of top) yield free(row);
		if (header) {
			line++;
			let out = '';
			for (let c = 0; c < columns.length; c++)
				out += cell(book, `${letters[c]}${line}`, titleOf(columns[c]), headerStyle, undefined);
			yield lineXml(out);
		}
		const codes = columns.map((c) => formatCode(c.format));
		for (let i = 0; i < n; i++) {
			const row = items[indexes ? indexes[i] : i];
			line++;
			let out = '';
			for (let c = 0; c < columns.length; c++) {
				const column = columns[c];
				let value: CellValue;
				if (column.formula) value = { formula: column.formula(line, row) };
				else if (column.value) value = column.value(row);
				else {
					value = getters[c]!(row) as CellValue;
					// Data with a wrong shape must not become a formula or a link.
					if (typeof value === 'object' && value !== null && !(value instanceof Date))
						value = JSON.stringify(value);
					if (column.href && value !== null && value !== undefined) {
						const target = column.href(value, row);
						if (target) value = { link: target, text: String(value) };
					}
				}
				out += cell(book, `${letters[c]}${line}`, value, column.style, codes[c]);
			}
			yield lineXml(out);
		}
		for (let i = 0; i < (more?.length ?? 0); i++) yield free(more!.line(i));
		for (const row of bottom) yield free(row);
		yield '</sheetData>';
		if (protect) {
			const password = typeof protect === 'object' ? protect.password : undefined;
			// The filter, the sort and the width of the columns stay free.
			yield `<sheetProtection${password ? ` password="${passwordHash(password)}"` : ''} sheet="1" objects="1" scenarios="1" formatColumns="0" autoFilter="0" sort="0"/>`;
		}
		if (sheet.filter) yield `<autoFilter ref="${sheet.filter}"/>`;
		if (merges?.length) {
			yield `<mergeCells count="${merges.length}">`;
			for (const range of merges) {
				if (!/^[A-Z]{1,3}\d+:[A-Z]{1,3}\d+$/.test(range))
					throw new Error(`Not a range of cells: ${range}`);
				yield `<mergeCell ref="${range}"/>`;
			}
			yield '</mergeCells>';
		}
		if (links.length) {
			yield '<hyperlinks>';
			for (let i = 0; i < links.length; i++)
				yield `<hyperlink ref="${links[i]}" r:id="rId${i + 1}"/>`;
			yield '</hyperlinks>';
		}
		if (page) yield pageXml(page);
		if (sheet.pictures.length) yield '<drawing r:id="rIdD"/>';
		if (sheet.notes.length) yield '<legacyDrawing r:id="rIdV"/>';
		yield '</worksheet>';
	}
	return sheet;
}

const PAPER = { letter: 1, legal: 5, a3: 8, a4: 9, a5: 11 } as const;

function pageXml(page: XlsxPage): string {
	const { size, orientation, fitToWidth, gridLines, center, header, footer } = page;
	const m = { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3 };
	Object.assign(m, page.margins);
	const print = `${center ? ' horizontalCentered="1"' : ''}${gridLines ? ' gridLines="1"' : ''}`;
	const setup = `${size ? ` paperSize="${PAPER[size]}"` : ''}${orientation ? ` orientation="${orientation}"` : ''}${fitToWidth ? ' fitToWidth="1" fitToHeight="0"' : ''}`;
	// A text without a side goes in the middle.
	const sided = (value: string) => escapeText(/^&[LCR]/.test(value) ? value : `&C${value}`);
	const text =
		(header ? `<oddHeader>${sided(header)}</oddHeader>` : '') +
		(footer ? `<oddFooter>${sided(footer)}</oddFooter>` : '');
	return (
		(print ? `<printOptions${print}/>` : '') +
		`<pageMargins left="${m.left}" right="${m.right}" top="${m.top}" bottom="${m.bottom}" header="${m.header}" footer="${m.footer}"/>` +
		(setup ? `<pageSetup${setup}/>` : '') +
		(text ? `<headerFooter>${text}</headerFooter>` : '')
	);
}

/** The short check of a password that the format of a sheet has. */
function passwordHash(password: string): string {
	let hash = 0;
	const turn = () => (hash = ((hash >> 14) & 1) | ((hash << 1) & 0x7fff));
	for (let i = password.length - 1; i >= 0; i--) {
		turn();
		hash ^= password.charCodeAt(i);
	}
	turn();
	return (hash ^ password.length ^ 0xce4b).toString(16).toUpperCase().padStart(4, '0');
}

type PictureKind = 'png' | 'jpeg' | 'gif';
function kindOf(b: Uint8Array): PictureKind | undefined {
	if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
	if (b[0] === 0xff && b[1] === 0xd8) return 'jpeg';
	if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
	return undefined;
}

/** The width and the height that the file of a picture declares. */
function pixels(b: Uint8Array, kind: PictureKind): [number, number] | undefined {
	const two = (i: number) => (b[i] << 8) | b[i + 1];
	if (kind === 'png') return [two(16) * 65536 + two(18), two(20) * 65536 + two(22)];
	if (kind === 'gif') return [b[6] | (b[7] << 8), b[8] | (b[9] << 8)];
	for (let i = 2; i + 9 < b.length; i += 2 + two(i + 2)) {
		const marker = b[i + 1];
		// A frame header: C0 to CF, without the tables C4, C8 and CC.
		if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc)
			return [two(i + 7), two(i + 5)];
	}
	return undefined;
}

/** The size of a picture in the sheet. `undefined` for bytes that are not a picture. */
function sizeOf({ image, width, height }: Picture): { width: number; height: number } | undefined {
	const kind = kindOf(image);
	const own = kind && pixels(image, kind);
	if (!own || !own[0] || !own[1]) return undefined;
	const [w, h] = own;
	if (width && height) return { width, height };
	const scale = width ? width / w : height ? height / h : Math.min(1, 64 / h);
	return { width: Math.round(w * scale), height: Math.round(h * scale) };
}

function argb(color: string): string {
	const hex = /^#?([0-9a-fA-F]{6})$/.exec(color)?.[1];
	if (!hex) throw new Error(`A color is #RRGGBB, not ${color}`);
	return `FF${hex.toUpperCase()}`;
}

/** The position of an item in a list without copies. */
function indexIn(list: Map<string, number>, item: string): number {
	let at = list.get(item);
	if (at === undefined) list.set(item, (at = list.size));
	return at;
}

function makeBook() {
	const strings = new Map<string, number>();
	let shared = 0;
	const fonts = new Map([['<font><sz val="11"/><name val="Calibri"/></font>', 0]]);
	const fills = new Map([
		['<fill><patternFill patternType="none"/></fill>', 0],
		['<fill><patternFill patternType="gray125"/></fill>', 1]
	]);
	const formats = new Map<string, number>();
	const plain = '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
	const styles = new Map([[plain, 0]]);
	// By the style object, and then by format and link: a text key for each cell is slow.
	const known = new Map<CellStyle | undefined, Map<string, number>>();
	const linked = new Map<CellStyle | undefined, Map<string, number>>();
	const book: Book = {
		text(value) {
			const text = value.length > MAX_TEXT ? value.slice(0, MAX_TEXT) : value;
			let found = strings.get(text);
			if (found !== undefined) return found;
			if (strings.size >= MAX_SHARED || shared + text.length > MAX_SHARED_LENGTH) return -1;
			shared += text.length;
			strings.set(text, (found = strings.size));
			return found;
		},
		style(style, format, link) {
			if (!style && !format && !link) return 0;
			const cache = link ? linked : known;
			let byFormat = cache.get(style);
			if (!byFormat) cache.set(style, (byFormat = new Map()));
			let found = byFormat.get(format ?? '');
			if (found !== undefined) return found;
			const s = style ?? {};
			const color = s.color ?? (link ? '#0563C1' : undefined);
			const font = indexIn(
				fonts,
				`<font>${s.bold ? '<b/>' : ''}${s.italic ? '<i/>' : ''}${link ? '<u/>' : ''}<sz val="11"/>${color ? `<color rgb="${argb(color)}"/>` : ''}<name val="Calibri"/></font>`
			);
			const fill = s.fill
				? indexIn(
						fills,
						`<fill><patternFill patternType="solid"><fgColor rgb="${argb(s.fill)}"/><bgColor indexed="64"/></patternFill></fill>`
					)
				: 0;
			const code = format ? 164 + indexIn(formats, format) : 0;
			// An indent needs a side, and a right side counts it from the right.
			const side = s.align ?? (s.indent ? 'left' : undefined);
			const align =
				(side || s.valign || s.wrap
					? `<alignment${side ? ` horizontal="${side}"` : ''}${s.indent ? ` indent="${s.indent}"` : ''}${s.valign ? ` vertical="${s.valign}"` : ''}${s.wrap ? ' wrapText="1"' : ''}/>`
					: '') + (s.unlocked ? '<protection locked="0"/>' : '');
			const attributes = `numFmtId="${code}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0"${code ? ' applyNumberFormat="1"' : ''}${font ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}`;
			found = indexIn(
				styles,
				align
					? `<xf ${attributes}${side || s.valign || s.wrap ? ' applyAlignment="1"' : ''}${s.unlocked ? ' applyProtection="1"' : ''}>${align}</xf>`
					: `<xf ${attributes}/>`
			);
			byFormat.set(format ?? '', found);
			return found;
		}
	};
	const list = (tag: string, items: Map<string, number>) =>
		`<${tag} count="${items.size}">${[...items.keys()].join('')}</${tag}>`;
	return {
		book,
		styles: () => {
			const numbers = [...formats]
				.map(([code, i]) => `<numFmt numFmtId="${164 + i}" formatCode="${escapeText(code)}"/>`)
				.join('');
			return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numbers ? `<numFmts count="${formats.size}">${numbers}</numFmts>` : ''}${list('fonts', fonts)}${list('fills', fills)}<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${list('cellXfs', styles)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
		},
		*strings(): Iterable<string> {
			yield `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" uniqueCount="${strings.size}">`;
			for (const value of strings.keys())
				yield `<si><t xml:space="preserve">${escapeText(value)}</t></si>`;
			yield '</sst>';
		}
	};
}

/** Names that a spreadsheet accepts: 31 characters at most, without `[]:*?/\`, and no two the same. */
function sheetNames(sheets: readonly XlsxSheet[]): string[] {
	const used = new Set<string>();
	return sheets.map((sheet, i) => {
		const clean = (sheet.name ?? '')
			// eslint-disable-next-line no-control-regex -- a name cannot hold these characters.
			.replace(/[[\]:*?/\\\u0000-\u001f]/g, ' ')
			.replace(/^'+|'+$/g, '')
			.trim();
		const base = clean.slice(0, 31) || `Sheet${i + 1}`;
		let name = base;
		for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base.slice(0, 27)} (${n})`;
		used.add(name.toLowerCase());
		return name;
	});
}

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const RELATIONS = `${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`;

type WriteOptions = { compress?: boolean };
const NO_SHEETS = 'A file needs one sheet or more';

/**
 * Writes an `.xlsx` file as bytes. `compress: false` gives a larger file in less time. It reads the rows
 * in parts, so the memory is the size of the file and not the size of its XML.
 */
export async function writeXlsx(
	sheets: readonly XlsxSheet[],
	{ compress = true }: WriteOptions = {}
): Promise<Uint8Array<ArrayBuffer>> {
	if (!sheets.length) throw new Error(NO_SHEETS);
	return zip(files(sheets), compress);
}

/** The same file as a `Blob`, for a download. */
export async function xlsxBlob(
	sheets: readonly XlsxSheet[],
	{ compress = true }: WriteOptions = {}
): Promise<Blob> {
	if (!sheets.length) throw new Error(NO_SHEETS);
	return new Blob(await zipParts(files(sheets), compress), { type: `${TYPE}.sheet` });
}

/** The same file as a stream. It makes each part when the reader asks for it. */
export function xlsxStream(
	sheets: readonly XlsxSheet[],
	{ compress = true }: WriteOptions = {}
): ReadableStream<Uint8Array<ArrayBuffer>> {
	if (!sheets.length) throw new Error(NO_SHEETS);
	return zipStream(files(sheets), compress);
}

/** The files of the package, in the order in which the writer makes them. */
function* files(sheets: readonly XlsxSheet[]): Iterable<ZipEntry> {
	const names = sheetNames(sheets);
	const parts = makeBook();
	const filters: string[] = [];
	/** The files of the pictures: the same bytes go in the package once. */
	const media = new Map<Uint8Array, { name: string; kind: PictureKind }>();
	const drawings: number[] = [];
	const comments: number[] = [];
	// Each block of 1024 ids of shapes belongs to one sheet of the file.
	let block = 1;
	for (let i = 0; i < sheets.length; i++) {
		const sheet = sheets[i].build();
		yield { name: `xl/worksheets/sheet${i + 1}.xml`, chunks: sheet.chunks(parts.book) };
		const relations = sheet.links.map(
			(target, k) =>
				`<Relationship Id="rId${k + 1}" Type="${REL}/hyperlink" Target="${escapeUrl(target)}" TargetMode="External"/>`
		);
		if (sheet.pictures.length) {
			drawings.push(i + 1);
			relations.push(
				`<Relationship Id="rIdD" Type="${REL}/drawing" Target="../drawings/drawing${i + 1}.xml"/>`
			);
			const used: string[] = [];
			const ids = new Map<Uint8Array, string>();
			let anchors = '';
			sheet.pictures.forEach((picture, k) => {
				let file = media.get(picture.image);
				if (!file) {
					const kind = kindOf(picture.image)!;
					media.set(picture.image, (file = { kind, name: `image${media.size + 1}.${kind}` }));
				}
				let id = ids.get(picture.image);
				if (!id) {
					ids.set(picture.image, (id = `rId${ids.size + 1}`));
					used.push(
						`<Relationship Id="${id}" Type="${REL}/image" Target="../media/${file.name}"/>`
					);
				}
				const [cx, cy] = [picture.width * 9525, picture.height * 9525];
				const alt = escapeText(picture.text ?? '').replace(/\n/g, ' ');
				anchors += `<xdr:oneCellAnchor><xdr:from><xdr:col>${picture.column}</xdr:col><xdr:colOff>19050</xdr:colOff><xdr:row>${picture.line - 1}</xdr:row><xdr:rowOff>19050</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${k + 1}" name="Picture ${k + 1}" descr="${alt}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
			});
			yield {
				name: `xl/drawings/drawing${i + 1}.xml`,
				chunks: [
					`${HEAD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}">${anchors}</xdr:wsDr>`
				]
			};
			yield {
				name: `xl/drawings/_rels/drawing${i + 1}.xml.rels`,
				chunks: [RELATIONS, ...used, '</Relationships>']
			};
		}
		if (sheet.notes.length) {
			comments.push(i + 1);
			const first = block;
			block += Math.ceil((sheet.notes.length + 1) / 1024);
			const blocks = Array.from({ length: block - first }, (_, k) => first + k).join(',');
			relations.push(
				`<Relationship Id="rIdC" Type="${REL}/comments" Target="../comments${i + 1}.xml"/>`,
				`<Relationship Id="rIdV" Type="${REL}/vmlDrawing" Target="../drawings/vmlDrawing${i + 1}.vml"/>`
			);
			yield {
				name: `xl/comments${i + 1}.xml`,
				chunks: [
					`${HEAD}<comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><authors><author/></authors><commentList>`,
					...sheet.notes.map(
						(note) =>
							`<comment ref="${columnName(note.column)}${note.line}" authorId="0"><text><t xml:space="preserve">${escapeText(note.text.slice(0, MAX_TEXT))}</t></text></comment>`
					),
					'</commentList></comments>'
				]
			};
			// The box of each note, which stays closed until the pointer is on the cell.
			yield {
				name: `xl/drawings/vmlDrawing${i + 1}.vml`,
				chunks: [
					`<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="${blocks}"/></o:shapelayout><v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>`,
					...sheet.notes.map(
						(note, k) =>
							`<v:shape id="_x0000_s${first * 1024 + 1 + k}" type="#_x0000_t202" style="position:absolute;width:180pt;height:60pt;z-index:${k + 1};visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto"><v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox/><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:AutoFill>False</x:AutoFill><x:Row>${note.line - 1}</x:Row><x:Column>${note.column}</x:Column></x:ClientData></v:shape>`
					),
					'</xml>'
				]
			};
		}
		if (relations.length)
			yield {
				name: `xl/worksheets/_rels/sheet${i + 1}.xml.rels`,
				chunks: [RELATIONS, ...relations, '</Relationships>']
			};
		if (sheet.repeat) {
			const name = escapeText(names[i].replaceAll("'", "''"));
			filters.push(
				`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${name}'!$1:$${sheet.repeat}</definedName>`
			);
		}
		if (sheet.filter) {
			const [from, to] = sheet.filter.split(':').map((ref) => ref.replace(/^([A-Z]+)/, '$$$1$$'));
			const name = escapeText(names[i].replaceAll("'", "''"));
			filters.push(
				`<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${name}'!${from}:${to}</definedName>`
			);
		}
	}
	for (const [bytes, file] of media) yield { name: `xl/media/${file.name}`, chunks: [bytes] };
	const extra = [
		...[...new Set([...media.values()].map((file) => file.kind))].map(
			(kind) => `<Default Extension="${kind}" ContentType="image/${kind}"/>`
		),
		comments.length
			? '<Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>'
			: '',
		...drawings.map(
			(n) =>
				`<Override PartName="/xl/drawings/drawing${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
		),
		...comments.map(
			(n) => `<Override PartName="/xl/comments${n}.xml" ContentType="${TYPE}.comments+xml"/>`
		)
	].join('');
	yield { name: 'xl/styles.xml', chunks: [parts.styles()] };
	yield { name: 'xl/sharedStrings.xml', chunks: parts.strings() };
	yield {
		name: 'xl/workbook.xml',
		chunks: [
			`${HEAD}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets>`,
			...names.map(
				(name, i) => `<sheet name="${escapeText(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
			),
			'</sheets>',
			filters.length ? `<definedNames>${filters.join('')}</definedNames>` : '',
			// The application calculates the formulas when it opens the file.
			'<calcPr fullCalcOnLoad="1"/></workbook>'
		]
	};
	const last = sheets.length;
	yield {
		name: 'xl/_rels/workbook.xml.rels',
		chunks: [
			RELATIONS,
			...names.map(
				(_, i) =>
					`<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
			),
			`<Relationship Id="rId${last + 1}" Type="${REL}/styles" Target="styles.xml"/>`,
			`<Relationship Id="rId${last + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/>`,
			'</Relationships>'
		]
	};
	yield {
		name: '_rels/.rels',
		chunks: [
			`${RELATIONS}<Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`
		]
	};
	yield {
		name: '[Content_Types].xml',
		chunks: [
			`${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="${TYPE}.sharedStrings+xml"/>`,
			...names.map(
				(_, i) =>
					`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${TYPE}.worksheet+xml"/>`
			),
			extra,
			'</Types>'
		]
	};
}
