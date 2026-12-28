import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import type { Field, Present } from './types.js';
import { defaultCollator } from './values.js';

export type SortDirection = 'ascending' | 'descending';
type Compare<V, R> = (a: V, b: V, rowA: R, rowB: R) => number;
/** `true` when the engine can put the values in order without a comparator. */
type Ordered<V> = [V] extends [string]
	? true
	: [V] extends [number]
		? true
		: [V] extends [bigint]
			? true
			: [V] extends [boolean]
				? true
				: [V] extends [Date]
					? true
					: false;

/** One column of the sort. A field of objects or of mixed types needs `compare`. `V` has the computed fields. */
export type SortSpec<R, V = R> = {
	[K in Field<V>]: Ordered<Present<V, K>> extends true
		? { field: K; direction?: SortDirection; compare?: Compare<Present<V, K>, R> }
		: { field: K; direction?: SortDirection; compare: Compare<Present<V, K>, R> };
}[Field<V>];

export type SortOptions = {
	/** The rows to sort, for example the result of a filter. The default is all rows. */
	indexes?: Uint32Array;
	/** The order of texts. The default uses the locale of the machine and reads numbers in texts. */
	collator?: Intl.Collator;
};

type Specs<R, C> = readonly SortSpec<R, WithComputed<R, C>>[];

/** The same list with the types of the rows. Use it for a sort that you keep in a variable. */
export function defineSort<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	_items: readonly R[],
	sorts: Specs<NoInfer<R>, NoInfer<C>>,
	_options?: { computed?: C }
): Specs<R, C> {
	return sorts;
}

type Spec = {
	field: string;
	direction?: SortDirection;
	compare?: Compare<unknown, unknown>;
};

/**
 * The indexes of the rows in sort order. The sort is stable, and blank values come last in both
 * directions.
 */
export function sortRows<R, const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []>(
	items: readonly R[],
	sorts: Specs<NoInfer<R>, NoInfer<C>>,
	{ indexes, collator = defaultCollator(), computed }: SortOptions & { computed?: C } = {}
): Uint32Array<ArrayBuffer> {
	const n = indexes ? indexes.length : items.length;
	let order = new Uint32Array(n);
	for (let i = 0; i < n; i++) order[i] = i;
	let spare = new Uint32Array(n);
	const keys = new Float64Array(n);
	// The last column goes first: each later pass keeps the order of equal rows.
	for (let s = sorts.length - 1; s >= 0; s--) {
		const spec = sorts[s] as Spec;
		const get = getter(spec.field, computed as Computed | undefined);
		fill(keys, items, indexes, get, spec.compare, collator);
		if (spec.direction === 'descending') for (let i = 0; i < n; i++) keys[i] = 0 - keys[i];
		const next = byKey(order, spare, keys);
		if (next !== order) {
			spare = order;
			order = next;
		}
	}
	if (indexes) for (let i = 0; i < n; i++) order[i] = indexes[order[i]];
	return order;
}

