import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import type { Field, IsoDate, Present } from './types.js';
import {
	dateDay,
	folder,
	isBlank,
	isIsoDate,
	isoDay,
	isoTime,
	type FoldOptions
} from './values.js';

export { isIsoDate };

export type CompareOperator = '=' | '!=' | '<' | '<=' | '>' | '>=';
export type TextOperator =
	'contains' | 'notContains' | 'equals' | 'notEquals' | 'startsWith' | 'endsWith';

type Blank<K> = { field: K; op: 'blank' | 'notBlank'; value?: never };
type Comparison<K, V> =
	{ field: K; op: CompareOperator; value: V } | { field: K; op: 'between'; value: readonly [V, V] };
type OneOf<K, V> = { field: K; op: 'in' | 'notIn'; value: readonly (V | null)[] };
type Text<K> = { field: K; op: TextOperator; value: string };

/** The conditions that a field of type `V` accepts. */
type ConditionFor<K, V> = [V] extends [never]
	? Blank<K>
	: [V] extends [string]
		? Blank<K> | Text<K> | Comparison<K, IsoDate | Date> | OneOf<K, V>
		: [V] extends [number]
			? Blank<K> | Comparison<K, number> | OneOf<K, V>
			: [V] extends [bigint]
				? Blank<K> | Comparison<K, bigint | `${bigint}`> | OneOf<K, V | `${bigint}`>
				: [V] extends [boolean]
					? Blank<K> | { field: K; op: '=' | '!='; value: boolean } | OneOf<K, V>
					: [V] extends [Date]
						? Blank<K> | Comparison<K, Date | IsoDate> | OneOf<K, Date | IsoDate>
						: [V] extends [string | number | bigint | boolean]
							? Blank<K> | OneOf<K, V>
							: Blank<K>;

/** The conditions of a column that the user makes: a copy has the type of its column. */
type UserCondition<R, X> = X extends `calc:${string}`
	? | Blank<X>
		| Text<X>
		| Comparison<X, number | IsoDate | Date>
		| OneOf<X, string | number | boolean>
	: X extends `${infer K}~${number}`
		? K extends Field<R>
			? ConditionFor<X, Present<R, K>>
			: never
		: never;

/** `X` has the ids of the columns that the user makes: calculated columns and copies. */
export type FilterCondition<R, X extends string = never> =
	| {
			[K in Field<R>]: ConditionFor<K, Present<R, K>>;
	  }[Field<R>]
	| UserCondition<R, X>;

/**
 * A filter that JSON can hold. A group without conditions filters nothing. A `bigint` is a text of digits
 * in JSON.
 */
export type FilterModel<R, X extends string = never> =
	| { and: readonly FilterModel<R, X>[] }
	| { or: readonly FilterModel<R, X>[] }
	| { not: FilterModel<R, X> }
	| { quick: string; fields?: readonly (Field<R> | X)[] }
	| FilterCondition<R, X>;

export type FilterOptions = FoldOptions & {
	/** The time zone that gives the calendar day of a `Date`. The default is `'local'`. */
	timeZone?: 'local' | 'utc';
};

type Model<R, C> = FilterModel<WithComputed<R, C>>;
type With<C> = { computed?: C };

/** The same model with the types of the rows. Use it for a filter that you keep in a variable. */
export function defineFilter<
	R,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(_items: readonly R[], model: Model<NoInfer<R>, NoInfer<C>>, _options?: With<C>): Model<R, C> {
	return model;
}

type Test = (row: unknown) => boolean;
type Node = {
	and?: readonly Node[];
	or?: readonly Node[];
	not?: Node;
	quick?: string;
	fields?: readonly string[];
	field?: string;
	op?: string;
	value?: unknown;
};

/** Makes the function that tells if a row passes the filter. */
export function createFilter<
	R,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	_items: readonly R[],
	model: Model<NoInfer<R>, NoInfer<C>> | null | undefined,
	options: FilterOptions & With<C> = {}
): (row: R) => boolean {
	const env = {
		fold: folder(options),
		utc: options.timeZone === 'utc',
		computed: options.computed as Computed | undefined
	};
	const test = model ? compile(model as Node, env) : null;
	return test ?? (() => true);
}

/** The indexes of the rows that pass, in their order. */
export function filterIndexes<R>(
	items: readonly R[],
	predicate: (row: R) => boolean,
	indexes?: Uint32Array
): Uint32Array<ArrayBuffer> {
	const n = indexes ? indexes.length : items.length;
	const out = new Uint32Array(n);
	let count = 0;
	for (let i = 0; i < n; i++) {
		const at = indexes ? indexes[i] : i;
		if (predicate(items[at])) out[count++] = at;
	}
	return count === n ? out : out.slice(0, count);
}

type Env = { fold: (s: string) => string; utc: boolean; computed: Computed | undefined };
type Get = (row: unknown) => unknown;

