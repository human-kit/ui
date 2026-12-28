/**
 * Reads `.xlsx` files. The file is input that nobody checked. The reader has limits for the number of
 * files and for their size. It reads no entity of a document type, and it stops with `XlsxReadError`
 * on a damaged file.
 */
import { isoDay, isoTime } from './values.js';
import { crc32 } from './zip.js';

export type XlsxReadErrorCode =
	/** Not a ZIP with a workbook. */
	| 'not-xlsx'
	| 'damaged'
	/** The file is larger than a limit. */
	| 'limit'
	/** A part of the format that the reader or the platform does not have. */
	| 'unsupported'
	| 'encrypted';

export class XlsxReadError extends Error {
	constructor(
		readonly code: XlsxReadErrorCode,
		message: string
	) {
		super(message);
		this.name = 'XlsxReadError';
	}
}

export type ReadLimits = {
	/** Files inside the file. The default is 10,000. */
	entries?: number;
	/** Bytes of the text of all files that the reader opens. The default is 256 MB. */
	bytes?: number;
	/** How many times a file can grow, when it gives more than 1 MB. The default is 200. */
	ratio?: number;
	/** Cells of all sheets, with the blank cells before the last cell of a row. The default is 5 million. */
	cells?: number;
};

/** A cell with an error, for example `#DIV/0!`. */
export type CellError = { readonly error: string };
export type ReadValue = string | number | boolean | Date | CellError | null;

export type ReadSheet = {
	name: string;
	hidden: boolean;
	/** `rows[0]` is line 1. A row is as long as its last cell, and a line without cells is empty. */
	rows: ReadValue[][];
	/** The formula of each cell that has one, without `=`, by its reference such as `B2`. */
	formulas: Map<string, string>;
	/** Ranges such as `A1:C1`. */
	merges: string[];
};

export type ReadOptions = {
	limits?: ReadLimits;
	/** The names or the positions of the sheets to read. The default is all. */
	sheets?: readonly (string | number)[];
	/** `'utc'` gives each `Date` that date and time in UTC. The default is the local time. */
	timeZone?: 'local' | 'utc';
};

const damaged = (message: string) => new XlsxReadError('damaged', message);
const tooLarge = (message: string) => new XlsxReadError('limit', message);

type Entry = { method: number; crc: number; packed: number; size: number; data: Uint8Array };
type Limits = Required<ReadLimits>;

/** The files of a ZIP, from its central directory. It reads no content. */
function directory(bytes: Uint8Array, limits: Limits): Map<string, Entry> {
	if (bytes.length >= 8 && bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11)
		throw new XlsxReadError('encrypted', 'The file has a password, or it is an old format');
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const u16 = (at: number) => view.getUint16(at, true);
	const u32 = (at: number) => view.getUint32(at, true);
	let end = bytes.length - 22;
	const lowest = Math.max(0, end - 65535);
	while (end >= lowest && !(u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.length))
		end--;
	if (end < lowest)
		throw new XlsxReadError('not-xlsx', 'The file is not a ZIP, or it is not whole');
	const count = u16(end + 10);
	const start = u32(end + 16);
	if (count === 0xffff || start === 0xffffffff)
		throw new XlsxReadError('unsupported', 'The file uses the 64-bit extension of ZIP');
	if (count > limits.entries) throw tooLarge(`The file has more than ${limits.entries} files`);
	const out = new Map<string, Entry>();
	const spans: [from: number, to: number][] = [];
	const decoder = new TextDecoder();
	let at = start;
	for (let i = 0; i < count; i++) {
		if (at + 46 > end || u32(at) !== 0x02014b50)
			throw damaged('The list of files of the ZIP is not correct');
		if (u16(at + 8) & 1) throw new XlsxReadError('encrypted', 'The file has a password');
		const method = u16(at + 10);
		const crc = u32(at + 16);
		const packed = u32(at + 20);
		const size = u32(at + 24);
		const nameLength = u16(at + 28);
		const local = u32(at + 42);
		const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
		at += 46 + nameLength + u16(at + 30) + u16(at + 32);
		if (local + 30 > start || u32(local) !== 0x04034b50)
			throw damaged(`The file "${name}" has no correct start`);
		const from = local + 30 + u16(local + 26) + u16(local + 28);
		if (from + packed > start) throw damaged(`The file "${name}" is not whole`);
		if (out.has(name)) throw damaged(`Two files have the name "${name}"`);
		spans.push([local, from + packed]);
		out.set(name, { method, crc, packed, size, data: bytes.subarray(from, from + packed) });
	}
	// Files that share bytes make a small file that opens to a very large one.
	spans.sort((a, b) => a[0] - b[0]);
	for (let i = 1; i < spans.length; i++)
		if (spans[i][0] < spans[i - 1][1]) throw damaged('Two files of the ZIP share their bytes');
	return out;
}

