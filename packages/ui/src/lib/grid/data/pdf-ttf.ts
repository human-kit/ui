/**
 * TrueType fonts for the PDF export: a reader of the tables and a writer of subsets. A font file can come
 * from any person, so each read checks its limits, and no loop goes by a number of the file alone.
 */

/** One face of a font. The sizes are in thousandths of the size of the text. */
export type TtfFace = {
	/** The PostScript name, with only letters, digits, `-` and `_`. */
	readonly name: string;
	readonly bbox: readonly [number, number, number, number];
	readonly ascent: number;
	readonly descent: number;
	readonly capHeight: number;
	readonly italicAngle: number;
	/** The glyph of a code point, or 0 when the font has none. */
	glyph(codePoint: number): number;
	advance(glyph: number): number;
	/**
	 * A font file with only these glyphs, at the same numbers. A font that does not permit a subset gives
	 * the full file.
	 */
	subset(glyphs: Iterable<number>): { file: Uint8Array<ArrayBuffer>; subset: boolean };
};

/** The files of one font family. A face that is not there is made from the face that is. */
export type PdfFontFiles = {
	regular: Uint8Array | ArrayBuffer;
	bold?: Uint8Array | ArrayBuffer;
	italic?: Uint8Array | ArrayBuffer;
	boldItalic?: Uint8Array | ArrayBuffer;
};

/** A font family that `pdfFont` read. */
export type PdfFont = {
	/** Regular, bold, italic, bold italic. */
	readonly faces: readonly [TtfFace, TtfFace?, TtfFace?, TtfFace?];
};

export class PdfFontError extends Error {
	override name = 'PdfFontError';
}

const damaged = () => new PdfFontError('The font file is damaged');

function view(bytes: Uint8Array): DataView {
	return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

/** The tables of the file, each one checked to be inside of it. */
function directory(file: Uint8Array): Map<string, Uint8Array> {
	if (file.length < 12) throw damaged();
	const data = view(file);
	const version = data.getUint32(0);
	if (version === 0x4f54544f)
		throw new PdfFontError('The font has CFF outlines. Use a TrueType font (`glyf` outlines)');
	if (version === 0x74746366)
		throw new PdfFontError('The file is a collection of fonts. Use a file with one font');
	if (version !== 0x00010000 && version !== 0x74727565)
		throw new PdfFontError('The file is not a TrueType font');
	const count = data.getUint16(4);
	if (12 + count * 16 > file.length) throw damaged();
	const tables = new Map<string, Uint8Array>();
	for (let i = 0; i < count; i++) {
		const at = 12 + i * 16;
		const tag = String.fromCharCode(...file.subarray(at, at + 4));
		const offset = data.getUint32(at + 8);
		const length = data.getUint32(at + 12);
		if (offset + length > file.length) throw damaged();
		tables.set(tag, file.subarray(offset, offset + length));
	}
	return tables;
}

type Cmap = (codePoint: number) => number;

/** The first of `count` entries whose end is `value` or more. The entries are in order. */
function search(count: number, value: number, end: (i: number) => number): number {
	let low = 0;
	let high = count;
	while (low < high) {
		const middle = (low + high) >> 1;
		if (end(middle) < value) low = middle + 1;
		else high = middle;
	}
	return low;
}

/**
 * The function from code points to glyphs. It reads the table for each code point, so a table with large
 * ranges does not cost memory.
 */
function readCmap(table: Uint8Array): Cmap {
	const data = view(table);
	const count = data.getUint16(2);
	let best: { rank: number; offset: number; format: number; symbol: boolean } | undefined;
	for (let i = 0; i < count; i++) {
		const platform = data.getUint16(4 + i * 8);
		const encoding = data.getUint16(6 + i * 8);
		const offset = data.getUint32(8 + i * 8);
		const format = data.getUint16(offset);
		const unicode = platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10));
		const symbol = platform === 3 && encoding === 0;
		if ((!unicode && !symbol) || (format !== 4 && format !== 12)) continue;
		const rank = symbol ? 0 : format === 12 ? 2 : 1;
		if (!best || rank > best.rank) best = { rank, offset, format, symbol };
	}
	if (!best) throw new PdfFontError('The font has no table of Unicode characters');
	const { offset, format, symbol } = best;
	if (format === 12) {
		const groups = data.getUint32(offset + 12);
		const start = offset + 16;
		if (start + groups * 12 > table.length) throw damaged();
		return (code) => {
			const i = search(groups, code, (k) => data.getUint32(start + k * 12 + 4));
			if (i === groups) return 0;
			const first = data.getUint32(start + i * 12);
			return code < first ? 0 : data.getUint32(start + i * 12 + 8) + code - first;
		};
	}
	const segments = data.getUint16(offset + 6) >> 1;
	const ends = offset + 14;
	const starts = ends + segments * 2 + 2;
	const deltas = starts + segments * 2;
	const ranges = deltas + segments * 2;
	if (ranges + segments * 2 > table.length) throw damaged();
	const lookup = (code: number) => {
		if (code > 0xffff) return 0;
		const i = search(segments, code, (k) => data.getUint16(ends + k * 2));
		if (i === segments) return 0;
		const first = data.getUint16(starts + i * 2);
		if (code < first) return 0;
		const delta = data.getUint16(deltas + i * 2);
		const range = data.getUint16(ranges + i * 2);
		if (!range) return (code + delta) & 0xffff;
		const at = ranges + i * 2 + range + (code - first) * 2;
		if (at + 2 > table.length) return 0;
		const glyph = data.getUint16(at);
		return glyph ? (glyph + delta) & 0xffff : 0;
	};
	// A symbol font has its characters from U+F000.
	return symbol ? (code) => lookup(code) || (code < 0x100 ? lookup(0xf000 + code) : 0) : lookup;
}