/** `null` is a node that filters nothing. */
function compile(node: Node, env: Env): Test | null {
	const all = node.and ?? node.or;
	if (all) {
		const tests: Test[] = [];
		for (const child of all) {
			const test = compile(child, env);
			if (test) tests.push(test);
		}
		if (tests.length < 2) return tests[0] ?? null;
		const some = !node.and;
		return (row) => {
			for (let i = 0; i < tests.length; i++) if (tests[i](row) === some) return some;
			return !some;
		};
	}
	if (node.not) {
		const test = compile(node.not, env);
		return test && ((row) => !test(row));
	}
	if (node.quick !== undefined) return quick(node.quick, node.fields, env);
	const get = getter(node.field as string, env.computed);
	return condition(get, node.op as string, node.value, env);
}

/** Each word must be in one of the fields. Without `fields`, it reads each field and computed column. */
function quick(
	text: string,
	fields: readonly string[] | undefined,
	{ fold, computed }: Env
): Test | null {
	const words = fold(text).split(/\s+/).filter(Boolean);
	if (!words.length) return null;
	const found = new Uint8Array(words.length);
	const getters = new Map<string, Get>();
	const get = (name: string) => {
		let of = getters.get(name);
		if (!of) getters.set(name, (of = getter(name, computed)));
		return of;
	};
	const extra = computed?.map((c) => c.id) ?? [];
	return (row) => {
		let names = fields;
		if (!names) {
			names = Object.keys(row as object);
			if (extra.length) names = [...new Set([...names, ...extra])];
		}
		found.fill(0);
		let left = words.length;
		for (let f = 0; f < names.length; f++) {
			const v = get(names[f])(row);
			const type = typeof v;
			if (type !== 'string' && type !== 'number' && type !== 'bigint') continue;
			const s = fold(String(v));
			for (let w = 0; w < words.length; w++) {
				if (!found[w] && s.includes(words[w])) {
					found[w] = 1;
					if (--left === 0) return true;
				}
			}
		}
		return false;
	};
}

function condition(get: Get, op: string, value: unknown, { fold, utc }: Env): Test {
	switch (op) {
		case 'blank':
			return (row) => isBlank(get(row));
		case 'notBlank':
			return (row) => !isBlank(get(row));
		case 'contains':
		case 'notContains':
		case 'equals':
		case 'notEquals':
		case 'startsWith':
		case 'endsWith': {
			const needle = fold(String(value));
			const not = op === 'notContains' || op === 'notEquals';
			const match: (s: string) => boolean =
				op === 'contains' || op === 'notContains'
					? (s) => s.includes(needle)
					: op === 'startsWith'
						? (s) => s.startsWith(needle)
						: op === 'endsWith'
							? (s) => s.endsWith(needle)
							: (s) => s === needle;
			return (row) => {
				const v = get(row);
				return typeof v === 'string' ? match(fold(v)) !== not : not;
			};
		}
		case 'in':
		case 'notIn':
			return oneOf(get, value as readonly unknown[], op === 'notIn', utc);
		case 'between': {
			const [from, to] = value as readonly [unknown, unknown];
			if (typeof from === 'number' && typeof to === 'number') {
				return (row) => {
					const v = get(row);
					return typeof v === 'number' && v >= from && v <= to;
				};
			}
			const low = comparison(get, '>=', from, utc);
			const high = comparison(get, '<=', to, utc);
			return (row) => low(row) && high(row);
		}
		case '!=': {
			const equal = typeof value === 'boolean' ? null : comparison(get, '=', value, utc);
			return equal ? (row) => !equal(row) : (row) => get(row) !== value;
		}
		case '=':
			if (typeof value === 'boolean') return (row) => get(row) === value;
			return comparison(get, op, value, utc);
		case '<':
		case '<=':
		case '>':
		case '>=':
			return comparison(get, op, value, utc);
		default:
			throw new Error(`Unknown filter operator: ${op}`);
	}
}

/** A separate function for each operator: this is the test of most filters. */
function numberTest(get: Get, op: string, value: number): Test {
	const of = (row: unknown) => {
		const v = get(row);
		return typeof v === 'number' ? v : NaN;
	};
	if (op === '=') return (row) => of(row) === value;
	if (op === '<') return (row) => of(row) < value;
	if (op === '<=') return (row) => of(row) <= value;
	if (op === '>') return (row) => of(row) > value;
	return (row) => of(row) >= value;
}

/** `sign` is -1, 0 or 1. `NaN` fails each operator. */
function passes(op: string): (sign: number) => boolean {
	if (op === '=') return (s) => s === 0;
	if (op === '<') return (s) => s < 0;
	if (op === '<=') return (s) => s <= 0;
	if (op === '>') return (s) => s > 0;
	return (s) => s >= 0;
}

const order = <T extends number | bigint>(a: T, b: T): number =>
	a < b ? -1 : a > b ? 1 : a === b ? 0 : NaN;

/** The type of the value of the filter selects numbers, big integers or dates. */
function comparison(get: Get, op: string, value: unknown, utc: boolean): Test {
	if (typeof value === 'number') return numberTest(get, op, value);
	const ok = passes(op);
	if (typeof value === 'bigint' || (typeof value === 'string' && /^-?\d+$/.test(value))) {
		const big = BigInt(value);
		return (row) => {
			const v = get(row);
			return typeof v === 'bigint' && ok(order(v, big));
		};
	}
	const sign = dateSign(value, utc);
	return (row) => ok(sign(get(row)));
}

