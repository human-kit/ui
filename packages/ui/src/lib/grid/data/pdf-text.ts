/**
 * The text of the PDF export: the standard fonts, the fonts of the application, and the glyphs of each
 * text. The widths are those of the public metrics of the standard fonts.
 */
import type { PdfFont, TtfFace } from './pdf-ttf.js';
import type { PdfPart } from './pdf-file.js';

// From code 32 to code 255 of WinAnsi, and 0 for a code without a character.
const REGULAR =
	'278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584 0 556 0 222 556 333 1000 556 556 333 1000 667 333 1000 0 611 0 0 222 222 333 333 350 556 1000 333 1000 500 333 944 0 500 667 278 333 556 556 556 556 260 556 333 737 370 556 584 333 737 333 400 584 333 333 333 556 537 278 333 333 365 556 834 834 834 611 667 667 667 667 667 667 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 500 556 556 556 556 278 278 278 278 556 556 556 556 556 556 556 584 611 556 556 556 556 500 556 500';
const BOLD =
	'278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584 0 556 0 278 556 500 1000 556 556 333 1000 667 333 1000 0 611 0 0 278 278 500 500 350 556 1000 333 1000 556 333 944 0 500 667 278 333 556 556 556 556 280 556 333 737 370 556 584 333 737 333 400 584 333 333 333 611 556 278 333 333 365 556 834 834 834 611 722 722 722 722 722 722 1000 722 667 667 667 667 278 278 278 278 722 722 778 778 778 778 778 584 778 722 722 722 722 667 667 611 556 556 556 556 556 556 889 556 556 556 556 556 278 278 278 278 611 611 611 611 611 611 611 584 611 611 611 611 611 556 611 556';

// The other characters that each reader has in the standard fonts: the name of each glyph, its character
// and its widths. The files of the standard fonts name more glyphs, but some readers do not draw them.
const NAMES =
	'dotlessi Lslash lslash caron breve dotaccent ring ogonek hungarumlaut fraction minus fi fl';
const CHARACTERS = '\u0131\u0141\u0142\u02c7\u02d8\u02d9\u02da\u02db\u02dd\u2044\u2212\ufb01\ufb02';
const REGULAR_EXTRA = '278 556 222 333 333 333 333 333 333 167 584 500 500';
const BOLD_EXTRA = '278 611 278 333 333 333 333 333 333 167 584 611 611';

// Each other Latin letter is a letter with a mark on it, both from the glyphs above. The mark of each
// combining character:
const MARKS: Record<string, string> = {
	'\u0300': '`',
	'\u0301': '´',
	'\u0302': 'ˆ',
	'\u0303': '˜',
	'\u0304': '¯', // Drawn with a hyphen, because the macron differs between readers.
	'\u0306': '˘',
	'\u0307': '˙',
	'\u0308': '¨',
	'\u030a': '˚',
	'\u030b': '˝',
	'\u030c': 'ˇ',
	'\u0323': '.',
	'\u0326': ',',
	'\u0327': '¸',
	'\u0328': '˛'
};
// Letters that Unicode does not take apart: the letter, the mark, and the position of the mark from the
// left and from the line, in thousandths of the size.
const STROKES: Record<string, [string, string, x: number, y: number]> = {
	Đ: ['Ð', '', 0, 0],
	đ: ['d', '-', 285, 345],
	Ħ: ['H', '–', 83, 330],
	ħ: ['h', '-', -55, 345],
	Ŧ: ['T', '-', 139, 30],
	ŧ: ['t', '-', -25, -40],
	Ŀ: ['L', '·', 270, 0],
	ŀ: ['l', '·', 130, 0]
};

// The characters of WinAnsi from 0x80 to 0x9F. A space is a code without a character.
const HIGH = '€ ‚ƒ„…†‡ˆ‰Š‹Œ Ž  ‘’“”•–—˜™š›œ žŸ';
const FIRST_EXTRA = 33;

/** Bold is 1, and italic is 2. */
export type Variant = 0 | 1 | 2 | 3;

export type PdfTextProblem = {
	character: string;
	codePoint: number;
	/**
	 * `'glyph'`: no font has the character, and the document shows `?`. `'shaping'`: the script needs the
	 * letters in other forms or in another order, and this export does not do that.
	 */
	reason: 'glyph' | 'shaping';
	/** The first text with the character. */
	text: string;
};