function readName(table: Uint8Array | undefined): string {
	if (!table || table.length < 6) return '';
	const data = view(table);
	const count = data.getUint16(2);
	const strings = data.getUint16(4);
	for (let i = 0; i < count && 18 + i * 12 <= table.length; i++) {
		const at = 6 + i * 12;
		if (data.getUint16(at + 6) !== 6) continue;
		const wide = data.getUint16(at) !== 1;
		const length = data.getUint16(at + 8);
		const start = strings + data.getUint16(at + 10);
		if (start + length > table.length) continue;
		let name = '';
		for (let k = wide ? 1 : 0; k < length; k += wide ? 2 : 1)
			name += String.fromCharCode(table[start + k]);
		return name;
	}
	return '';
}

/** The glyphs inside a glyph that is made of other glyphs. */
function components(glyph: Uint8Array): number[] {
	if (glyph.length < 10) return [];
	const data = view(glyph);
	if (data.getInt16(0) >= 0) return [];
	const found: number[] = [];
	let at = 10;
	let flags: number;
	do {
		if (at + 4 > glyph.length) throw damaged();
		flags = data.getUint16(at);
		found.push(data.getUint16(at + 2));
		at += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 64 ? 4 : flags & 128 ? 8 : 0);
	} while (flags & 32);
	return found;
}

