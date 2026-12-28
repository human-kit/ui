/**
 * The format of a spreadsheet from the texts that a grid shows. A column has its own `format` function,
 * and a spreadsheet needs a code such as `#,##0.00`. So the code comes from a sample of values and texts.
 * The value stays a number or a date, and it looks as in the grid.
 */

export type NumberSample = { value: number; text: string };

type Shape = {
	decimals: number;
	grouped: boolean;
	prefix: string;
	suffix: string;
	scale: number;
	parens: boolean;
};

const clean = (text: string) =>
	text
		.replace(/[\u00a0\u202f\u2009]/g, ' ')
		.replace(/\u2212/g, '-')
		.replace(/[\u200e\u200f\u061c]/g, '')
		.trim();

function shapeOf({ value, text }: NumberSample): Shape | null {
	const t = clean(text);
	const found = /\d(?:[\d.,' ]*\d)?/.exec(t);
	if (!found) return null;
	const token = found[0];
	let before = t.slice(0, found.index);
	let after = t.slice(found.index + token.length);
	if (/\d/.test(after)) return null;
	const parens = before.includes('(') && after.includes(')');
	if (value < 0) {
		if (!parens && !/-/.test(before + after)) return null;
		before = before.replace(/[-(]/, '');
		after = after.replace(/[-)]/, '');
	}
	// Only a symbol or a short unit can go with a number.
	if (before.trim().length > 6 || after.trim().length > 6) return null;
	const percent = (before + after).includes('%');
	for (const decimal of ['.', ',']) {
		const parts = token.split(decimal);
		if (parts.length > 2) continue;
		const [whole, fraction = ''] = parts;
		if (/\D/.test(fraction)) continue;
		const grouped = /\D/.test(whole);
		if (grouped && !/^\d{1,3}(?:([.,' ])\d{2,3})(?:\1\d{2,3})*$/.test(whole)) continue;
		const read = Number(whole.replace(/\D/g, '') + (fraction && `.${fraction}`));
		for (const scale of percent ? [100, 1] : [1]) {
			if (Math.abs(Math.abs(value) * scale - read) <= 0.5 * 10 ** -fraction.length + 1e-9)
				return {
					decimals: fraction.length,
					grouped,
					prefix: before.replace(/^\s+/, ''),
					suffix: after.replace(/\s+$/, ''),
					scale,
					parens
				};
		}
	}
	return null;
}

const literal = (text: string) =>
	text ? (text.trim() ? `"${text.replaceAll('"', '')}"` : ' ') : '';

/** The code of a column of numbers, or `null` when the texts are not numbers with a symbol. */
export function numberCode(samples: readonly NumberSample[]): string | null {
	let first: Shape | undefined;
	let decimals = 0;
	let grouped = false;
	let parens = false;
	for (const sample of samples) {
		const shape = shapeOf(sample);
		if (!shape) return null;
		if (!first) first = shape;
		else if (
			first.scale !== shape.scale ||
			first.prefix !== shape.prefix ||
			first.suffix !== shape.suffix
		)
			return null;
		decimals = Math.max(decimals, shape.decimals);
		grouped ||= shape.grouped;
		parens ||= shape.parens;
	}
	if (!first) return null;
	// Without a large number in the sample, a separator of thousands does no harm.
	grouped ||= samples.every((s) => Math.abs(s.value) * first.scale < 1000);
	let code = (grouped ? '#,##0' : '0') + (decimals ? `.${'0'.repeat(decimals)}` : '');
	const { prefix, suffix, scale } = first;
	if (scale === 100 && suffix.trim() === '%' && !prefix.trim())
		code += `${literal(suffix.slice(0, -1))}%`;
	else if (scale === 100) return null;
	else code = literal(prefix) + code + literal(suffix);
	return parens ? `${code};(${code})` : code;
}

export type DateParts = { y: number; m: number; d: number; h: number; min: number; s: number };
export type DateSample = { parts: DateParts; text: string };

/** `y`, `m`, `d`, `h`, `n` for minutes and `s`. */
type Field = 'y' | 'm' | 'd' | 'h' | 'n' | 's';
type Piece =
	{ fields: Set<Field>; size: number; short: boolean; long: boolean } | { literal: string };

function monthNames(locale: string | undefined): Map<string, boolean> {
	const names = new Map<string, boolean>();
	for (const style of ['short', 'long'] as const) {
		const format = new Intl.DateTimeFormat(locale, { month: style, timeZone: 'UTC' });
		for (let m = 0; m < 12; m++) {
			const name = format
				.format(Date.UTC(2001, m, 15))
				.toLowerCase()
				.replace(/\.$/, '');
			// The short name of May is also its long name.
			names.set(`${m + 1} ${name}`, style === 'long');
		}
	}
	return names;
}

function piecesOf({ parts, text }: DateSample, months: Map<string, boolean>): Piece[] | null {
	const out: Piece[] = [];
	const tokens = clean(text).match(/\d+|\p{L}+\.?|[^\p{L}\d]+/gu) ?? [];
	for (const token of tokens) {
		if (/^\d/.test(token)) {
			const n = Number(token),
				size = token.length;
			const fields = new Set<Field>();
			if ((size === 4 && n === parts.y) || (size === 2 && n === parts.y % 100)) fields.add('y');
			if (size <= 2) {
				if (n === parts.d) fields.add('d');
				if (n === parts.m) fields.add('m');
				if (n === parts.h) fields.add('h');
				if (size === 2 && n === parts.min) fields.add('n');
				if (size === 2 && n === parts.s) fields.add('s');
			}
			if (!fields.size) return null;
			out.push({ fields, size, short: size === 1, long: false });
		} else if (/^\p{L}/u.test(token)) {
			const word = token.toLowerCase().replace(/\.$/, '');
			const long = months.get(`${parts.m} ${word}`);
			if (long !== undefined)
				out.push({ fields: new Set<Field>(['m']), size: 3, short: false, long });
			// A short word between the parts, such as `de`.
			else if (word.length <= 3 && !/^[ap]\.?m?$/.test(word)) out.push({ literal: `"${token}"` });
			else return null;
		} else
			out.push({
				literal: /^[-/.,: ]+$/.test(token) ? token : `"${token.replaceAll('"', '')}"`
			});
	}
	return out;
}

/**
 * The code of a column of dates, or `null` when the texts are not dates of days, months, years and times.
 * Two samples or more tell a day from a month.
 */
export function dateCode(
	samples: readonly DateSample[],
	locale: string | undefined
): string | null {
	const months = monthNames(locale);
	let pieces: Piece[] | null = null;
	for (const sample of samples) {
		const next: Piece[] | null = piecesOf(sample, months);
		if (!next) return null;
		if (!pieces) {
			pieces = next;
			continue;
		}
		if (pieces.length !== next.length) return null;
		for (let i = 0; i < next.length; i++) {
			const a: Piece = pieces[i],
				b: Piece = next[i];
			if ('literal' in a || 'literal' in b) {
				if (!('literal' in a && 'literal' in b)) return null;
				continue;
			}
			for (const field of a.fields) if (!b.fields.has(field)) a.fields.delete(field);
			if (!a.fields.size) return null;
			a.short ||= b.short;
			a.long ||= b.long;
			a.size = Math.max(a.size, b.size);
		}
	}
	if (!pieces) return null;
	// The order of the locale decides, when the samples cannot.
	const order = new Intl.DateTimeFormat(locale)
		.formatToParts(new Date(2001, 1, 3))
		.map((p) => p.type[0])
		.filter((t): t is 'd' | 'm' | 'y' => t === 'd' || t === 'm' || t === 'y');
	const used = new Set<Field>();
	let code = '';
	for (const piece of pieces) {
		if ('literal' in piece) {
			code += piece.literal;
			continue;
		}
		const free = [...piece.fields].filter((f) => !used.has(f));
		const field =
			(used.has('h') && free.includes('n') ? 'n' : undefined) ??
			order.find((f) => free.includes(f)) ??
			free[0];
		if (!field) return null;
		used.add(field);
		if (field === 'y') code += piece.size === 4 ? 'yyyy' : 'yy';
		else if (field === 'n') code += 'mm';
		else if (field === 's') code += 'ss';
		else if (piece.size === 3) code += piece.long ? 'mmmm' : 'mmm';
		else code += piece.short ? field : field + field;
	}
	return code;
}
