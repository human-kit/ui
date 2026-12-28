import type { IsoDate } from './types.js';

const NON_ASCII = /[\u0080-\uffff]/;
const ACCENTS = /[\u0300-\u036f]/g;
const ISO =
	/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}(?::\d{2}(?::\d{2}(?:\.\d+)?)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

export type FoldOptions = { caseSensitive?: boolean; accentSensitive?: boolean };

/** Returns the function that makes two texts equal when only case or accents differ. */
export function folder({ caseSensitive, accentSensitive }: FoldOptions = {}): (
	s: string
) => string {
	const lower = (s: string) => (caseSensitive ? s : s.toLowerCase());
	// A column usually repeats its texts, and the removal of accents is the slow part.
	const known = new Map<string, string>();
	return (s) => {
		if (accentSensitive || !NON_ASCII.test(s)) return lower(s);
		let found = known.get(s);
		if (found === undefined) {
			found = lower(s.normalize('NFD').replace(ACCENTS, '').normalize('NFC'));
			if (known.size < 10000) known.set(s, found);
		}
		return found;
	};
}

/** `true` for a text such as `2024-03-05` or `2024-03-05T10:30:00Z`. */
export function isIsoDate(text: string): text is IsoDate {
	return ISO.test(text);
}

/** `yyyymmdd` as a number, or `NaN` when the text does not start with a date. */
export function isoDay(s: string): number {
	if (s.charCodeAt(4) !== 45 || s.charCodeAt(7) !== 45) return NaN;
	const y = digits(s, 0, 4);
	const m = digits(s, 5, 7);
	const d = digits(s, 8, 10);
	return y * 10000 + m * 100 + d;
}
function digits(s: string, from: number, to: number): number {
	let n = 0;
	for (let i = from; i < to; i++) {
		const c = s.charCodeAt(i) - 48;
		if (!(c >= 0 && c <= 9)) return NaN;
		n = n * 10 + c;
	}
	return n;
}

export function dateDay(d: Date, utc: boolean): number {
	return utc
		? d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()
		: d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

/** The instant of an ISO text. A date without a time is midnight in the time zone of the option. */
export function isoTime(s: string, utc: boolean): number {
	if (!utc && s.length === 10) {
		const day = isoDay(s);
		return new Date(
			Math.floor(day / 10000),
			(Math.floor(day / 100) % 100) - 1,
			day % 100
		).getTime();
	}
	return Date.parse(s);
}

/** No value: `null`, `undefined`, `''`, `NaN`, a date that is not valid, or an empty list. */
export function isBlank(v: unknown): boolean {
	if (v === null || v === undefined || v === '' || v !== v) return true;
	if (v instanceof Date) return Number.isNaN(v.getTime());
	return Array.isArray(v) && v.length === 0;
}

let collator: Intl.Collator | undefined;
/** Text order of the locale of the machine. `item2` comes before `item10`. */
export function defaultCollator(): Intl.Collator {
	return (collator ??= new Intl.Collator(undefined, { numeric: true }));
}

/** Order of two values that are not blank. */
export function compareValues(a: unknown, b: unknown, text = defaultCollator()): number {
	if (typeof a === 'string' && typeof b === 'string') return text.compare(a, b);
	const x = a instanceof Date ? a.getTime() : (a as number);
	const y = b instanceof Date ? b.getTime() : (b as number);
	return x < y ? -1 : x > y ? 1 : 0;
}

/** The value of a field of a row. */
export function read(row: unknown, field: string): unknown {
	return (row as Record<string, unknown> | null | undefined)?.[field];
}

/** The fields of the rows that can show as text: each field whose first value is not an object. */
export function scalarFields(items: readonly unknown[]): string[] {
	const found = new Map<string, boolean>();
	for (const row of items) {
		for (const field in row as object) {
			if (found.get(field) !== undefined) continue;
			const v = read(row, field);
			if (v === null || v === undefined) continue;
			found.set(field, typeof v !== 'object' || v instanceof Date);
		}
	}
	return [...found].filter(([, scalar]) => scalar).map(([field]) => field);
}
