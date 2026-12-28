/**
 * The values of formulas, their conversions and the built-in functions. `formula.ts` has the sheet, and
 * `formula-parse.ts` has the text of a formula.
 */
import { isoDay, isoTime } from './values.js';

export type FormulaErrorCode =
	'#DIV/0!' | '#REF!' | '#NAME?' | '#VALUE!' | '#CIRC!' | '#NUM!' | '#N/A';

/** The result of a formula that failed. `toString` gives the code, so a cell can show it as it is. */
export class FormulaError {
	constructor(readonly code: FormulaErrorCode) {}
	toString(): string {
		return this.code;
	}
}

/** The result of a formula. `null` is a blank cell. */
export type FormulaValue = number | string | boolean | Date | FormulaError | null;

export function isFormulaError(value: unknown): value is FormulaError {
	return value instanceof FormulaError;
}

// One object for each code, so that equal errors are the same value.
let errors: Map<FormulaErrorCode, FormulaError> | undefined;
export function formulaError(code: FormulaErrorCode): FormulaError {
	errors ??= new Map();
	let found = errors.get(code);
	if (!found) errors.set(code, (found = new FormulaError(code)));
	return found;
}
const VALUE = () => formulaError('#VALUE!');
const REF = () => formulaError('#REF!');
const NUM = () => formulaError('#NUM!');
const DIV = () => formulaError('#DIV/0!');
const NA = () => formulaError('#N/A');

/** The longest text of a cell, as in a spreadsheet. */
export const MAX_TEXT = 32767;

export type Environment = { utc: boolean; now: Date };

/** A rectangle of cells that a function reads. It has no copy of the values. */
export class Span {
	constructor(
		readonly height: number,
		readonly width: number,
		readonly at: (row: number, column: number) => FormulaValue,
		/** The same text for the same cells. */
		readonly name: string,
		private readonly cache: Map<string, unknown>
	) {}
	/** A value that each reader of these cells shares until the next recalculation. */
	memo<T>(what: string, make: () => T): T {
		// A small range costs less to read than to keep.
		if (this.height * this.width <= 16) return make();
		const key = `${this.name}|${what}`;
		let found = this.cache.get(key) as T | undefined;
		if (found === undefined) this.cache.set(key, (found = make()));
		return found;
	}
	/** Some of the cells, with a cache of their own. */
	part(
		what: string,
		height: number,
		width: number,
		at: (row: number, column: number) => FormulaValue
	): Span {
		return new Span(height, width, at, `${this.name}/${what}`, this.cache);
	}
}

export type Argument = FormulaValue | Span;

export type FormulaFunction = {
	readonly min: number;
	readonly max: number;
	/** The function reads ranges. Without it, the arguments are single values. */
	readonly ranges?: boolean;
	readonly call?: (args: Argument[], env: Environment) => FormulaValue;
	/** The function selects which arguments it calculates. */
	readonly lazy?: (args: (() => Argument)[], env: Environment) => FormulaValue;
	/** The kinds of the arguments, for the help of an editor. */
	readonly kinds?: readonly string[];
};

const DAY = 86400000;
const EPOCH = Date.UTC(1899, 11, 30);

export function serialOf(date: Date, utc: boolean): number {
	const offset = utc ? 0 : date.getTimezoneOffset() * 60000;
	return (date.getTime() - offset - EPOCH) / DAY;
}

function dateFrom(y: number, m: number, d: number, ms: number, utc: boolean): Date | FormulaError {
	const date = new Date(0);
	if (utc) {
		date.setUTCFullYear(y, m, d);
		date.setUTCHours(0, 0, 0, ms);
	} else {
		date.setFullYear(y, m, d);
		date.setHours(0, 0, 0, ms);
	}
	const year = utc ? date.getUTCFullYear() : date.getFullYear();
	return year >= 1899 && year <= 9999 ? date : NUM();
}

export function dateOfSerial(serial: number, utc: boolean): Date | FormulaError {
	const days = Math.floor(serial);
	return dateFrom(1899, 11, 30 + days, Math.round((serial - days) * DAY), utc);
}

const NUMERIC = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)(e[+-]?\d+)?%?\s*$/i;

export function toNumber(v: FormulaValue, env: Environment): number | FormulaError {
	if (typeof v === 'number') return v;
	if (v === null) return 0;
	if (typeof v === 'boolean') return v ? 1 : 0;
	if (v instanceof FormulaError) return v;
	if (v instanceof Date) return serialOf(v, env.utc);
	if (!NUMERIC.test(v)) return VALUE();
	return v.includes('%') ? parseFloat(v) / 100 : Number(v);
}

export function toText(v: FormulaValue, env: Environment): string | FormulaError {
	if (typeof v === 'string') return v;
	if (v === null) return '';
	if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
	// A spreadsheet shows 15 digits.
	if (typeof v === 'number') return String(Number(v.toPrecision(15)));
	if (v instanceof FormulaError) return v;
	const s = serialOf(v, env.utc);
	const text = new Date(EPOCH + Math.round(s * DAY)).toISOString();
	return s % 1 ? text.slice(0, 19).replace('T', ' ') : text.slice(0, 10);
}