export class PdfTextError extends Error {
	override name = 'PdfTextError';
	constructor(readonly problem: PdfTextProblem) {
		const code = problem.codePoint.toString(16).toUpperCase().padStart(4, '0');
		super(
			problem.reason === 'glyph'
				? `No font of the document has U+${code} (${problem.character}). Give a font with it, or set onTextProblem`
				: `The script of U+${code} (${problem.character}) needs shaping, which this export does not do. Set onTextProblem to write it as it is`
		);
	}
}

type Tables = {
	widths: [Uint16Array, Uint16Array];
	codes: Map<number, { code: number; extra: boolean }>;
	extra: [number[], number[]];
	names: string[];
	characters: number[];
};
let tables: Tables | undefined;

/** Made on the first use, so that a bundle without exports does not run it. */
function standard(): Tables {
	if (tables) return tables;
	const numbers = (text: string) => text.split(' ').map(Number);
	const widths = [REGULAR, BOLD].map((text) => {
		const list = new Uint16Array(256);
		list.set(numbers(text), 32);
		return list;
	}) as [Uint16Array, Uint16Array];
	const codes: Tables['codes'] = new Map();
	for (let c = 32; c < 127; c++) codes.set(c, { code: c, extra: false });
	for (let c = 160; c < 256; c++) codes.set(c, { code: c, extra: false });
	for (let i = 0; i < HIGH.length; i++)
		if (HIGH[i] !== ' ') codes.set(HIGH.charCodeAt(i), { code: 128 + i, extra: false });
	const characters = Array.from(CHARACTERS, (c) => c.charCodeAt(0));
	characters.forEach((c, i) => codes.set(c, { code: FIRST_EXTRA + i, extra: true }));
	return (tables = {
		widths,
		codes,
		extra: [numbers(REGULAR_EXTRA), numbers(BOLD_EXTRA)],
		names: NAMES.split(' '),
		characters
	});
}

// Spaces of numbers and dates that the standard fonts do not have, and characters without a shape.
const CLEAN =
	// eslint-disable-next-line no-control-regex, no-misleading-character-class -- each one is alone.
	/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u00ad\u2000-\u200f\u2010\u2011\u2028-\u202f\u2060-\u2064\u2066-\u2069\ufe00-\ufe0f\ufeff]/g;

/** A text with composed letters and without characters that have no shape. `\n` ends a line. */
export function clean(text: string): string {
	// A fast test for the texts that need no change.
	if (!/[^\x20-\x7e\n]/.test(text)) return text;
	return text
		.normalize('NFC')
		.replace(/\r\n?/g, '\n')
		.replace(CLEAN, (c) => {
			const code = c.charCodeAt(0);
			if (code === 0x2028 || code === 0x2029) return '\n';
			if (code === 0x202f || code === 0x2007) return '\u00a0';
			if (code === 9 || (code >= 0x2000 && code <= 0x200a)) return ' ';
			return code === 0x2010 || code === 0x2011 ? '-' : '';
		});
}

// Right-to-left scripts, the scripts of India and of south-east Asia, and Mongolian.
const SHAPED =
	// eslint-disable-next-line no-misleading-character-class -- the ends of ranges, not characters.
	/[\u0590-\u08ff\u0900-\u0dff\u0f00-\u109f\u1780-\u18af\ufb1d-\ufdff\ufe70-\ufefe\u{10800}-\u{10fff}\u{11000}-\u{11fff}\u{1e800}-\u{1efff}]/u;

/** One font of the document. */
export type Slot = {
	/** The name in the resources of the pages. */
	resource: string;
	kind: 'standard' | 'extra' | 'ttf';
	variant: Variant;
	face?: TtfFace;
	/** The variant has no face of its own, so the text gets a line around it or a slant. */
	bold: boolean;
	italic: boolean;
	/** For a font of the application, the character of each glyph in use. */
	used: Map<number, number>;
};
type Single = { slot: Slot; code: number; width: number };
/** A letter and its mark, which the page draws one on the other. */
type Composed = { width: number; base: Single; mark?: Single; x: number; y: number };
type Glyph = Single | Composed;
/** A part of a line in one font. `draw` gives the operators of a part that is not one text. */
export type Run = { slot: Slot; operand: string; width: number; draw?: (size: number) => string };

const PLAIN = /^[\x20-\x7e]*$/;
const literal = (text: string) =>
	text.replace(/[\\()]|[^\x20-\x7e]/g, (c) => {
		const code = c.charCodeAt(0);
		return code < 127 && code > 31 ? `\\${c}` : `\\${code.toString(8).padStart(3, '0')}`;
	});