/** One number for each row that has the same order as its value. `NaN` is a blank value. */
function fill(
	keys: Float64Array,
	items: readonly unknown[],
	indexes: Uint32Array | undefined,
	get: (row: unknown) => unknown,
	compare: Spec['compare'],
	collator: Intl.Collator
): void {
	const n = keys.length;
	const rowAt = (i: number) => items[indexes ? indexes[i] : i];
	if (compare) return byComparator(keys, rowAt, get, compare);
	const texts: (string | undefined)[] = [];
	const bigs: (bigint | undefined)[] = [];
	for (let i = 0; i < n; i++) {
		const v = get(rowAt(i));
		if (typeof v === 'number') keys[i] = v;
		else if (typeof v === 'string') {
			keys[i] = NaN;
			if (v !== '') texts[i] = v;
		} else if (typeof v === 'boolean') keys[i] = v ? 1 : 0;
		else if (typeof v === 'bigint') {
			keys[i] = NaN;
			bigs[i] = v;
		} else keys[i] = v instanceof Date ? v.getTime() : NaN;
	}
	if (texts.length) rank(keys, texts, collator.compare);
	else if (bigs.length) rank(keys, bigs, (a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Sorts each different value one time only, which is much faster than a sort of the rows. */
function rank<V>(
	keys: Float64Array,
	values: readonly (V | undefined)[],
	compare: (a: V, b: V) => number
): void {
	const ranks = new Map<V, number>();
	for (let i = 0; i < values.length; i++) {
		const v = values[i];
		if (v !== undefined) ranks.set(v, 0);
	}
	const sorted = [...ranks.keys()].sort(compare);
	let r = 0;
	for (let i = 0; i < sorted.length; i++) {
		if (i && compare(sorted[i - 1], sorted[i]) !== 0) r++;
		ranks.set(sorted[i], r);
	}
	for (let i = 0; i < values.length; i++) {
		const v = values[i];
		if (v !== undefined) keys[i] = ranks.get(v) as number;
	}
}

function byComparator(
	keys: Float64Array,
	rowAt: (i: number) => unknown,
	get: (row: unknown) => unknown,
	compare: Compare<unknown, unknown>
): void {
	const present: number[] = [];
	const values = new Array<unknown>(keys.length);
	for (let i = 0; i < keys.length; i++) {
		const v = get(rowAt(i));
		values[i] = v;
		keys[i] = NaN;
		if (v !== null && v !== undefined) present.push(i);
	}
	const of = (a: number, b: number) => compare(values[a], values[b], rowAt(a), rowAt(b));
	present.sort(of);
	let r = 0;
	for (let i = 0; i < present.length; i++) {
		if (i && of(present[i - 1], present[i]) !== 0) r++;
		keys[present[i]] = r;
	}
}

/**
 * Stable sort of `order` by `keys`, with a radix sort. It gives `order` or `spare`. It changes the
 * content of `keys`.
 */
function byKey(
	order: Uint32Array<ArrayBuffer>,
	spare: Uint32Array<ArrayBuffer>,
	keys: Float64Array<ArrayBuffer>
): Uint32Array<ArrayBuffer> {
	const n = order.length;
	// A short list does not pay the fixed cost of the count tables.
	if (n < 128) {
		return order.sort((a, b) => {
			const x = keys[a];
			const y = keys[b];
			if (x < y) return -1;
			if (x > y) return 1;
			return x === y ? 0 : (x !== x ? 1 : 0) - (y !== y ? 1 : 0);
		});
	}
	let min = Infinity;
	let max = -Infinity;
	let whole = true;
	for (let i = 0; i < n; i++) {
		const v = keys[i];
		if (v !== v) continue;
		if (v < min) min = v;
		if (v > max) max = v;
		if (whole && v !== Math.floor(v)) whole = false;
	}
	let words: Uint32Array;
	let size = 1;
	let passes: [word: number, shift: number][];
	if (min > max) return order;
	if (whole && max - min < 0xffffffff) {
		words = new Uint32Array(n);
		for (let i = 0; i < n; i++) {
			const v = keys[i];
			words[i] = v !== v ? 0xffffffff : v - min;
		}
		passes = [
			[0, 0],
			[0, 16]
		];
	} else {
		// The bits of a double, changed so that their order as integers is the order of the numbers.
		words = new Uint32Array(keys.buffer, keys.byteOffset, n * 2);
		size = 2;
		const low = new Uint8Array(new Uint16Array([1]).buffer)[0] ? 0 : 1;
		const high = 1 - low;
		for (let i = 0; i < n; i++) {
			const v = keys[i];
			const at = i * 2;
			if (v !== v) {
				words[at] = words[at + 1] = 0xffffffff;
			} else if (words[at + high] >>> 31) {
				words[at] = ~words[at];
				words[at + 1] = ~words[at + 1];
			} else words[at + high] |= 0x80000000;
		}
		passes = [
			[low, 0],
			[low, 16],
			[high, 0],
			[high, 16]
		];
	}
	const count = new Uint32Array(65536);
	let from = order;
	let to = spare;
	for (const [word, shift] of passes) {
		count.fill(0);
		for (let i = 0; i < n; i++) count[(words[i * size + word] >>> shift) & 0xffff]++;
		if (count[(words[word] >>> shift) & 0xffff] === n) continue;
		let sum = 0;
		for (let d = 0; d < 65536; d++) {
			const c = count[d];
			count[d] = sum;
			sum += c;
		}
		for (let i = 0; i < n; i++) {
			const p = from[i];
			to[count[(words[p * size + word] >>> shift) & 0xffff]++] = p;
		}
		const swap = from;
		from = to;
		to = swap;
	}
	return from;
}