/** The bytes of one file in parts. It counts them, and it stops at the first limit. */
async function* content(
	name: string,
	entry: Entry,
	limits: Limits,
	budget: { bytes: number }
): AsyncGenerator<Uint8Array> {
	let size = 0;
	let crc = 0;
	const check = (part: Uint8Array) => {
		size += part.length;
		budget.bytes -= part.length;
		if (budget.bytes < 0) throw tooLarge(`The content is larger than ${limits.bytes} bytes`);
		if (size > 1048576 && size > entry.packed * limits.ratio)
			throw tooLarge(`"${name}" grows more than ${limits.ratio} times`);
		if (size > entry.size) throw damaged(`"${name}" is larger than the ZIP says`);
		crc = crc32(part, crc);
		return part;
	};
	if (entry.method === 0) {
		for (let at = 0; at < entry.data.length; at += 65536)
			yield check(entry.data.subarray(at, at + 65536));
	} else if (entry.method === 8) {
		if (typeof DecompressionStream === 'undefined')
			throw new XlsxReadError('unsupported', 'This platform has no DecompressionStream');
		let at = 0;
		// Small parts go in, so that one part cannot give very much output.
		const input = new ReadableStream<Uint8Array<ArrayBuffer>>({
			pull(controller) {
				if (at >= entry.data.length) controller.close();
				else controller.enqueue(entry.data.slice(at, (at += 4096)));
			}
		});
		const reader = input.pipeThrough(new DecompressionStream('deflate-raw')).getReader();
		let complete = false;
		try {
			for (;;) {
				let step: ReadableStreamReadResult<Uint8Array>;
				try {
					step = await reader.read();
				} catch {
					throw damaged(`"${name}" has compressed data that is not correct`);
				}
				if (step.done) break;
				yield check(step.value);
			}
			complete = true;
		} finally {
			if (!complete) reader.cancel().catch(() => {});
		}
	} else
		throw new XlsxReadError('unsupported', `"${name}" uses the compression method ${entry.method}`);
	if (size !== entry.size || crc !== entry.crc)
		throw damaged(`"${name}" does not agree with its checksum`);
}

type Handler = {
	/** `attributes` is the text inside the tag. Names have no prefix. */
	open(name: string, attributes: string): void;
	close(name: string): void;
	text(value: string): void;
};

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Only the five entities of XML and numbers of characters. There are no other entities. */
function decode(text: string): string {
	if (!text.includes('&')) return text;
	return text.replace(/&([^;&]{0,10});?/g, (all, name: string) => {
		if (all.endsWith(';')) {
			if (Object.prototype.hasOwnProperty.call(NAMED, name)) return NAMED[name];
			const number = /^#(?:x([0-9a-fA-F]+)|(\d+))$/.exec(name);
			const code = number ? parseInt(number[1] ?? number[2], number[1] ? 16 : 10) : NaN;
			if (code <= 0x10ffff) return String.fromCodePoint(code);
		}
		throw damaged(`The XML has the entity "${all.slice(0, 12)}", which is not permitted`);
	});
}

