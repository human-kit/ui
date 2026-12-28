/**
 * A file or a text of rows, as a table of values. The input is not safe: the sizes have limits, and the
 * reader of Excel files has its own.
 */
import { delimitedRows } from '../data/delimited.js';
import { readXlsx, XlsxReadError, type ReadValue } from '../data/xlsx-read.js';

export type ImportLimits = {
	/** Bytes of a file, or characters of a pasted text. The default is 50 MB. */
	bytes?: number;
	/** The default is 200,000. */
	rows?: number;
	/** The default is 500. */
	columns?: number;
};

export type ImportSheet = { name: string; rows: ReadValue[][] };

type Pause = () => Promise<void> | undefined;

export class ImportError extends Error {
	constructor(readonly code: 'wrongFile' | 'tooLarge' | 'empty' | 'damaged') {
		super(code);
	}
}

/** 50 MB, as the text of a rejected file says it. */
export const MAX_BYTES = 50_000_000;
const DEFAULTS: Required<ImportLimits> = { bytes: MAX_BYTES, rows: 200_000, columns: 500 };

/**
 * The separator of a CSV file, from its first lines and outside of quotes: the one that most lines have the
 * same number of times. With a decimal comma (`comma`), a `,` is a separator only when the first line has
 * one, because it is also in the numbers.
 */
export function separatorOf(text: string, comma = false): string {
	const order = comma ? [';', ',', '|'] : [',', ';', '|'];
	const lines: Record<string, number>[] = [];
	let counts: Record<string, number> = {};
	let quoted = false;
	for (let i = 0; i <= text.length && lines.length < 20; i++) {
		const c = text[i];
		if (c === '"') quoted = !quoted;
		else if (c === undefined || (c === '\n' && !quoted)) {
			lines.push(counts);
			counts = {};
		}
		// A tab is in no number and in few texts, so one is enough.
		else if (!quoted && c === '\t') return '\t';
		else if (!quoted && order.includes(c)) counts[c] = (counts[c] ?? 0) + 1;
	}
	let best = order[0];
	let most = 0;
	let times = 0;
	for (const separator of order) {
		if (comma && separator === ',' && !lines[0]?.[',']) continue;
		const found = new Map<number, number>();
		for (const line of lines) {
			const n = line[separator];
			if (n) found.set(n, (found.get(n) ?? 0) + 1);
		}
		for (const [n, same] of found)
			if (same > most || (same === most && n > times)) [best, most, times] = [separator, same, n];
	}
	return best;
}

/** UTF-8, or the encoding of the older Excel for the Latin alphabet. */
function decode(bytes: Uint8Array): string {
	if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder('windows-1252').decode(bytes);
	}
}

function limit(sheets: ImportSheet[], limits: Required<ImportLimits>): ImportSheet[] {
	const out = sheets.filter((s) => s.rows.some((r) => r.some((v) => v !== null && v !== '')));
	if (!out.length) throw new ImportError('empty');
	for (const sheet of out) {
		if (sheet.rows.length > limits.rows + 1) throw new ImportError('tooLarge');
		for (const row of sheet.rows)
			if (row.length > limits.columns) throw new ImportError('tooLarge');
	}
	return out;
}

/** The cells of a text with separators, as a sheet. A `'` that the export added to a formula goes away. */
async function fromText(
	text: string,
	separator: string,
	name: string,
	limits: Required<ImportLimits>,
	pause: Pause
): Promise<ImportSheet> {
	// A binary file is not a text of rows.
	if (text.slice(0, 4096).includes('\u0000')) throw new ImportError('wrongFile');
	const rows: string[][] = [];
	for (const row of delimitedRows(text, separator)) {
		rows.push(row.map((cell) => (/^'[=+\-@\t\r]/.test(cell) ? cell.slice(1) : cell)));
		if (rows.length > limits.rows + 1) throw new ImportError('tooLarge');
		if ((rows.length & 511) === 0) await pause();
	}
	return { name, rows };
}

/**
 * Reads a text of rows or a file. `pause` lets the page work between the rows of a long text, and `locale`
 * helps to find the separator.
 */
export async function readSheets(
	input: File | string,
	given: ImportLimits = {},
	pause: Pause = () => undefined,
	locale?: string
): Promise<ImportSheet[]> {
	const comma = new Intl.NumberFormat(locale).format(1.5).includes(',');
	const limits = { ...DEFAULTS, ...given };
	if (typeof input === 'string') {
		if (input.length > limits.bytes) throw new ImportError('tooLarge');
		return limit([await fromText(input, separatorOf(input, comma), '', limits, pause)], limits);
	}
	if (input.size > limits.bytes) throw new ImportError('tooLarge');
	const bytes = new Uint8Array(await input.arrayBuffer());
	// An Excel file is a ZIP, whatever its name is.
	if (bytes[0] === 0x50 && bytes[1] === 0x4b) {
		try {
			const { sheets } = await readXlsx(bytes, {
				limits: { bytes: limits.bytes * 8, cells: (limits.rows + 1) * 50 }
			});
			return limit(
				sheets.filter((s) => !s.hidden),
				limits
			);
		} catch (error) {
			if (!(error instanceof XlsxReadError)) throw error;
			throw new ImportError(
				error.code === 'limit' ? 'tooLarge' : error.code === 'not-xlsx' ? 'wrongFile' : 'damaged'
			);
		}
	}
	if (/\.(xlsx?|xlsm|ods|pdf)$/i.test(input.name)) throw new ImportError('wrongFile');
	const text = decode(bytes);
	const separator = /\.(tsv|tab)$/i.test(input.name) ? '\t' : separatorOf(text, comma);
	return limit([await fromText(text, separator, input.name, limits, pause)], limits);
}