function checksum(bytes: Uint8Array): number {
	let sum = 0;
	for (let i = 0; i < bytes.length; i += 4)
		sum =
			(sum +
				((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | (bytes[i + 3] | 0))) >>>
			0;
	return sum;
}

/** A font file from its tables. */
function assemble(tables: [tag: string, data: Uint8Array][]): Uint8Array<ArrayBuffer> {
	tables.sort((a, b) => (a[0] < b[0] ? -1 : 1));
	const start = 12 + tables.length * 16;
	const size = tables.reduce((n, [, data]) => n + ((data.length + 3) & ~3), start);
	const file = new Uint8Array(size);
	const out = view(file);
	const log = Math.floor(Math.log2(tables.length));
	out.setUint32(0, 0x00010000);
	out.setUint16(4, tables.length);
	out.setUint16(6, 16 << log);
	out.setUint16(8, log);
	out.setUint16(10, tables.length * 16 - (16 << log));
	let at = start;
	let head = -1;
	tables.forEach(([tag, data], i) => {
		const entry = 12 + i * 16;
		for (let k = 0; k < 4; k++) file[entry + k] = tag.charCodeAt(k);
		file.set(data, at);
		if (tag === 'head') head = at;
		out.setUint32(entry + 4, checksum(data));
		out.setUint32(entry + 8, at);
		out.setUint32(entry + 12, data.length);
		at += (data.length + 3) & ~3;
	});
	if (head >= 0) out.setUint32(head + 8, (0xb1b0afba - checksum(file)) >>> 0);
	return file;
}

function face(input: Uint8Array | ArrayBuffer): TtfFace {
	// A copy, so that a later change of the input does not change what the checks saw.
	const file = new Uint8Array(input instanceof ArrayBuffer ? input.slice(0) : input);
	const tables = directory(file);
	const need = (tag: string, length: number): Uint8Array => {
		const table = tables.get(tag);
		if (!table) throw new PdfFontError(`The font has no \`${tag}\` table`);
		if (table.length < length) throw damaged();
		return table;
	};
	const head = need('head', 54);
	const maxp = need('maxp', 6);
	const hhea = need('hhea', 36);
	const unitsPerEm = view(head).getUint16(18);
	const longOffsets = view(head).getInt16(50) === 1;
	const glyphs = view(maxp).getUint16(4);
	const metrics = view(hhea).getUint16(34);
	if (unitsPerEm < 16 || unitsPerEm > 16384 || !glyphs || !metrics || metrics > glyphs)
		throw damaged();
	const hmtx = view(need('hmtx', metrics * 4 + (glyphs - metrics) * 2));
	const loca = view(need('loca', (glyphs + 1) * (longOffsets ? 4 : 2)));
	const glyf = need('glyf', 0);
	const offset = (i: number) => (longOffsets ? loca.getUint32(i * 4) : loca.getUint16(i * 2) * 2);
	// Offsets in order make sure that no two glyphs overlap, so a subset is never larger than `glyf`.
	for (let i = 0, last = 0; i <= glyphs; i++) {
		const next = offset(i);
		if (next < last || next > glyf.length) throw damaged();
		last = next;
	}
	const cmap = readCmap(need('cmap', 4));
	const os2 = tables.get('OS/2');
	const post = tables.get('post');
	const embedding = os2 && os2.length >= 10 ? view(os2).getUint16(8) : 0;
	if ((embedding & 0xf) === 2 || embedding & 0x200)
		throw new PdfFontError('The license of the font does not permit its outlines in a document');
	const scale = (units: number) => Math.round((units * 1000) / unitsPerEm);
	const h = view(head);
	const ascent = scale(view(hhea).getInt16(4));
	const known = new Map<number, number>();

	function subset(used: Iterable<number>) {
		if (embedding & 0x100) return { file, subset: false };
		const keep = new Set<number>([0]);
		for (const g of used) keep.add(g);
		// A set also visits the items that are added in the loop, each one a single time.
		for (const g of keep) {
			if (g >= glyphs) throw damaged();
			for (const part of components(glyf.subarray(offset(g), offset(g + 1)))) keep.add(part);
		}
		let count = 0;
		for (const g of keep) count = Math.max(count, g + 1);
		let size = 0;
		for (const g of keep) size += (offset(g + 1) - offset(g) + 3) & ~3;
		const outlines = new Uint8Array(size);
		const offsets = new Uint8Array((count + 1) * 4);
		const widths = new Uint8Array(count * 4);
		let at = 0;
		for (let g = 0; g < count; g++) {
			view(offsets).setUint32(g * 4, at);
			if (!keep.has(g)) continue;
			const data = glyf.subarray(offset(g), offset(g + 1));
			outlines.set(data, at);
			at += (data.length + 3) & ~3;
			view(widths).setUint16(g * 4, hmtx.getUint16(Math.min(g, metrics - 1) * 4));
			view(widths).setInt16(
				g * 4 + 2,
				hmtx.getInt16(g < metrics ? g * 4 + 2 : metrics * 4 + (g - metrics) * 2)
			);
		}
		view(offsets).setUint32(count * 4, at);
		const newHead = head.slice();
		view(newHead).setUint32(8, 0);
		view(newHead).setInt16(50, 1);
		const newHhea = hhea.slice();
		view(newHhea).setUint16(34, count);
		const newMaxp = maxp.slice();
		view(newMaxp).setUint16(4, count);
		const out: [string, Uint8Array][] = [
			['head', newHead],
			['hhea', newHhea],
			['maxp', newMaxp],
			['hmtx', widths],
			['loca', offsets],
			['glyf', outlines]
		];
		// The programs of the hints.
		for (const tag of ['cvt ', 'fpgm', 'prep']) {
			const table = tables.get(tag);
			if (table) out.push([tag, table]);
		}
		return { file: assemble(out), subset: true };
	}

	return {
		name:
			readName(tables.get('name'))
				.replace(/[^A-Za-z0-9_-]/g, '')
				.slice(0, 63) || 'Font',
		bbox: [
			scale(h.getInt16(36)),
			scale(h.getInt16(38)),
			scale(h.getInt16(40)),
			scale(h.getInt16(42))
		],
		ascent,
		descent: scale(view(hhea).getInt16(6)),
		capHeight:
			os2 && os2.length >= 90 && view(os2).getUint16(0) >= 2
				? scale(view(os2).getInt16(88))
				: ascent,
		italicAngle: post && post.length >= 8 ? view(post).getInt32(4) / 65536 : 0,
		glyph(code) {
			let found = known.get(code);
			if (found === undefined) {
				found = cmap(code);
				if (found >= glyphs) found = 0;
				known.set(code, found);
			}
			return found;
		},
		advance: (g) => (hmtx.getUint16(Math.min(g, metrics - 1) * 4) * 1000) / unitsPerEm,
		subset
	};
}

/**
 * Reads a TrueType font for the PDF export. The document gets only the glyphs that it uses. Read a font
 * one time, and give the result to each export. It throws `PdfFontError`.
 */
export function pdfFont(files: Uint8Array | ArrayBuffer | PdfFontFiles): PdfFont {
	const given =
		files instanceof Uint8Array || files instanceof ArrayBuffer ? { regular: files } : files;
	const read = (input: Uint8Array | ArrayBuffer) => {
		try {
			return face(input);
		} catch (error) {
			// A read outside of a table.
			throw error instanceof RangeError ? damaged() : error;
		}
	};
	const optional = (input: Uint8Array | ArrayBuffer | undefined) => input && read(input);
	return {
		faces: [
			read(given.regular),
			optional(given.bold),
			optional(given.italic),
			optional(given.boldItalic)
		]
	};
}