function attribute(attributes: string, name: RegExp): string | undefined {
	const match = name.exec(attributes);
	return match ? decode(match[1] ?? match[2]) : undefined;
}
// One expression for each name. A prefix is permitted only for `id`.
const attr = (name: string) => new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`);

/** A text between tags. XML makes each line end one line feed. */
const textOf = (raw: string) => decode(raw.includes('\r') ? raw.replace(/\r\n?/g, '\n') : raw);

/** The longest tag or text between two tags. */
const MAX_TOKEN = 1 << 20;

/** Lets the page paint and answer between two parts of a large sheet. */
const breathe = () =>
	new Promise<void>((resolve) => {
		const channel = new MessageChannel();
		channel.port1.onmessage = () => {
			channel.port1.close();
			resolve();
		};
		channel.port2.postMessage(null);
	});

/** A small XML reader that takes the text in parts. It does not accept a document type. */
async function xml(source: AsyncIterable<Uint8Array>, handler: Handler): Promise<void> {
	let decoder: TextDecoder | undefined;
	let buffer = '';
	const TAG = /<(\/?)([^\s/>"'<]+)((?:[^>"'<]|"[^"<]*"|'[^'<]*')*?)(\/?)>/y;
	const consume = () => {
		let at = 0;
		for (;;) {
			const open = buffer.indexOf('<', at);
			if (open < 0) break;
			const next = buffer.charCodeAt(open + 1);
			if (next !== next) break;
			let end: number;
			if (next === 33 || next === 63) {
				// `<!` or `<?`.
				if (buffer.length - open < 9) break;
				const [start, stop] = buffer.startsWith('<!--', open)
					? ['<!--', '-->']
					: buffer.startsWith('<![CDATA[', open)
						? ['<![CDATA[', ']]>']
						: next === 63
							? ['<?', '?>']
							: ['', ''];
				if (!start) throw damaged('The XML has a document type, which is not permitted');
				end = buffer.indexOf(stop, open + start.length);
				if (end < 0) break;
				if (open > at) handler.text(textOf(buffer.slice(at, open)));
				if (start === '<![CDATA[') handler.text(buffer.slice(open + start.length, end));
				at = end + stop.length;
				continue;
			}
			TAG.lastIndex = open;
			const match = TAG.exec(buffer);
			if (!match) {
				// The tag is not whole, or it is not a tag.
				if (buffer.indexOf('<', open + 1) >= 0)
					throw damaged('The XML has a tag that is not correct');
				break;
			}
			if (open > at) handler.text(textOf(buffer.slice(at, open)));
			const [, closing, full, attributes, selfClosing] = match;
			const name = full.slice(full.indexOf(':') + 1);
			if (closing) handler.close(name);
			else {
				handler.open(name, attributes);
				if (selfClosing) handler.close(name);
			}
			at = TAG.lastIndex;
		}
		buffer = buffer.slice(at);
		if (buffer.length > MAX_TOKEN) throw tooLarge('The XML has a tag or a text that is too long');
	};
	let rested = performance.now();
	for await (const part of source) {
		decoder ??= new TextDecoder(part[0] === 0xff && part[1] === 0xfe ? 'utf-16le' : 'utf-8');
		// A part is small, so that the buffer does not grow past the limit of one token, and so that the
		// page does not wait long for one part.
		for (let at = 0; at < part.length; at += 65536) {
			buffer += decoder.decode(part.subarray(at, at + 65536), { stream: true });
			consume();
			if (performance.now() - rested > 12) {
				await breathe();
				rested = performance.now();
			}
		}
	}
	if (/\S/.test(buffer)) throw damaged('The XML is not whole');
}

/** The characters that the format keeps as `_xHHHH_`. */
const unescape = (s: string) =>
	s.includes('_x')
		? s.replace(/_x([0-9a-fA-F]{4})_/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)))
		: s;

const MAX_LINES = 1048576;
const MAX_COLUMNS = 16384;

/** `B2` as line and column from 0, or `null`. */
function position(ref: string): [row: number, column: number] | null {
	const match = /^\$?([A-Z]{1,3})\$?(\d{1,7})$/.exec(ref);
	if (!match) return null;
	let column = 0;
	for (let i = 0; i < match[1].length; i++) column = column * 26 + match[1].charCodeAt(i) - 64;
	const row = Number(match[2]) - 1;
	return row >= 0 && row < MAX_LINES && column <= MAX_COLUMNS ? [row, column - 1] : null;
}

function letters(index: number): string {
	let name = '';
	for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
		name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
	return name;
}

/** The formula of a cell that shares the formula of another cell: its relative references move. */
function shift(formula: string, rows: number, columns: number): string {
	return formula.replace(
		/("(?:[^"]|"")*"|'(?:[^']|'')*'|\[[^\]]*\])|(?<![\w.$])(\$?)([A-Z]{1,3})(\$?)(\d{1,7})(?![\w.(!])/g,
		(all, quoted: string | undefined, fixedColumn, column: string, fixedRow, row: string) => {
			if (quoted !== undefined) return all;
			const at = position(`${column}${row}`);
			if (!at) return all;
			const y = at[0] + (fixedRow ? 0 : rows);
			const x = at[1] + (fixedColumn ? 0 : columns);
			return y < 0 || x < 0 || y >= MAX_LINES || x >= MAX_COLUMNS
				? '#REF!'
				: `${fixedColumn}${letters(x)}${fixedRow}${y + 1}`;
		}
	);
}

const DAY = 86400000;

/** The date of a number of a spreadsheet. */
function dateOf(serial: number, from1904: boolean, utc: boolean): Date | number {
	// The format counts a 29 February 1900 that did not exist.
	if (!from1904 && serial >= 1 && serial < 60) serial += 1;
	const days = Math.floor(serial);
	const ms = Math.round((serial - days) * DAY);
	const date = new Date(0);
	const [y, m, d] = from1904 ? [1904, 0, 1 + days] : [1899, 11, 30 + days];
	if (utc) {
		date.setUTCFullYear(y, m, d);
		date.setUTCHours(0, 0, 0, ms);
	} else {
		date.setFullYear(y, m, d);
		date.setHours(0, 0, 0, ms);
	}
	return Number.isNaN(date.getTime()) || serial < 0 ? serial : date;
}

/** `true` for a number format that shows a date or a time of the day. */
function isDateFormat(id: number, code: string | undefined): boolean {
	if (code === undefined)
		return (
			(id >= 14 && id <= 22) ||
			(id >= 27 && id <= 36) ||
			id === 45 ||
			id === 47 ||
			(id >= 50 && id <= 58)
		);
	const plain = code.replace(/"[^"]*"|\\.|[_*]./g, '');
	// `[h]` is a time that passed, which is a number and not a date.
	if (/\[(h+|m+|s+)\]/i.test(plain)) return false;
	return /[ymdhs]/i.test(plain.replace(/\[[^\]]*\]/g, ''));
}

/** The path of a relation, from the folder of its owner. */
function resolve(folder: string, target: string): string {
	const out: string[] = [];
	for (const part of (target.startsWith('/') ? target : `${folder}/${target}`).split('/')) {
		if (part === '..') out.pop();
		else if (part && part !== '.') out.push(part);
	}
	return out.join('/');
}

type Relation = { target: string; type: string };

/** Reads the sheets of a file. It rejects with `XlsxReadError`. */
export async function readXlsx(
	source: Uint8Array | ArrayBuffer | Blob,
	options: ReadOptions = {}
): Promise<{ sheets: ReadSheet[] }> {
	const limits: Limits = {
		entries: 10000,
		bytes: 256 * 1048576,
		ratio: 200,
		cells: 5_000_000,
		...options.limits
	};
	const utc = options.timeZone === 'utc';
	const bytes =
		source instanceof Uint8Array
			? source
			: new Uint8Array(source instanceof ArrayBuffer ? source : await source.arrayBuffer());
	const files = directory(bytes, limits);
	const budget = { bytes: limits.bytes };

	const read = async (name: string, handler: Partial<Handler>): Promise<boolean> => {
		const entry = files.get(name);
		if (!entry) return false;
		const none = () => {};
		await xml(content(name, entry, limits, budget), {
			open: none,
			close: none,
			text: none,
			...handler
		});
		return true;
	};

	const ID = attr('(?:[\\w-]+:)?id');
	const relations = async (name: string) => {
		const out = new Map<string, Relation>();
		const [Id, Target, Type] = [attr('Id'), attr('Target'), attr('Type')];
		await read(name, {
			open(tag, attributes) {
				if (tag !== 'Relationship') return;
				const id = attribute(attributes, Id);
				const target = attribute(attributes, Target);
				if (id !== undefined && target !== undefined)
					out.set(id, { target, type: attribute(attributes, Type) ?? '' });
			}
		});
		return out;
	};

	const main = [...(await relations('_rels/.rels')).values()].find((r) =>
		r.type.endsWith('/officeDocument')
	);
	const workbook = resolve('', main?.target ?? 'xl/workbook.xml');
	const folder = workbook.slice(0, workbook.lastIndexOf('/'));
	const listed: { name: string; id: string; hidden: boolean }[] = [];
	let from1904 = false;
	const [NAME, STATE, DATE1904] = [attr('name'), attr('state'), attr('date1904')];
	const found = await read(workbook, {
		open(tag, attributes) {
			if (tag === 'workbookPr') {
				const value = attribute(attributes, DATE1904);
				from1904 = value === '1' || value === 'true';
			} else if (tag === 'sheet') {
				listed.push({
					name: attribute(attributes, NAME) ?? `Sheet${listed.length + 1}`,
					id: attribute(attributes, ID) ?? '',
					hidden: (attribute(attributes, STATE) ?? 'visible') !== 'visible'
				});
			}
		}
	});
	if (!found) throw new XlsxReadError('not-xlsx', 'The ZIP has no workbook');
	const links = await relations(
		`${folder}/_rels/${workbook.slice(folder.length + 1)}.rels`.replace(/^\//, '')
	);
	const pathOf = (type: string, standard: string) => {
		const link = [...links.values()].find((r) => r.type.endsWith(type));
		return resolve(folder, link?.target ?? standard);
	};

	/** `true` for the cell styles that show a date. */
	const dates: boolean[] = [];
	const codes = new Map<number, string>();
	let inside = false;
	const [FORMAT_ID, CODE] = [attr('numFmtId'), attr('formatCode')];
	await read(pathOf('/styles', 'styles.xml'), {
		open(tag, attributes) {
			if (tag === 'cellXfs') inside = true;
			else if (tag === 'numFmt') {
				const id = Number(attribute(attributes, FORMAT_ID));
				codes.set(id, attribute(attributes, CODE) ?? '');
			} else if (tag === 'xf' && inside) {
				const id = Number(attribute(attributes, FORMAT_ID) ?? 0);
				dates.push(isDateFormat(id, codes.get(id)));
			}
		},
		close(tag) {
			if (tag === 'cellXfs') inside = false;
		}
	});

	const shared: string[] = [];
	let text = '';
	let collect = false;
	let phonetic = false;
	await read(pathOf('/sharedStrings', 'sharedStrings.xml'), {
		open(tag) {
			if (tag === 'si') text = '';
			else if (tag === 'rPh') phonetic = true;
			else if (tag === 't') collect = !phonetic;
		},
		close(tag) {
			if (tag === 'si') shared.push(unescape(text));
			else if (tag === 'rPh') phonetic = false;
			else if (tag === 't') collect = false;
			if (shared.length > limits.cells) throw tooLarge(`More than ${limits.cells} texts`);
		},
		text(value) {
			if (collect) text += value;
		}
	});

	let cells = 0;
	const count = (n: number) => {
		cells += n;
		if (cells > limits.cells) throw tooLarge(`The sheets have more than ${limits.cells} cells`);
	};

	const readSheet = async (path: string, sheet: ReadSheet) => {
		const [R, T, S, REF, SI] = [attr('r'), attr('t'), attr('s'), attr('ref'), attr('si')];
		const masters = new Map<string, [formula: string, row: number, column: number]>();
		let line = -1;
		let column = -1;
		let type: string | undefined;
		let style = 0;
		let value: string | undefined;
		let inline: string | undefined;
		let formula: string | undefined;
		let formulaType: string | undefined;
		let formulaIndex: string | undefined;
		/** The element whose text the reader keeps: `v`, `f` or `t`. */
		let keep = '';
		let phonetic = false;

		const finish = () => {
			let out: ReadValue = null;
			if (type === 'inlineStr') out = unescape(inline ?? '');
			else if (value !== undefined) {
				if (type === 's') {
					const found = shared[Number(value)];
					if (found === undefined) throw damaged(`No shared text has the number ${value}`);
					out = found;
				} else if (type === 'str') out = unescape(value);
				else if (type === 'b') out = value === '1' || value === 'true';
				else if (type === 'e') out = { error: value };
				else if (type === 'd') {
					const time = isoDay(value) === isoDay(value) ? isoTime(value, utc) : NaN;
					out = time === time ? new Date(time) : value;
				} else if (value !== '') {
					const n = Number(value);
					if (!Number.isFinite(n)) throw damaged(`"${value.slice(0, 40)}" is not a number`);
					out = dates[style] ? dateOf(n, from1904, utc) : n;
				}
			}
			if (formula !== undefined || formulaType === 'shared') {
				let source = formula;
				if (formulaType === 'shared' && formulaIndex !== undefined) {
					if (source) masters.set(formulaIndex, [source, line, column]);
					else {
						const master = masters.get(formulaIndex);
						if (master) source = shift(master[0], line - master[1], column - master[2]);
					}
				}
				if (source) {
					count(1);
					sheet.formulas.set(`${letters(column)}${line + 1}`, source);
				}
			}
			if (out === null) return;
			while (sheet.rows.length <= line) {
				count(1);
				sheet.rows.push([]);
			}
			const row = sheet.rows[line];
			if (column >= row.length) {
				count(column + 1 - row.length);
				while (row.length < column) row.push(null);
				row.push(out);
			} else row[column] = out;
		};

		const found = await read(path, {
			open(tag, attributes) {
				if (tag === 'c') {
					const ref = attribute(attributes, R);
					if (ref === undefined) column++;
					else {
						const at = position(ref);
						if (!at) throw damaged(`"${ref.slice(0, 20)}" is not a cell`);
						[line, column] = at;
					}
					if (line < 0) line = 0;
					if (column >= MAX_COLUMNS) throw damaged('A row has too many cells');
					type = attribute(attributes, T);
					style = Number(attribute(attributes, S) ?? 0);
					value = inline = formula = formulaType = formulaIndex = undefined;
				} else if (tag === 'row') {
					const r = attribute(attributes, R);
					line = r === undefined ? line + 1 : Number(r) - 1;
					if (!(Number.isInteger(line) && line >= 0 && line < MAX_LINES))
						throw damaged(`"${r}" is not the number of a line`);
					column = -1;
				} else if (tag === 'v') {
					keep = 'v';
					value = '';
				} else if (tag === 'f') {
					keep = 'f';
					formula = '';
					formulaType = attribute(attributes, T);
					formulaIndex = attribute(attributes, SI);
				} else if (tag === 'rPh') phonetic = true;
				else if (tag === 't' && !phonetic) {
					keep = 't';
					inline ??= '';
				} else if (tag === 'mergeCell') {
					const ref = attribute(attributes, REF);
					if (ref !== undefined) {
						count(1);
						sheet.merges.push(ref);
					}
				}
			},
			close(tag) {
				if (tag === keep) keep = '';
				else if (tag === 'rPh') phonetic = false;
				if (tag === 'c') finish();
			},
			text(part) {
				if (keep === 'v') value += part;
				else if (keep === 'f') formula += part;
				else if (keep === 't') inline += part;
			}
		});
		if (!found) throw damaged(`The sheet "${sheet.name}" is not in the file`);
	};

	const sheets: ReadSheet[] = [];
	for (let i = 0; i < listed.length; i++) {
		const { name, id, hidden } = listed[i];
		if (options.sheets && !options.sheets.includes(i) && !options.sheets.includes(name)) continue;
		const link = links.get(id);
		if (!link) throw damaged(`The sheet "${name}" is not in the file`);
		// A sheet of another type, such as a chart, has no cells.
		if (link.type && !link.type.endsWith('/worksheet')) continue;
		const sheet: ReadSheet = { name, hidden, rows: [], formulas: new Map(), merges: [] };
		await readSheet(resolve(folder, link.target), sheet);
		sheets.push(sheet);
	}
	return { sheets };
}

type Types = { string: string; number: number; boolean: boolean; date: Date };
type TypeName = keyof Types;
type Shared = {
	/** The text of the header. The default is the name of the property. */
	header?: string;
	/** A row without a value goes to `errors` and not to `rows`. */
	required?: boolean;
};
/** How one property reads its cell: a type, or a function. `undefined` from `parse` is an error. */
export type RecordColumn =
	| TypeName
	| (Shared & { type: TypeName; parse?: never })
	| (Shared & { parse: (value: ReadValue) => unknown; type?: never });

type Output<C> = C extends TypeName
	? Types[C] | null
	: C extends { type: infer T extends TypeName }
		? C extends { required: true }
			? Types[T]
			: Types[T] | null
		: C extends { parse: (value: ReadValue) => infer V }
			? Exclude<V, undefined>
			: never;
export type RecordOf<S> = { -readonly [K in keyof S]: Output<S[K]> };

export type RecordProblem<K> = {
	/** The number of the line in the sheet, from 1. */
	line: number;
	key: K;
	value: ReadValue;
};

const NUMBER = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?\s*$/i;

function asType(value: ReadValue, type: TypeName, utc: boolean): unknown {
	if (value === null || value === '') return null;
	if (typeof value === 'object' && !(value instanceof Date)) return undefined;
	if (type === 'string') return value instanceof Date ? value.toISOString() : String(value);
	if (type === 'number') {
		if (typeof value === 'number') return value;
		return typeof value === 'string' && NUMBER.test(value) ? Number(value) : undefined;
	}
	if (type === 'boolean') {
		const text = String(value).toLowerCase();
		return text === 'true' || text === '1'
			? true
			: text === 'false' || text === '0'
				? false
				: undefined;
	}
	if (value instanceof Date) return value;
	if (typeof value !== 'string' || isoDay(value) !== isoDay(value)) return undefined;
	const time = isoTime(value, utc);
	return time === time ? new Date(time) : undefined;
}

/**
 * Typed records from a sheet whose first line has headers. The types of the records come from `columns`.
 * A header matches without regard to case.
 */
export function readRecords<const S extends Readonly<Record<string, RecordColumn>>>(
	sheet: Pick<ReadSheet, 'rows'>,
	columns: S,
	options: { headerLine?: number; timeZone?: 'local' | 'utc' } = {}
): {
	rows: RecordOf<S>[];
	errors: RecordProblem<keyof S & string>[];
	/** Properties without a header in the sheet. */
	missing: (keyof S & string)[];
} {
	const headerLine = options.headerLine ?? 1;
	const utc = options.timeZone === 'utc';
	const header = (sheet.rows[headerLine - 1] ?? []).map((v) =>
		String(v ?? '')
			.trim()
			.toLowerCase()
	);
	const missing: (keyof S & string)[] = [];
	let blocked = false;
	const fields = (Object.keys(columns) as (keyof S & string)[]).map((key) => {
		const given: RecordColumn = columns[key];
		const column = typeof given === 'string' ? { type: given } : given;
		const at = header.indexOf((column.header ?? key).trim().toLowerCase());
		if (at < 0) {
			missing.push(key);
			if (column.required) blocked = true;
		}
		return { key, at, column: column as Shared & Exclude<RecordColumn, string> };
	});
	const rows: RecordOf<S>[] = [];
	const errors: RecordProblem<keyof S & string>[] = [];
	for (let i = headerLine; !blocked && i < sheet.rows.length; i++) {
		const cells = sheet.rows[i];
		if (!cells.some((v) => v !== null && v !== '')) continue;
		const record: Record<string, unknown> = {};
		let valid = true;
		for (const { key, at, column } of fields) {
			const value = at < 0 ? null : (cells[at] ?? null);
			let out: unknown;
			if (column.parse) {
				try {
					out = column.parse(value);
				} catch {
					out = undefined;
				}
			} else out = asType(value, column.type, utc);
			if (out === undefined || (column.required && out === null)) {
				errors.push({ line: i + 1, key, value });
				// A wrong value of an optional type is a blank value. The record stays.
				if (column.required || column.parse) valid = false;
				out = null;
			}
			record[key] = out;
		}
		if (valid) rows.push(record as RecordOf<S>);
	}
	return { rows, errors, missing };
}

/**
 * The rows of a sheet as objects, with the first line as the names. A name that an object already has,
 * such as `__proto__` or `constructor`, gets `_` at its end.
 */
export function readObjects(
	sheet: Pick<ReadSheet, 'rows'>,
	options: { headerLine?: number } = {}
): { headers: string[]; rows: Record<string, ReadValue | undefined>[] } {
	const headerLine = options.headerLine ?? 1;
	const used = new Set<string>();
	const headers = Array.from(sheet.rows[headerLine - 1] ?? [], (v, i) => {
		let base = String(v ?? '').trim() || letters(i);
		if (base in Object.prototype || base === 'prototype') base += '_';
		let name = base;
		for (let n = 2; used.has(name); n++) name = `${base} (${n})`;
		used.add(name);
		return name;
	});
	const rows: Record<string, ReadValue | undefined>[] = [];
	for (let i = headerLine; i < sheet.rows.length; i++) {
		const cells = sheet.rows[i];
		if (!cells.some((v) => v !== null && v !== '')) continue;
		rows.push(Object.fromEntries(headers.map((name, c) => [name, cells[c] ?? null])));
	}
	return { headers, rows };
}