/**
 * Compares a row value with a date. A date without a time compares calendar days, and each other
 * value compares instants.
 */
function dateSign(value: unknown, utc: boolean): (v: unknown) => number {
	if (typeof value === 'string' && value.length === 10) {
		const day = isoDay(value);
		return (v) =>
			typeof v === 'string'
				? order(isoDay(v), day)
				: v instanceof Date
					? order(dateDay(v, utc), day)
					: NaN;
	}
	const time = value instanceof Date ? value.getTime() : isoTime(String(value), utc);
	return (v) =>
		typeof v === 'string'
			? order(isoTime(v, utc), time)
			: v instanceof Date
				? order(v.getTime(), time)
				: NaN;
}

/** Exact values. A `Date` in a row matches a date of the list by day or by instant. */
function oneOf(get: Get, list: readonly unknown[], not: boolean, utc: boolean): Test {
	const set = new Set(list);
	const hasNull = set.has(null);
	const days = new Set<number>();
	const times = new Set<number>();
	for (const item of list) {
		if (item instanceof Date) times.add(item.getTime());
		else if (typeof item !== 'string') continue;
		// A big integer is a text of digits in JSON.
		else if (/^-?\d+$/.test(item)) set.add(BigInt(item));
		else if (!isIsoDate(item)) continue;
		else if (item.length === 10) days.add(isoDay(item));
		else times.add(isoTime(item, utc));
	}
	return (row) => {
		const v = get(row);
		let has: boolean;
		if (v === null || v === undefined) has = hasNull;
		else if (v instanceof Date) has = times.has(v.getTime()) || days.has(dateDay(v, utc));
		else has = set.has(v);
		return has !== not;
	};
}

/**
 * Reads a filter that JSON or another source gave. The result is `undefined` when a field or an operator
 * does not agree with the rows.
 */
export function parseFilter<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	input: unknown,
	options?: FilterOptions & With<C>
): Model<R, C> | undefined {
	const computed = options?.computed as Computed | undefined;
	const kinds = new Map<string, string | null>();
	const kind = (field: string): string | null | undefined => {
		let found = kinds.get(field);
		if (found !== undefined) return found;
		const get = getter(field, computed);
		let known = computed?.some((c) => c.id === field) ?? false;
		for (const row of items) {
			if (row === null || typeof row !== 'object') continue;
			if (!known && !(field in row)) continue;
			known = true;
			const v = get(row);
			if (v === null || v === undefined) continue;
			found = v instanceof Date ? 'date' : typeof v;
			break;
		}
		if (!known) return undefined;
		kinds.set(field, found ?? null);
		return found ?? null;
	};
	const valid = (node: unknown): boolean => {
		if (node === null || typeof node !== 'object') return false;
		const n = node as Node;
		const group = n.and ?? n.or;
		if (group !== undefined) return Array.isArray(group) && group.every(valid);
		if (n.not !== undefined) return valid(n.not);
		if (n.quick !== undefined)
			return (
				typeof n.quick === 'string' &&
				(n.fields === undefined ||
					(Array.isArray(n.fields) && n.fields.every((f) => kind(f) !== undefined)))
			);
		if (typeof n.field !== 'string' || typeof n.op !== 'string') return false;
		const type = kind(n.field);
		return type !== undefined && fits(type, n.op, n.value);
	};
	if (!items.length || !valid(input)) return undefined;
	const model = input as Model<R, C>;
	createFilter<R, C>(items, model as Model<NoInfer<R>, NoInfer<C>>, options);
	return model;
}

/** `kind` is the type of the values of the field, or `null` when all of them are empty. */
function fits(kind: string | null, op: string, value: unknown): boolean {
	if (op === 'blank' || op === 'notBlank') return value === undefined;
	const date = (v: unknown) => v instanceof Date || (typeof v === 'string' && isIsoDate(v));
	const item = (v: unknown): boolean => {
		if (kind === 'number') return typeof v === 'number';
		if (kind === 'string' || kind === 'boolean') return typeof v === kind;
		if (kind === 'bigint')
			return typeof v === 'bigint' || (typeof v === 'string' && /^-?\d+$/.test(v));
		if (kind === 'date') return date(v);
		return v !== undefined;
	};
	if (op === 'in' || op === 'notIn')
		return Array.isArray(value) && value.every((v) => v === null || item(v));
	if (/^(contains|notContains|equals|notEquals|startsWith|endsWith)$/.test(op))
		return (kind === 'string' || kind === null) && typeof value === 'string';
	const bound = (v: unknown) => (kind === 'string' ? date(v) : item(v));
	if (op === 'between')
		return kind !== 'boolean' && Array.isArray(value) && value.length === 2 && value.every(bound);
	if (op === '=' || op === '!=') return bound(value);
	return /^(<|<=|>|>=)$/.test(op) && kind !== 'boolean' && bound(value);
}