export function toBoolean(v: FormulaValue): boolean | FormulaError {
	if (typeof v === 'boolean') return v;
	if (typeof v === 'number') return v !== 0;
	if (v === null) return false;
	if (v instanceof FormulaError) return v;
	if (typeof v === 'string') {
		const s = v.toUpperCase();
		if (s === 'TRUE') return true;
		if (s === 'FALSE') return false;
	}
	return VALUE();
}

function toDate(v: FormulaValue, env: Environment): Date | FormulaError {
	if (v instanceof Date) return v;
	if (typeof v === 'string' && isoDay(v) === isoDay(v)) {
		const time = isoTime(v, env.utc);
		if (time === time) return new Date(time);
	}
	const n = toNumber(v, env);
	return n instanceof FormulaError ? n : dateOfSerial(n, env.utc);
}

export function textResult(text: string): FormulaValue {
	return text.length > MAX_TEXT ? VALUE() : text;
}

/** The key of a value for equality. Text ignores case, as in a spreadsheet. */
function keyOf(v: FormulaValue, env: Environment): string {
	if (typeof v === 'number') return `n${v}`;
	if (typeof v === 'string') return `s${v.toLowerCase()}`;
	if (typeof v === 'boolean') return `b${v}`;
	if (v instanceof Date) return `n${serialOf(v, env.utc)}`;
	return v === null ? 'z' : `e${v.code}`;
}

/**
 * Order of two values: numbers and dates, then texts, then booleans. A blank value takes the zero of the
 * other side.
 */