const hex4 = (n: number) => n.toString(16).padStart(4, '0');
/** UTF-16BE in hexadecimal. */
export function utf16(text: string): string {
	let out = '';
	for (let i = 0; i < text.length; i++) out += hex4(text.charCodeAt(i));
	return out;
}

export function fontBook(
	font: PdfFont | undefined,
	fallbacks: readonly PdfFont[],
	report: ((problem: PdfTextProblem) => void) | undefined
) {
	const { widths, codes, extra, names, characters } = standard();
	// `undefined` is the standard font.
	const chain: (PdfFont | undefined)[] = font
		? [font, ...fallbacks, undefined]
		: [undefined, ...fallbacks];
	const slots = new Map<string, Slot>();
	const glyphs: Map<number, Glyph | null>[] = [new Map(), new Map(), new Map(), new Map()];
	const reported = new Set<string>();

	function slot(key: string, make: () => Omit<Slot, 'resource' | 'used'>): Slot {
		let found = slots.get(key);
		if (!found)
			slots.set(key, (found = { ...make(), resource: `F${slots.size + 1}`, used: new Map() }));
		return found;
	}
	const standardSlot = (kind: 'standard' | 'extra', variant: Variant) =>
		slot(`${kind}${variant}`, () => ({ kind, variant, bold: false, italic: false }));

	function standardGlyph(code: number, variant: Variant): Single | null {
		const found = codes.get(code);
		if (!found) return null;
		const bold = variant & 1;
		return {
			slot: standardSlot(found.extra ? 'extra' : 'standard', variant),
			code: found.code,
			width: found.extra ? extra[bold][found.code - FIRST_EXTRA] : widths[bold][found.code]
		};
	}

	/** A Latin letter that the standard fonts make from a letter and a mark. */
	function compose(code: number, variant: Variant): Composed | null {
		const character = String.fromCodePoint(code);
		const single = (c: string) => standardGlyph(c.charCodeAt(0), variant)!;
		const stroke = STROKES[character];
		if (stroke) {
			const [letter, sign, x, y] = stroke;
			const base = single(letter);
			return { width: base.width, base, mark: sign ? single(sign) : undefined, x, y };
		}
		const [letter, combining, more] = character.normalize('NFD');
		if (more !== undefined || !/[A-Za-z]/.test(letter) || !MARKS[combining]) return null;
		const upper = letter !== letter.toLowerCase();
		let sign = MARKS[combining];
		// A mark over `i` takes the place of its dot.
		const base = single(letter === 'i' && !'¸˛,.'.includes(sign) ? 'ı' : letter);
		let width = base.width;
		let y = upper || 'bdfhklt'.includes(letter) ? 195 : letter === 'j' ? 100 : 0;
		let x: number | undefined;
		// The languages that have these letters write the mark as a comma.
		if (sign === '¸' && 'GKLNRgklnr'.includes(letter)) sign = ',';
		if (sign === 'ˇ' && 'dltL'.includes(letter)) {
			sign = '’';
			y = 0;
			x = letter === 'L' ? width * 0.5 : width - (letter === 't' ? 75 : 45);
			width += letter === 'd' ? 85 : letter === 'l' ? 75 : letter === 't' ? 40 : 0;
		} else if (sign === ',' && letter === 'g') {
			sign = '‘';
			y = 150;
		} else if (sign === '¯') {
			sign = '-';
			y += 370;
		} else if (sign === ',') y = -215;
		else if (sign === '.') y = -200;
		else if (sign === '¸' || sign === '˛') y = 0;
		const mark = single(sign);
		x ??= (base.width - mark.width) / 2;
		if (sign === '˛' && 'aAuU'.includes(letter)) x = base.width - mark.width;
		else if (sign === '˛' && 'eE'.includes(letter)) x += 40;
		// The letters of an italic face lean, so a mark that is higher goes to the right.
		if (variant & 2) x += y * 0.21;
		return { width, base, mark, x, y };
	}

	function find(code: number, variant: Variant): Glyph | null {
		for (let i = 0; i < chain.length; i++) {
			const family = chain[i];
			if (!family) {
				const found = standardGlyph(code, variant);
				if (found) return found;
				continue;
			}
			const own = family.faces[variant];
			const bold = !own && variant & 1 ? family.faces[1] : undefined;
			const face = own ?? bold ?? family.faces[0];
			const id = face.glyph(code);
			if (!id) continue;
			const to = slot(`${i}/${variant}`, () => ({
				kind: 'ttf',
				variant,
				face,
				bold: !own && !bold && (variant & 1) > 0,
				italic: !own && (variant & 2) > 0
			}));
			return { slot: to, code: id, width: face.advance(id) };
		}
		return compose(code, variant);
	}

	function glyph(code: number, variant: Variant): Glyph | null {
		let found = glyphs[variant].get(code);
		if (found === undefined) glyphs[variant].set(code, (found = find(code, variant)));
		return found;
	}

	function problem(code: number, reason: PdfTextProblem['reason'], text: string) {
		const key = `${reason}${code}`;
		if (reported.has(key)) return;
		reported.add(key);
		const found = { character: String.fromCodePoint(code), codePoint: code, reason, text };
		if (!report) throw new PdfTextError(found);
		report(found);
	}

	/** The width of a character in thousandths of the size of the text. */
	function advance(code: number, variant: Variant): number {
		return glyph(code, variant)?.width ?? widths[variant & 1][63];
	}

	function width(text: string, variant: Variant): number {
		let sum = 0;
		if (!font && PLAIN.test(text)) {
			const list = widths[variant & 1];
			for (let i = 0; i < text.length; i++) sum += list[text.charCodeAt(i)];
			return sum;
		}
		for (let i = 0; i < text.length; i++) {
			const code = text.codePointAt(i)!;
			if (code > 0xffff) i++;
			sum += advance(code, variant);
		}
		return sum;
	}

	/** The operators of a letter with a mark, which a copy of the text reads as one character. */
	function composed({ width, base, mark, x, y }: Composed, code: number): Run {
		const operand = (g: Single) => `(${literal(String.fromCharCode(g.code))})`;
		return {
			slot: base.slot,
			operand: '',
			width,
			draw(size) {
				const font = (g: Single) => `/${g.slot.resource} ${size} Tf`;
				let out = `/Span <</ActualText <feff${utf16(String.fromCodePoint(code))}>>> BDC ${font(base)} `;
				if (!mark) return `${out}[${operand(base)} ${base.width - width}] TJ EMC`;
				out += `[${operand(base)} ${base.width - x}] TJ ${Math.round(y * size) / 1000} Ts `;
				return `${out}${font(mark)} [${operand(mark)} ${x + mark.width - width}] TJ 0 Ts EMC`;
			}
		};
	}

	/** The text as parts of one font each. `lost` tells that a part shows `?`. */
	function runs(text: string, variant: Variant): { runs: Run[]; lost: boolean } {
		if (!font && PLAIN.test(text)) {
			const to = standardSlot('standard', variant);
			return {
				runs: [{ slot: to, operand: `(${literal(text)})`, width: width(text, variant) }],
				lost: false
			};
		}
		const out: Run[] = [];
		let lost = false;
		let current: Slot | undefined;
		let buffer = '';
		let sum = 0;
		const end = () => {
			if (!current) return;
			const operand = current.kind === 'ttf' ? `<${buffer}>` : `(${literal(buffer)})`;
			out.push({ slot: current, operand, width: sum });
			buffer = '';
			sum = 0;
		};
		for (let i = 0; i < text.length; i++) {
			const code = text.codePointAt(i)!;
			if (code > 0xffff) i++;
			let found = glyph(code, variant);
			if (!found) {
				problem(code, 'glyph', text);
				lost = true;
				found = glyph(63, variant)!;
			} else if (code >= 0x590 && SHAPED.test(String.fromCodePoint(code))) {
				problem(code, 'shaping', text);
			}
			if ('base' in found) {
				end();
				current = undefined;
				out.push(composed(found, code));
				continue;
			}
			if (found.slot !== current) {
				end();
				current = found.slot;
			}
			if (current.kind === 'ttf') {
				buffer += hex4(found.code);
				if (!current.used.has(found.code)) current.used.set(found.code, code);
			} else buffer += String.fromCharCode(found.code);
			sum += found.width;
		}
		end();
		return { runs: out, lost };
	}

	/** The objects of the fonts in use. `resources` gets the entries of the font dictionary. */
	function* parts(alloc: () => number, resources: string[]): Iterable<PdfPart> {
		for (const used of slots.values()) {
			// A font that only gave widths is not on a page.
			if (used.kind === 'ttf' && !used.used.size) continue;
			const id = alloc();
			resources.push(`/${used.resource} ${id} 0 R`);
			if (used.kind === 'ttf') yield* embedded(id, used, alloc);
			else yield* simple(id, used, alloc);
		}
	}

	function* simple(id: number, used: Slot, alloc: () => number): Iterable<PdfPart> {
		const bold = used.variant & 1;
		const italic = used.variant & 2;
		const style = bold && italic ? '-BoldOblique' : bold ? '-Bold' : italic ? '-Oblique' : '';
		const name = `Helvetica${style}`;
		const descriptor = alloc();
		yield {
			id: descriptor,
			body: `<< /Type /FontDescriptor /FontName /${name} /Flags ${italic ? 96 : 32} /FontBBox [-170 -228 1003 962] /ItalicAngle ${italic ? -12 : 0} /Ascent 718 /Descent -207 /CapHeight 718 /StemV ${bold ? 140 : 88} >>`
		};
		const head = `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /FontDescriptor ${descriptor} 0 R`;
		if (used.kind === 'standard') {
			const list = Array.from(widths[bold].subarray(32)).join(' ');
			yield {
				id,
				body: `${head} /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths [${list}] >>`
			};
			return;
		}
		const map = alloc();
		const last = FIRST_EXTRA + names.length - 1;
		yield {
			id,
			body: `${head} /Encoding << /Type /Encoding /Differences [${FIRST_EXTRA} ${names.map((n) => `/${n}`).join(' ')}] >> /FirstChar ${FIRST_EXTRA} /LastChar ${last} /Widths [${extra[bold].join(' ')}] /ToUnicode ${map} 0 R >>`
		};
		yield {
			id: map,
			dict: '',
			data: unicodeMap(
				characters.map((c, i) => [FIRST_EXTRA + i, c]),
				2
			)
		};
	}

	function* embedded(id: number, used: Slot, alloc: () => number): Iterable<PdfPart> {
		const face = used.face!;
		const list = [...used.used.keys()].sort((a, b) => a - b);
		const { file, subset } = face.subset(list);
		// A subset has a tag of 6 letters before its name.
		let hash = 2166136261;
		for (const g of list) hash = Math.imul(hash ^ g, 16777619) >>> 0;
		let tag = '';
		for (let i = 0; i < 6; i++, hash = Math.floor(hash / 26))
			tag += String.fromCharCode(65 + (hash % 26));
		const name = subset ? `${tag}+${face.name}` : face.name;
		const [descendant, descriptor, data, map] = [alloc(), alloc(), alloc(), alloc()];
		yield {
			id,
			body: `<< /Type /Font /Subtype /Type0 /BaseFont /${name} /Encoding /Identity-H /DescendantFonts [${descendant} 0 R] /ToUnicode ${map} 0 R >>`
		};
		const sizes = list.map((g) => `${g} [${Math.round(face.advance(g))}]`).join(' ');
		yield {
			id: descendant,
			body: `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /DW 1000 /W [${sizes}] /CIDToGIDMap /Identity >>`
		};
		yield {
			id: descriptor,
			body: `<< /Type /FontDescriptor /FontName /${name} /Flags 4 /FontBBox [${face.bbox.join(' ')}] /ItalicAngle ${face.italicAngle} /Ascent ${face.ascent} /Descent ${face.descent} /CapHeight ${face.capHeight} /StemV 80 /FontFile2 ${data} 0 R >>`
		};
		yield { id: data, dict: `/Length1 ${file.length}`, data: file };
		yield {
			id: map,
			dict: '',
			data: unicodeMap(
				list.map((g) => [g, used.used.get(g)!]),
				4
			)
		};
	}

	return { advance, width, runs, parts };
}

export type FontBook = ReturnType<typeof fontBook>;

/** The table from the codes of a font to Unicode, so that a reader can copy and search the text. */
function unicodeMap(entries: [code: number, character: number][], digits: 2 | 4): string {
	const code = (n: number) => `<${n.toString(16).padStart(digits, '0')}>`;
	const blocks: string[] = [];
	for (let i = 0; i < entries.length; i += 100) {
		const block = entries.slice(i, i + 100);
		const lines = block.map(([from, to]) => `${code(from)} <${utf16(String.fromCodePoint(to))}>`);
		blocks.push(`${block.length} beginbfchar\n${lines.join('\n')}\nendbfchar\n`);
	}
	return `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n${code(0)} ${code(digits === 2 ? 0xff : 0xffff)}\nendcodespacerange\n${blocks.join('')}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
}
