import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import type { Field, FieldOf, Present, Scalar } from './types.js';
import { isNumberText, neutralize, tsvWriter, writer } from './lines.js';
import { scalarFields } from './values.js';

/**
 * A column of an export. A field name, a field with a header or a format, or a value that a function
 * makes. A field of objects needs `format`. `V` has the computed fields, and `R` is the row.
 */
export type ExportColumn<R, V = R> =
	| FieldOf<V, Scalar>
	| {
			[K in Field<V>]: [Present<V, K>] extends [Scalar]
				? { field: K; header?: string; format?: (value: Present<V, K>, row: R) => string }
				: { field: K; header?: string; format: (value: Present<V, K>, row: R) => string };
	  }[Field<V>]
	| { field?: never; header: string; value: (row: R) => Scalar | null | undefined };

export type TextOptions<R, V = R> = {
	/** The default is each field that has a value that can show as text. */
	columns?: readonly ExportColumn<R, V>[];
	/** `false` leaves out the line of headers. */
	header?: boolean;
	/** The rows and their order. */
	indexes?: Uint32Array;
};
export type CsvOptions<R, V = R> = TextOptions<R, V> & {
	separator?: ',' | ';' | '\t' | '|';
	lineBreak?: '\r\n' | '\n';
	/** A mark at the start that tells a spreadsheet that the file is UTF-8. */
	bom?: boolean;
	/**
	 * A text that starts with `=`, `+`, `-`, `@`, a tab or a carriage return gets a `'` before it, so that a
	 * spreadsheet does not run it as a formula. The default is `true`.
	 */
	escapeFormulas?: boolean;
};

/** For the clipboard, the default of `escapeFormulas` is `false`. See `serializeTsv`. */
export type TsvOptions<R, V = R> = TextOptions<R, V> & { escapeFormulas?: boolean };

/** The rows of `parseDelimited`, one by one. */
export function* delimitedRows(text: string, separator: string): Generator<string[], void> {
	const n = text.length;
	const sep = separator.charCodeAt(0);
	const ends = (i: number) => {
		const c = text.charCodeAt(i);
		return i >= n || c === sep || c === 10 || c === 13;
	};
	let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
	let row: string[] = [];
	while (i < n || row.length) {
		let cell: string | undefined;
		if (text.charCodeAt(i) === 34) {
			let from = i + 1;
			let out = '';
			for (;;) {
				const quote = text.indexOf('"', from);
				if (quote < 0) break;
				if (text.charCodeAt(quote + 1) === 34) {
					out += text.slice(from, quote + 1);
					from = quote + 2;
					continue;
				}
				// A quote in the middle of the cell shows that the quotes are part of the text.
				if (ends(quote + 1)) {
					cell = out + text.slice(from, quote);
					i = quote + 1;
				}
				break;
			}
		}
		if (cell === undefined) {
			const start = i;
			while (!ends(i)) i++;
			cell = text.slice(start, i);
		}
		row.push(cell);
		if (i < n && text.charCodeAt(i) === sep) {
			i++;
			// A separator at the end of the text has an empty cell after it.
			continue;
		}
		if (text.charCodeAt(i) === 13 && text.charCodeAt(i + 1) === 10) i++;
		i++;
		yield row;
		row = [];
	}
}

/**
 * The cells of a text with separators, as a spreadsheet writes it to the clipboard. A cell in quotes can
 * have separators, line breaks and two quotes for one quote.
 */
export function parseDelimited(text: string, separator = '\t'): string[][] {
	return Array.from(delimitedRows(text, separator));
}

export const parseTsv = (text: string): string[][] => parseDelimited(text);

export type SerializeOptions = {
	lineBreak?: '\r\n' | '\n';
	/** Puts a `'` before each text that a spreadsheet can run as a formula. The default is `false`. */
	escapeFormulas?: boolean;
};

/**
 * The clipboard text of cells, which `parseTsv` and a spreadsheet read back.
 *
 * By default the text keeps each cell as it is, so that a copy and a paste give the same values. The risk:
 * when a user pastes it into a spreadsheet, a text from your data that starts with `=`, `+`, `-` or `@`
 * can run as a formula. If other persons can write that data, set `escapeFormulas`. Then such a cell gets
 * a `'` before it, and a paste back into the grid keeps that character.
 */
export function serializeTsv(
	rows: readonly (readonly string[])[],
	{ lineBreak = '\r\n', escapeFormulas = false }: SerializeOptions = {}
): string {
	const out = tsvWriter();
	for (const row of rows)
		out.push(escapeFormulas ? row.map((cell) => neutralize(cell, isNumberText(cell))) : row);
	return out.text(lineBreak);
}

type BuildOptions = {
	columns?: readonly unknown[];
	header?: boolean;
	indexes?: Uint32Array;
	computed?: Computed;
};

type Column = {
	field?: string;
	header?: string;
	format?: (value: unknown, row: unknown) => string;
	value?: (row: unknown) => unknown;
};

/**
 * Gives each line of cells as texts to `line`, always in the same list. `escape` changes a text that does
 * not come from a number.
 */
function table<R>(
	items: readonly R[],
	{ columns, header = true, indexes, computed }: BuildOptions,
	escape: (text: string, number: boolean) => string,
	line: (cells: readonly string[]) => void
): void {
	const given = columns ?? [...scalarFields(items), ...(computed ?? []).map((c) => c.id)];
	const list = (given as readonly (string | Column)[]).map((c) =>
		typeof c === 'string' ? ({ field: c } as Column) : c
	);
	const getters = list.map((c) => (c.field === undefined ? undefined : getter(c.field, computed)));
	if (header) {
		const titles = list.map(
			(c) => c.header ?? computed?.find((v) => v.id === c.field)?.header ?? c.field ?? ''
		);
		line(titles.map((title) => escape(title, false)));
	}
	const cells = new Array<string>(list.length);
	const n = indexes ? indexes.length : items.length;
	for (let i = 0; i < n; i++) {
		const row = items[indexes ? indexes[i] : i];
		for (let c = 0; c < list.length; c++) {
			const column = list[c];
			const v = column.value ? column.value(row) : getters[c]!(row);
			let text = '';
			if (v !== null && v !== undefined) {
				if (column.format) text = column.format(v, row);
				else if (v instanceof Date) text = Number.isNaN(v.getTime()) ? '' : v.toISOString();
				else text = String(v);
			}
			cells[c] = escape(text, typeof v === 'number' || typeof v === 'bigint');
		}
		line(cells);
	}
}

/** A CSV file of the rows, as a text. */
export function toCsv<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	options: CsvOptions<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>> & { computed?: C } = {}
): string {
	const { separator = ',', lineBreak = '\r\n', bom, escapeFormulas = true } = options;
	const escape = escapeFormulas ? neutralize : (text: string) => text;
	const special = new RegExp(`["\\r\\n${separator === '|' ? '\\|' : separator}]|^ | $`);
	const lines = writer(separator, (cell) => special.test(cell));
	table<R>(items, options as unknown as BuildOptions, escape, lines.push);
	const out = lines.text(lineBreak);
	return bom ? `\ufeff${out}` : out;
}

/** The clipboard text of the rows. */
export function toTsv<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	options: TsvOptions<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>> & { computed?: C } = {}
): string {
	const escape = options.escapeFormulas ? neutralize : (text: string) => text;
	const lines = tsvWriter();
	table<R>(items, options as unknown as BuildOptions, escape, lines.push);
	return lines.text('\r\n');
}