export function compare(a: FormulaValue, b: FormulaValue, env: Environment): number {
	if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
	if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
	if (a instanceof Date) a = serialOf(a, env.utc);
	if (b instanceof Date) b = serialOf(b, env.utc);
	const rank = (v: FormulaValue) => (typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
	const by = rank(a) - rank(b);
	if (by) return by;
	const x = typeof a === 'string' ? a.toLowerCase() : Number(a);
	const y = typeof b === 'string' ? b.toLowerCase() : Number(b);
	return x < y ? -1 : x > y ? 1 : 0;
}

/** `*` is any text, `?` is one character and `~` makes the next one literal. No regular expression. */
function glob(pattern: string, text: string): boolean {
	let p = 0;
	let t = 0;
	let star = -1;
	let back = 0;
	while (t < text.length) {
		const literal = pattern[p] === '~' && p + 1 < pattern.length;
		const c = pattern[literal ? p + 1 : p];
		if (!literal && c === '*') {
			star = p++;
			back = t;
		} else if (p < pattern.length && (c === text[t] || (!literal && c === '?'))) {
			p += literal ? 2 : 1;
			t++;
		} else if (star >= 0) {
			p = star + 1;
			t = ++back;
		} else return false;
	}
	while (pattern[p] === '*') p++;
	return p === pattern.length;
}

type Criteria = {
	/** The keys of the equal values, when the test is only equality. */
	keys?: string[];
	test: (v: FormulaValue) => boolean;
};

function criteria(given: FormulaValue, env: Environment): Criteria {
	const match = typeof given === 'string' ? /^(<>|<=|>=|=|<|>)?([\s\S]*)$/.exec(given) : null;
	const op = match?.[1] ?? '=';
	const raw = match ? match[2] : given;
	const number = typeof raw === 'string' && NUMERIC.test(raw) ? toNumber(raw, env) : undefined;
	const value = typeof number === 'number' ? number : raw;
	if (op === '=' || op === '<>') {
		let equal: (v: FormulaValue) => boolean;
		let keys: string[] | undefined;
		if (value === '') equal = (v) => v === null || v === '';
		else if (typeof value === 'string' && /[*?~]/.test(value)) {
			const pattern = value.toLowerCase();
			equal = (v) => typeof v === 'string' && glob(pattern, v.toLowerCase());
		} else {
			keys = [keyOf(value, env)];
			if (typeof number === 'number') keys.push(keyOf(raw, env));
			equal = (v) => keys!.includes(keyOf(v, env));
		}
		return op === '=' ? { keys, test: equal } : { test: (v) => !equal(v) };
	}
	const numeric = typeof value === 'number' || value instanceof Date;
	const ok = (sign: number) =>
		op === '<' ? sign < 0 : op === '<=' ? sign <= 0 : op === '>' ? sign > 0 : sign >= 0;
	return {
		test: (v) =>
			(numeric ? typeof v === 'number' || v instanceof Date : typeof v === 'string') &&
			ok(compare(v, value, env))
	};
}

type Stats = {
	sum: number;
	count: number;
	min: number;
	max: number;
	/** Cells that are not blank. */
	filled: number;
	error: FormulaError | null;
};

function add(stats: Stats, v: number): void {
	stats.sum += v;
	stats.count++;
	if (v < stats.min) stats.min = v;
	if (v > stats.max) stats.max = v;
}

function scan(span: Span, env: Environment): Stats {
	const stats: Stats = { sum: 0, count: 0, min: Infinity, max: -Infinity, filled: 0, error: null };
	for (let r = 0; r < span.height; r++) {
		for (let c = 0; c < span.width; c++) {
			const v = span.at(r, c);
			if (v === null || v === '') continue;
			stats.filled++;
			if (typeof v === 'number') add(stats, v);
			else if (v instanceof Date) add(stats, serialOf(v, env.utc));
			else if (v instanceof FormulaError) stats.error ??= v;
		}
	}
	return stats;
}

/** The statistics of all arguments. A range counts only numbers and dates, and a value is converted. */
function statsOf(args: Argument[], env: Environment): Stats {
	const out: Stats = { sum: 0, count: 0, min: Infinity, max: -Infinity, filled: 0, error: null };
	for (const arg of args) {
		if (arg instanceof Span) {
			const s = arg.memo('stats', () => scan(arg, env));
			out.sum += s.sum;
			out.count += s.count;
			out.filled += s.filled;
			if (s.min < out.min) out.min = s.min;
			if (s.max > out.max) out.max = s.max;
			out.error ??= s.error;
		} else if (arg !== null) {
			out.filled++;
			const n = toNumber(arg, env);
			if (n instanceof FormulaError) out.error ??= n;
			else add(out, n);
		}
	}
	return out;
}

/** The numbers of all arguments, or the first error. */
function numbersOf(args: Argument[], env: Environment): number[] | FormulaError {
	const out: number[] = [];
	for (const arg of args) {
		if (arg instanceof Span) {
			for (let r = 0; r < arg.height; r++) {
				for (let c = 0; c < arg.width; c++) {
					const v = arg.at(r, c);
					if (typeof v === 'number') out.push(v);
					else if (v instanceof Date) out.push(serialOf(v, env.utc));
					else if (v instanceof FormulaError) return v;
				}
			}
		} else if (arg !== null) {
			const n = toNumber(arg, env);
			if (n instanceof FormulaError) return n;
			out.push(n);
		}
	}
	return out;
}

function sorted(args: Argument, env: Environment): number[] | FormulaError {
	const make = () => {
		const list = numbersOf([args], env);
		return list instanceof FormulaError ? list : list.sort((a, b) => a - b);
	};
	return args instanceof Span ? args.memo('sorted', make) : make();
}

function variance(args: Argument[], env: Environment, sample: boolean): number | FormulaError {
	const list = numbersOf(args, env);
	if (list instanceof FormulaError) return list;
	const n = list.length;
	if (n < (sample ? 2 : 1)) return DIV();
	const mean = list.reduce((a, b) => a + b, 0) / n;
	return list.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (n - (sample ? 1 : 0));
}

function cellsOf(arg: Argument): Span {
	return arg instanceof Span ? arg : new Span(1, 1, () => arg, '', new Map());
}

/** The value of a single argument. A range of more than one cell is an error. */
export function single(arg: Argument): FormulaValue {
	if (!(arg instanceof Span)) return arg;
	return arg.height === 1 && arg.width === 1 ? arg.at(0, 0) : VALUE();
}

const spanLength = (span: Span) => span.height * span.width;
const item = (span: Span, i: number) => span.at(Math.floor(i / span.width), i % span.width);

/** The position of the first equal value in a list of one line or one column. */
function exact(list: Span, value: FormulaValue, env: Environment): number {
	const index = list.memo('index', () => {
		const out = new Map<string, number>();
		for (let i = 0, n = spanLength(list); i < n; i++) {
			const key = keyOf(item(list, i), env);
			if (!out.has(key)) out.set(key, i);
		}
		return out;
	});
	return index.get(keyOf(value, env)) ?? -1;
}

/** The last value that is not after `value`, in a list in ascending order. `direction` -1 reverses it. */
function nearest(
	length: number,
	read: (i: number) => FormulaValue,
	value: FormulaValue,
	env: Environment,
	direction: 1 | -1 = 1
): number {
	let low = 0;
	let high = length;
	while (low < high) {
		const middle = (low + high) >> 1;
		if (compare(read(middle), value, env) * direction <= 0) low = middle + 1;
		else high = middle;
	}
	return low - 1;
}

function table(
	args: Argument[],
	env: Environment,
	columns: boolean // `true` for a search in the first column
): FormulaValue {
	const value = single(args[0]);
	if (value instanceof FormulaError) return value;
	const range = cellsOf(args[1]);
	const index = toNumber(single(args[2]), env);
	if (index instanceof FormulaError) return index;
	const approximate = args.length > 3 ? toBoolean(single(args[3])) : true;
	if (approximate instanceof FormulaError) return approximate;
	const at = Math.floor(index) - 1;
	if (at < 0) return VALUE();
	if (at >= (columns ? range.width : range.height)) return REF();
	const length = columns ? range.height : range.width;
	const read = columns ? (i: number) => range.at(i, 0) : (i: number) => range.at(0, i);
	let found: number;
	if (approximate) found = nearest(length, read, value, env);
	else {
		const list = range.part(
			columns ? 'v' : 'h',
			columns ? length : 1,
			columns ? 1 : length,
			(r, c) => range.at(r, c)
		);
		found = exact(list, value, env);
	}
	if (found < 0) return NA();
	return columns ? range.at(found, at) : range.at(at, found);
}

type Groups = Map<string, [sum: number, numbers: number, count: number]>;

/** `SUMIF`, `COUNTIF` and `AVERAGEIF`. An equality reads each range one time only. */
function conditional(
	args: Argument[],
	env: Environment
): { sum: number; numbers: number; count: number } | FormulaError {
	const range = cellsOf(args[0]);
	const given = single(args[1]);
	if (given instanceof FormulaError) return given;
	const values = args.length > 2 ? cellsOf(args[2]) : range;
	if (values.height !== range.height || values.width !== range.width) return VALUE();
	const { keys, test } = criteria(given, env);
	const out = { sum: 0, numbers: 0, count: 0 };
	const n = spanLength(range);
	const take = (total: [number, number, number], i: number) => {
		total[2]++;
		const v = item(values, i);
		if (typeof v === 'number') {
			total[0] += v;
			total[1]++;
		}
	};
	if (keys && range.name && values.name) {
		const groups = range.memo(`group:${values.name}`, () => {
			const map: Groups = new Map();
			for (let i = 0; i < n; i++) {
				const key = keyOf(item(range, i), env);
				let total = map.get(key);
				if (!total) map.set(key, (total = [0, 0, 0]));
				take(total, i);
			}
			return map;
		});
		for (const key of keys) {
			const total = groups.get(key);
			if (!total) continue;
			out.sum += total[0];
			out.numbers += total[1];
			out.count += total[2];
		}
		return out;
	}
	const total: [number, number, number] = [0, 0, 0];
	for (let i = 0; i < n; i++) if (test(item(range, i))) take(total, i);
	return { sum: total[0], numbers: total[1], count: total[2] };
}

/** `SUMIFS` and `COUNTIFS`: `pairs` are a range and its criteria. */
function everyCriteria(
	pairs: Argument[],
	env: Environment,
	each: (i: number) => void,
	size?: Span
): FormulaError | null {
	if (pairs.length % 2) return VALUE();
	const tests: [Span, (v: FormulaValue) => boolean][] = [];
	for (let i = 0; i < pairs.length; i += 2) {
		const range = cellsOf(pairs[i]);
		const given = single(pairs[i + 1]);
		if (given instanceof FormulaError) return given;
		const first = size ?? tests[0]?.[0];
		if (first && (first.height !== range.height || first.width !== range.width)) return VALUE();
		tests.push([range, criteria(given, env).test]);
	}
	const n = tests.length ? spanLength(tests[0][0]) : 0;
	for (let i = 0; i < n; i++) if (tests.every(([r, test]) => test(item(r, i)))) each(i);
	return null;
}

type Kinds = {
	number: number;
	text: string;
	boolean: boolean;
	date: Date;
	value: number | string | boolean | Date | null;
	list: (number | string | boolean | Date | null)[];
};
/** The type of one argument of a function. `?` is optional, and `...` takes all the last arguments. */
export type ArgumentKind =
	keyof Kinds | `${keyof Kinds}?` | `...${'number' | 'text' | 'boolean' | 'date' | 'value'}`;

type Arguments<A extends readonly unknown[]> = A extends readonly [infer H, ...infer T]
	? H extends `...${infer K extends keyof Kinds}`
		? Kinds[K][]
		: H extends `${infer K extends keyof Kinds}?`
			? [Kinds[K] | undefined, ...Arguments<T>]
			: H extends keyof Kinds
				? [Kinds[H], ...Arguments<T>]
				: never
	: [];

function convert(kind: string, arg: Argument, env: Environment): unknown {
	if (kind === 'list') {
		if (!(arg instanceof Span)) return arg instanceof FormulaError ? arg : [arg];
		const out: FormulaValue[] = [];
		for (let i = 0, n = spanLength(arg); i < n; i++) {
			const v = item(arg, i);
			if (v instanceof FormulaError) return v;
			out.push(v);
		}
		return out;
	}
	const v = single(arg);
	if (v instanceof FormulaError) return v;
	if (kind === 'number') return toNumber(v, env);
	if (kind === 'text') return toText(v, env);
	if (kind === 'boolean') return toBoolean(v);
	return kind === 'date' ? toDate(v, env) : v;
}

/** A function whose arguments arrive converted. An error in an argument is the result. */
function typed(
	kinds: readonly string[],
	run: (args: unknown[], env: Environment) => FormulaValue
): FormulaFunction {
	const rest = kinds[kinds.length - 1]?.startsWith('...');
	const names = kinds.map((k) => k.replace(/^\.\.\.|\?$/g, ''));
	let min = 0;
	while (min < kinds.length && !kinds[min].endsWith('?') && !kinds[min].startsWith('...')) min++;
	return {
		min,
		max: rest ? 255 : kinds.length,
		ranges: names.includes('list'),
		kinds,
		call(args, env) {
			const out: unknown[] = [];
			const n = Math.max(args.length, rest ? 0 : kinds.length);
			for (let i = 0; i < n; i++) {
				if (i >= args.length) out.push(undefined);
				else {
					const v = convert(names[Math.min(i, names.length - 1)], args[i], env);
					if (v instanceof FormulaError) return v;
					out.push(v);
				}
			}
			return run(out, env);
		}
	};
}

/**
 * Makes a function for formulas. The kinds give the types of the arguments of `run`, so it needs no
 * annotation. A value that does not convert gives `#VALUE!`, and an exception does too.
 */
export function formulaFunction<const A extends readonly ArgumentKind[]>(
	kinds: A,
	run: (...args: Arguments<A>) => FormulaValue
): FormulaFunction {
	return typed(kinds, (args) => {
		try {
			return run(...(args as unknown as Arguments<A>));
		} catch {
			return VALUE();
		}
	});
}

const finite = (n: number): FormulaValue => (Number.isFinite(n) ? n : NUM());

function round(x: number, digits: number, how: (n: number) => number): FormulaValue {
	const f = 10 ** Math.trunc(digits);
	const scaled = Math.abs(x) * f;
	// Without the reduction to 15 digits, `1.005 * 100` is below one half.
	return finite((Math.sign(x) * how(Number(scaled.toPrecision(15)))) / f);
}

function parts(date: Date, utc: boolean) {
	return utc
		? {
				y: date.getUTCFullYear(),
				m: date.getUTCMonth(),
				d: date.getUTCDate(),
				h: date.getUTCHours(),
				min: date.getUTCMinutes(),
				s: date.getUTCSeconds(),
				week: date.getUTCDay()
			}
		: {
				y: date.getFullYear(),
				m: date.getMonth(),
				d: date.getDate(),
				h: date.getHours(),
				min: date.getMinutes(),
				s: date.getSeconds(),
				week: date.getDay()
			};
}

/** The built-in functions. A sheet makes the table one time. */
export function builtins(): Map<string, FormulaFunction> {
	const out = new Map<string, FormulaFunction>();
	const fn = <const A extends readonly ArgumentKind[]>(
		name: string,
		kinds: A,
		run: (env: Environment, ...args: Arguments<A>) => FormulaValue
	) =>
		out.set(
			name,
			typed(kinds, (args, env) => run(env, ...(args as unknown as Arguments<A>)))
		);
	const ranges = (name: string, min: number, max: number, call: FormulaFunction['call']) =>
		out.set(name, { min, max, ranges: true, call });
	const lazy = (name: string, min: number, max: number, run: FormulaFunction['lazy']) =>
		out.set(name, { min, max, lazy: run });
	const stats = (name: string, result: (s: Stats) => FormulaValue) =>
		ranges(name, 1, 255, (args, env) => {
			const s = statsOf(args, env);
			return s.error ?? result(s);
		});

	// Math.
	stats('SUM', (s) => finite(s.sum));
	stats('AVERAGE', (s) => (s.count ? finite(s.sum / s.count) : DIV()));
	stats('MIN', (s) => (s.count ? s.min : 0));
	stats('MAX', (s) => (s.count ? s.max : 0));
	ranges('COUNT', 1, 255, (args, env) => statsOf(args, env).count);
	ranges('COUNTA', 1, 255, (args, env) => statsOf(args, env).filled);
	ranges('COUNTBLANK', 1, 1, (args, env) => {
		const span = cellsOf(args[0]);
		return spanLength(span) - statsOf([span], env).filled;
	});
	ranges('PRODUCT', 1, 255, (args, env) => {
		const list = numbersOf(args, env);
		if (list instanceof FormulaError) return list;
		return finite(list.length ? list.reduce((a, b) => a * b, 1) : 0);
	});
	ranges('SUMPRODUCT', 1, 255, (args, env) => {
		const spans = args.map(cellsOf);
		const [first] = spans;
		if (spans.some((s) => s.height !== first.height || s.width !== first.width)) return VALUE();
		let sum = 0;
		for (let i = 0, n = spanLength(first); i < n; i++) {
			let product = 1;
			for (const span of spans) {
				const v = item(span, i);
				if (v instanceof FormulaError) return v;
				product *= typeof v === 'number' || v instanceof Date ? (toNumber(v, env) as number) : 0;
			}
			sum += product;
		}
		return finite(sum);
	});
	fn('ABS', ['number'], (_, x) => Math.abs(x));
	fn('SIGN', ['number'], (_, x) => Math.sign(x));
	fn('ROUND', ['number', 'number?'], (_, x, d = 0) => round(x, d, Math.round));
	fn('ROUNDUP', ['number', 'number?'], (_, x, d = 0) => round(x, d, Math.ceil));
	fn('ROUNDDOWN', ['number', 'number?'], (_, x, d = 0) => round(x, d, Math.floor));
	fn('TRUNC', ['number', 'number?'], (_, x, d = 0) => round(x, d, Math.floor));
	fn('INT', ['number'], (_, x) => Math.floor(x));
	fn('CEILING', ['number', 'number?'], (_, x, s = 1) =>
		s === 0 ? 0 : finite(Math.ceil(Number((x / s).toPrecision(15))) * s)
	);
	fn('FLOOR', ['number', 'number?'], (_, x, s = 1) =>
		s === 0 ? DIV() : finite(Math.floor(Number((x / s).toPrecision(15))) * s)
	);
	fn('MOD', ['number', 'number'], (_, x, y) => (y === 0 ? DIV() : x - y * Math.floor(x / y)));
	fn('POWER', ['number', 'number'], (_, x, y) => finite(x ** y));
	fn('SQRT', ['number'], (_, x) => finite(Math.sqrt(x)));
	fn('EXP', ['number'], (_, x) => finite(Math.exp(x)));
	fn('LN', ['number'], (_, x) => finite(Math.log(x)));
	fn('LOG10', ['number'], (_, x) => finite(Math.log10(x)));
	fn('LOG', ['number', 'number?'], (_, x, b = 10) => finite(Math.log(x) / Math.log(b)));
	fn('PI', [], () => Math.PI);

	// Statistics.
	ranges('MEDIAN', 1, 255, (args, env) => {
		const list = numbersOf(args, env);
		if (list instanceof FormulaError) return list;
		if (!list.length) return NUM();
		list.sort((a, b) => a - b);
		const half = list.length >> 1;
		return list.length % 2 ? list[half] : (list[half - 1] + list[half]) / 2;
	});
	ranges('MODE', 1, 255, (args, env) => {
		const list = numbersOf(args, env);
		if (list instanceof FormulaError) return list;
		const counts = new Map<number, number>();
		for (const v of list) counts.set(v, (counts.get(v) ?? 0) + 1);
		let best: number | undefined;
		let most = 1;
		for (const [v, count] of counts) if (count > most) [best, most] = [v, count];
		return best ?? NA();
	});
	const spread = (name: string, sample: boolean, root: boolean) =>
		ranges(name, 1, 255, (args, env) => {
			const v = variance(args, env, sample);
			return typeof v === 'number' ? (root ? Math.sqrt(v) : v) : v;
		});
	spread('VAR', true, false);
	spread('VARP', false, false);
	spread('STDEV', true, true);
	spread('STDEVP', false, true);
	const ordered = (name: string, from: 1 | -1) =>
		ranges(name, 2, 2, (args, env) => {
			const list = sorted(args[0], env);
			if (list instanceof FormulaError) return list;
			const k = toNumber(single(args[1]), env);
			if (k instanceof FormulaError) return k;
			const at = Math.ceil(k) - 1;
			if (at < 0 || at >= list.length) return NUM();
			return list[from > 0 ? at : list.length - 1 - at];
		});
	ordered('SMALL', 1);
	ordered('LARGE', -1);
	ranges('RANK', 2, 3, (args, env) => {
		const value = toNumber(single(args[0]), env);
		if (value instanceof FormulaError) return value;
		const list = sorted(args[1], env);
		if (list instanceof FormulaError) return list;
		const ascending = args.length > 2 ? toBoolean(single(args[2])) : false;
		if (ascending instanceof FormulaError) return ascending;
		let low = 0;
		let high = list.length;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (list[middle] < value || (!ascending && list[middle] === value)) low = middle + 1;
			else high = middle;
		}
		if (list[ascending ? low : low - 1] !== value) return NA();
		return ascending ? low + 1 : list.length - low + 1;
	});
	ranges('SUMIF', 2, 3, (args, env) => {
		const r = conditional(args, env);
		return r instanceof FormulaError ? r : finite(r.sum);
	});
	ranges('COUNTIF', 2, 2, (args, env) => {
		const r = conditional(args, env);
		return r instanceof FormulaError ? r : r.count;
	});
	ranges('AVERAGEIF', 2, 3, (args, env) => {
		const r = conditional(args, env);
		if (r instanceof FormulaError) return r;
		return r.numbers ? finite(r.sum / r.numbers) : DIV();
	});
	ranges('COUNTIFS', 2, 254, (args, env) => {
		let count = 0;
		return everyCriteria(args, env, () => count++) ?? count;
	});
	ranges('SUMIFS', 3, 255, (args, env) => {
		const values = cellsOf(args[0]);
		let sum = 0;
		const error = everyCriteria(
			args.slice(1),
			env,
			(i) => {
				const v = item(values, i);
				if (typeof v === 'number') sum += v;
			},
			values
		);
		return error ?? finite(sum);
	});

	// Logic.
	lazy('IF', 2, 3, ([test, then, otherwise]) => {
		const t = toBoolean(single(test()));
		if (t instanceof FormulaError) return t;
		return t ? single(then()) : otherwise ? single(otherwise()) : false;
	});
	lazy('IFS', 2, 254, (args) => {
		if (args.length % 2) return VALUE();
		for (let i = 0; i < args.length; i += 2) {
			const t = toBoolean(single(args[i]()));
			if (t instanceof FormulaError) return t;
			if (t) return single(args[i + 1]());
		}
		return NA();
	});
	lazy('IFERROR', 2, 2, ([value, other]) => {
		const v = single(value());
		return v instanceof FormulaError ? single(other()) : v;
	});
	lazy('IFNA', 2, 2, ([value, other]) => {
		const v = single(value());
		return v === NA() ? single(other()) : v;
	});
	lazy('SWITCH', 3, 255, (args, env) => {
		const value = single(args[0]());
		if (value instanceof FormulaError) return value;
		let i = 1;
		for (; i + 1 < args.length; i += 2) {
			const match = single(args[i]());
			if (match instanceof FormulaError) return match;
			if (keyOf(match, env) === keyOf(value, env)) return single(args[i + 1]());
		}
		return i < args.length ? single(args[i]()) : NA();
	});
	lazy('CHOOSE', 2, 255, (args, env) => {
		const n = toNumber(single(args[0]()), env);
		if (n instanceof FormulaError) return n;
		const at = Math.floor(n);
		return at >= 1 && at < args.length ? single(args[at]()) : VALUE();
	});
	const booleans = (name: string, result: (yes: number, all: number) => boolean) =>
		ranges(name, 1, 255, (args) => {
			let yes = 0;
			let all = 0;
			for (const arg of args) {
				const span = cellsOf(arg);
				for (let i = 0, n = spanLength(span); i < n; i++) {
					const v = item(span, i);
					// A range skips the texts and the blank cells.
					if (arg instanceof Span && (v === null || typeof v === 'string')) continue;
					const b = toBoolean(v);
					if (b instanceof FormulaError) return b;
					all++;
					if (b) yes++;
				}
			}
			return all ? result(yes, all) : VALUE();
		});
	booleans('AND', (yes, all) => yes === all);
	booleans('OR', (yes) => yes > 0);
	booleans('XOR', (yes) => yes % 2 === 1);
	fn('NOT', ['boolean'], (_, v) => !v);
	fn('TRUE', [], () => true);
	fn('FALSE', [], () => false);
	const is = (name: string, test: (v: FormulaValue) => boolean) =>
		ranges(name, 1, 1, (args) => test(single(args[0])));
	is('ISBLANK', (v) => v === null);
	is('ISNUMBER', (v) => typeof v === 'number' || v instanceof Date);
	is('ISTEXT', (v) => typeof v === 'string');
	is('ISLOGICAL', (v) => typeof v === 'boolean');
	is('ISERROR', (v) => v instanceof FormulaError);
	is('ISNA', (v) => v === NA());
	fn('NA', [], () => NA());

	// Text.
	const join = (parts: FormulaValue[], separator: string, skip: boolean, env: Environment) => {
		let text = '';
		let first = true;
		for (const v of parts) {
			const s = toText(v, env);
			if (s instanceof FormulaError) return s;
			if (skip && s === '') continue;
			text += first ? s : separator + s;
			first = false;
			if (text.length > MAX_TEXT) return VALUE();
		}
		return text;
	};
	const flat = (args: Argument[]) => {
		const list: FormulaValue[] = [];
		for (const arg of args) {
			const span = cellsOf(arg);
			for (let i = 0, n = spanLength(span); i < n; i++) list.push(item(span, i));
		}
		return list;
	};
	ranges('CONCAT', 1, 255, (args, env) => join(flat(args), '', false, env));
	ranges('CONCATENATE', 1, 255, (args, env) => join(args.map(single), '', false, env));
	ranges('TEXTJOIN', 3, 255, (args, env) => {
		const separator = toText(single(args[0]), env);
		if (separator instanceof FormulaError) return separator;
		const skip = toBoolean(single(args[1]));
		if (skip instanceof FormulaError) return skip;
		return join(flat(args.slice(2)), separator, skip, env);
	});
	const count = (n: number) => (n < 0 ? VALUE() : Math.floor(n));
	fn('LEFT', ['text', 'number?'], (_, s, n = 1) => (n < 0 ? VALUE() : s.slice(0, n)));
	fn('RIGHT', ['text', 'number?'], (_, s, n = 1) =>
		n < 0 ? VALUE() : n < 1 ? '' : s.slice(-Math.floor(n))
	);
	fn('MID', ['text', 'number', 'number'], (_, s, from, n) =>
		from < 1 || n < 0
			? VALUE()
			: s.slice(Math.floor(from) - 1, Math.floor(from) - 1 + Math.floor(n))
	);
	fn('LEN', ['text'], (_, s) => s.length);
	fn('LOWER', ['text'], (_, s) => s.toLowerCase());
	fn('UPPER', ['text'], (_, s) => textResult(s.toUpperCase()));
	fn('PROPER', ['text'], (_, s) =>
		s.toLowerCase().replace(/(?<![\p{L}])\p{L}/gu, (c) => c.toUpperCase())
	);
	fn('TRIM', ['text'], (_, s) => s.replace(/ +/g, ' ').replace(/^ | $/g, ''));
	fn('EXACT', ['text', 'text'], (_, a, b) => a === b);
	fn('REPT', ['text', 'number'], (_, s, n) => {
		const times = count(n);
		if (typeof times !== 'number') return times;
		return s.length * times > MAX_TEXT ? VALUE() : s.repeat(times);
	});
	fn('SUBSTITUTE', ['text', 'text', 'text', 'number?'], (_, s, from, to, at) => {
		if (from === '') return s;
		if (at === undefined) {
			const list = s.split(from);
			const length = s.length + (list.length - 1) * (to.length - from.length);
			return length > MAX_TEXT ? VALUE() : list.join(to);
		}
		if (at < 1) return VALUE();
		let i = s.indexOf(from);
		for (let k = 1; k < Math.floor(at) && i >= 0; k++) i = s.indexOf(from, i + from.length);
		return i < 0 ? s : textResult(s.slice(0, i) + to + s.slice(i + from.length));
	});
	fn('REPLACE', ['text', 'number', 'number', 'text'], (_, s, from, n, to) =>
		from < 1 || n < 0
			? VALUE()
			: textResult(
					s.slice(0, Math.floor(from) - 1) + to + s.slice(Math.floor(from) - 1 + Math.floor(n))
				)
	);
	const find = (name: string, fold: (s: string) => string) =>
		fn(name, ['text', 'text', 'number?'], (_, what, inside, from = 1) => {
			if (from < 1 || from > inside.length + 1) return VALUE();
			const at = fold(inside).indexOf(fold(what), Math.floor(from) - 1);
			return at < 0 ? VALUE() : at + 1;
		});
	find('FIND', (s) => s);
	find('SEARCH', (s) => s.toLowerCase());
	fn('VALUE', ['value'], (env, v) => (typeof v === 'boolean' ? VALUE() : toNumber(v, env)));

	// Dates.
	fn('DATE', ['number', 'number', 'number'], (env, y, m, d) =>
		dateFrom(Math.floor(y), Math.floor(m) - 1, Math.floor(d), 0, env.utc)
	);
	const part = (name: string, of: (p: ReturnType<typeof parts>) => number) =>
		fn(name, ['date'], (env, date) => of(parts(date, env.utc)));
	part('YEAR', (p) => p.y);
	part('MONTH', (p) => p.m + 1);
	part('DAY', (p) => p.d);
	part('HOUR', (p) => p.h);
	part('MINUTE', (p) => p.min);
	part('SECOND', (p) => p.s);
	fn('WEEKDAY', ['date', 'number?'], (env, date, kind = 1) => {
		const w = parts(date, env.utc).week;
		if (kind === 1) return w + 1;
		if (kind === 2) return ((w + 6) % 7) + 1;
		return kind === 3 ? (w + 6) % 7 : NUM();
	});
	fn('NOW', [], (env) => new Date(env.now.getTime()));
	fn('TODAY', [], (env) => {
		const p = parts(env.now, env.utc);
		return dateFrom(p.y, p.m, p.d, 0, env.utc);
	});
	fn('DAYS', ['date', 'date'], (env, end, start) => {
		return Math.floor(serialOf(end, env.utc)) - Math.floor(serialOf(start, env.utc));
	});
	const months = (name: string, last: boolean) =>
		fn(name, ['date', 'number'], (env, date, n) => {
			const p = parts(date, env.utc);
			const m = p.m + Math.trunc(n);
			const end = new Date(Date.UTC(p.y, m + 1, 0)).getUTCDate();
			return dateFrom(p.y, m, last ? end : Math.min(p.d, end), 0, env.utc);
		});
	months('EDATE', false);
	months('EOMONTH', true);

	// Lookup.
	ranges('VLOOKUP', 3, 4, (args, env) => table(args, env, true));
	ranges('HLOOKUP', 3, 4, (args, env) => table(args, env, false));
	ranges('MATCH', 2, 3, (args, env) => {
		const value = single(args[0]);
		if (value instanceof FormulaError) return value;
		const list = cellsOf(args[1]);
		if (list.height > 1 && list.width > 1) return NA();
		const type = args.length > 2 ? toNumber(single(args[2]), env) : 1;
		if (type instanceof FormulaError) return type;
		const found =
			type === 0
				? exact(list, value, env)
				: nearest(spanLength(list), (i) => item(list, i), value, env, type > 0 ? 1 : -1);
		return found < 0 ? NA() : found + 1;
	});
	ranges('INDEX', 2, 3, (args, env) => {
		const range = cellsOf(args[0]);
		let row = toNumber(single(args[1]), env);
		if (row instanceof FormulaError) return row;
		let column = args.length > 2 ? toNumber(single(args[2]), env) : 1;
		if (column instanceof FormulaError) return column;
		// With one line of cells, the second argument is the column.
		if (args.length < 3 && range.height === 1) [row, column] = [1, row];
		const r = Math.floor(row) - 1;
		const c = Math.floor(column) - 1;
		return r >= 0 && c >= 0 && r < range.height && c < range.width ? range.at(r, c) : REF();
	});
	ranges('XLOOKUP', 3, 5, (args, env) => {
		const value = single(args[0]);
		if (value instanceof FormulaError) return value;
		const list = cellsOf(args[1]);
		const result = cellsOf(args[2]);
		if ((list.height > 1 && list.width > 1) || spanLength(list) !== spanLength(result))
			return VALUE();
		const mode = args.length > 4 ? toNumber(single(args[4]), env) : 0;
		if (mode instanceof FormulaError) return mode;
		let found = exact(list, value, env);
		if (found < 0 && (mode === 1 || mode === -1)) {
			// The nearest value above (1) or below (-1), in a list in any order.
			let best: FormulaValue = null;
			for (let i = 0, n = spanLength(list); i < n; i++) {
				const v = item(list, i);
				if (v === null || compare(v, value, env) * mode < 0) continue;
				if (found < 0 || compare(v, best, env) * mode < 0) [found, best] = [i, v];
			}
		}
		if (found >= 0) return item(result, found);
		return args.length > 3 && args[3] !== null ? single(args[3]) : NA();
	});
	return out;
}
