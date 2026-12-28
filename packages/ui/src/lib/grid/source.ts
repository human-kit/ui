export type Key = string | number;
/** Where the data comes from. The grid does not copy it. */
export interface Source<T> {
	readonly length: number;
	/** `undefined` is a row that did not load. The grid shows it as busy. */
	row(i: number): T | undefined;
	key(i: number): Key;
	value(i: number, field: string): unknown;
	/** The position of the row with this key, or -1. Without it, the grid reads the keys one by one. */
	indexOf?(key: Key): number;
}
export function arraySource<T>(
	rows: readonly T[],
	getKey: (row: T, i: number) => Key = (r) => (r as { id: Key }).id
): Source<T> {
	return {
		length: rows.length,
		row: (i) => rows[i],
		key: (i) => {
			const r = rows[i];
			return r === undefined ? i : getKey(r, i);
		},
		value: (i, f) => (rows[i] as Record<string, unknown> | undefined)?.[f]
	};
}
type Num = Float64Array | Float32Array | Int32Array | Uint32Array | Uint16Array | Uint8Array;
/**
 * Keeps the data by column: numbers in typed arrays, and texts in a dictionary. Use it for millions of rows.
 * It reads an iterable, so all the objects are not in memory at the same time.
 */
export function columnar<T extends object>(
	rows: Iterable<T>,
	length: number,
	keyField = 'id'
): Source<T> {
	type Col = {
		num: Num | null;
		code: Uint32Array | Uint16Array | Uint8Array | null;
		dict: unknown[];
		seen: Map<unknown, number> | null;
	};
	const cols = new Map<string, Col>();
	let n = 0;
	const toCodes = (c: Col, upto: number) => {
		c.code = new Uint8Array(length);
		c.seen = new Map();
		c.dict = [];
		const old = c.num;
		c.num = null;
		if (old) for (let i = 0; i < upto; i++) put(c, i, Number.isNaN(old[i]) ? null : old[i]);
	};
	const put = (c: Col, i: number, v: unknown) => {
		let k = c.seen!.get(v);
		if (k === undefined) {
			k = c.dict.push(v) - 1;
			c.seen!.set(v, k);
			if (k === 256) c.code = Uint16Array.from(c.code!);
			else if (k === 65536) c.code = Uint32Array.from(c.code!);
		}
		c.code![i] = k;
	};
	const blank = (): Col => {
		const c: Col = { num: null, code: null, dict: [], seen: null };
		return c;
	};
	for (const r of rows) {
		if (n >= length) break;
		for (const f in r) {
			const v = (r as Record<string, unknown>)[f];
			let c = cols.get(f);
			if (!c) {
				cols.set(f, (c = blank()));
				if (typeof v === 'number') {
					c.num = new Float64Array(length).fill(NaN);
				} else {
					toCodes(c, 0);
					for (let i = 0; i < n; i++) put(c, i, undefined);
				}
			}
			if (c.num) {
				if (typeof v === 'number') {
					c.num[n] = v;
					continue;
				}
				if (v == null) continue;
				toCodes(c, n);
			}
			put(c, n, v);
		}
		n++;
	}
	for (const c of cols.values()) {
		c.seen = null;
		if (c.num) {
			// the smallest type that loses no information
			let int = true,
				lo = 0,
				hi = 0;
			for (let i = 0; i < n; i++) {
				const v = c.num[i];
				if (v !== Math.trunc(v) || Object.is(v, -0)) {
					int = false;
					break;
				}
				if (v < lo) lo = v;
				if (v > hi) hi = v;
			}
			if (int && lo >= 0 && hi < 256) c.num = Uint8Array.from(c.num);
			else if (int && lo >= 0 && hi < 65536) c.num = Uint16Array.from(c.num);
			else if (int && lo >= -2147483648 && hi <= 2147483647) c.num = Int32Array.from(c.num);
		}
	}
	const value = (i: number, f: string) => {
		const c = cols.get(f);
		if (!c) return undefined;
		if (c.num) {
			const v = c.num[i];
			return Number.isNaN(v) ? null : v;
		}
		return c.dict[c.code![i]];
	};
	return {
		length: n,
		value,
		key: (i) => value(i, keyField) as Key,
		row: (i) => {
			const o: Record<string, unknown> = {};
			for (const f of cols.keys()) o[f] = value(i, f);
			return o as T;
		}
	};
}
/** One bit for each row: 125 KB for 1M rows. */
export class Bits {
	w: Uint32Array;
	constructor(public n: number) {
		this.w = new Uint32Array((n + 31) >>> 5);
	}
	has(i: number) {
		return ((this.w[i >>> 5] >>> (i & 31)) & 1) === 1;
	}
	set(i: number) {
		this.w[i >>> 5] |= 1 << (i & 31);
	}
	del(i: number) {
		this.w[i >>> 5] &= ~(1 << (i & 31));
	}
	clone() {
		const b = new Bits(0);
		b.n = this.n;
		b.w = this.w.slice();
		return b;
	}
	equals(o: Bits) {
		if (o.n !== this.n) return false;
		for (let k = 0; k < this.w.length; k++) if (this.w[k] !== o.w[k]) return false;
		return true;
	}
	/** The number of bits in `this & ~a & ~b & m`. */
	count(a?: Bits | null, b?: Bits | null, m?: Bits | null) {
		let t = 0;
		for (let k = 0; k < this.w.length; k++) {
			let v = this.w[k];
			if (!v) continue;
			if (a) v &= ~a.w[k];
			if (b) v &= ~b.w[k];
			if (m) v &= m.w[k];
			v -= (v >>> 1) & 0x55555555;
			v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
			t += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
		}
		return t;
	}
	*[Symbol.iterator]() {
		for (let k = 0; k < this.w.length; k++) {
			let v = this.w[k];
			while (v) {
				const l = 31 - Math.clz32(v & -v);
				yield k * 32 + l;
				v &= v - 1;
			}
		}
	}
}
/**
 * A stable sort of indexes. Numbers, dates and booleans use a radix sort. Texts get a rank from their
 * unique values, and then the same radix sort. The empty values are always last.
 */
export function sortIndex(
	ids: Uint32Array,
	get: (i: number) => unknown,
	desc: boolean,
	locale?: string
): Uint32Array {
	const N = ids.length,
		a = new Uint32Array(N),
		tail: number[] = [],
		num = new Float64Array(N);
	let n = 0,
		str: unknown[] | null = null;
	for (let k = 0; k < N; k++) {
		let v = get(ids[k]);
		if (v instanceof Date) v = v.getTime();
		else if (typeof v === 'boolean') v = +v;
		else if (typeof v === 'bigint') v = Number(v);
		if (v == null || v === '' || v !== v) {
			tail.push(ids[k]);
			continue;
		}
		if (typeof v !== 'number') {
			if (!str) {
				str = new Array(N);
				for (let j = 0; j < n; j++) str[j] = num[j];
			}
		}
		if (str) str[n] = v;
		else num[n] = v as number;
		a[n++] = ids[k];
	}
	if (str) {
		const uniq = new Map<string, number>();
		for (let j = 0; j < n; j++) uniq.set(String(str[j]), 0);
		const cmp = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' }).compare,
			all = [...uniq.keys()].sort(cmp);
		let r = 0;
		all.forEach((s, j) => {
			if (j && cmp(all[j - 1], s) !== 0) r++;
			uniq.set(s, r);
		});
		for (let j = 0; j < n; j++) num[j] = uniq.get(String(str[j]))!;
	}
	let lo = Infinity,
		hi = -Infinity,
		int = true;
	for (let j = 0; j < n; j++) {
		const v = num[j];
		if (v < lo) lo = v;
		if (v > hi) hi = v;
		if (int && v !== Math.floor(v)) int = false;
	}
	const small = int && hi - lo < 4294967296,
		L = new Uint32Array(n),
		H = small ? null : new Uint32Array(n);
	if (small) for (let j = 0; j < n; j++) L[j] = desc ? hi - num[j] : num[j] - lo;
	else {
		const bits = new Uint32Array(num.buffer);
		for (let j = 0; j < n; j++) {
			if (num[j] === 0) num[j] = 0;
			let l = bits[2 * j],
				h = bits[2 * j + 1];
			if (h >>> 31) {
				h = ~h;
				l = ~l;
			} else h |= 0x80000000;
			L[j] = desc ? ~l : l;
			H![j] = desc ? ~h : h;
		}
	}
	let p = new Uint32Array(n),
		q = new Uint32Array(n);
	for (let j = 0; j < n; j++) p[j] = j;
	const B = n < 20000 ? 8 : 16,
		M = (1 << B) - 1,
		hist = new Uint32Array(M + 1);
	for (const K of H ? [L, H] : [L])
		for (let s = 0; s < 32; s += B) {
			hist.fill(0);
			for (let j = 0; j < n; j++) hist[(K[j] >>> s) & M]++;
			if (n && hist[(K[0] >>> s) & M] === n) continue;
			let t = 0;
			for (let j = 0; j <= M; j++) {
				const v = hist[j];
				hist[j] = t;
				t += v;
			}
			for (let j = 0; j < n; j++) {
				const x = p[j];
				q[hist[(K[x] >>> s) & M]++] = x;
			}
			[p, q] = [q, p];
		}
	const out = new Uint32Array(N);
	for (let j = 0; j < n; j++) out[j] = a[p[j]];
	out.set(tail, n);
	return out;
}
/** Row heights with a Fenwick tree: read a position, find a row, and change a height in O(log n). */
export class Heights {
	private t: Float64Array;
	private top2 = 1;
	total = 0;
	constructor(
		public n: number,
		private h: (p: number) => number
	) {
		this.t = new Float64Array(n + 1);
		while (this.top2 * 2 <= n) this.top2 *= 2;
		for (let p = 1; p <= n; p++) {
			const v = h(p - 1);
			this.total += v;
			this.t[p] += v;
			const q = p + (p & -p);
			if (q <= n) this.t[q] += this.t[p];
		}
	}
	at(p: number) {
		return this.h(p);
	}
	top(p: number) {
		let s = 0;
		for (; p > 0; p -= p & -p) s += this.t[p];
		return s;
	}
	add(p: number, d: number) {
		this.total += d;
		for (p++; p <= this.n; p += p & -p) this.t[p] += d;
	}
	find(y: number) {
		let p = 0;
		for (let k = this.top2; k; k >>= 1)
			if (p + k <= this.n && this.t[p + k] <= y) {
				p += k;
				y -= this.t[p];
			}
		return Math.max(0, Math.min(this.n - 1, p));
	}
}
/** A real `Set` that reads the keys only when something asks for them. */
export class KeySet extends Set<Key> {
	#read: (() => Iterable<Key>) | null;
	#n: number;
	constructor(size: number, read: () => Iterable<Key>) {
		super();
		this.#n = size;
		this.#read = read;
	}
	#fill() {
		if (this.#read) {
			const r = this.#read;
			this.#read = null;
			for (const k of r()) super.add(k);
		}
		return this;
	}
	override get size() {
		return this.#read ? this.#n : super.size;
	}
	override has(k: Key) {
		return this.#fill() && super.has(k);
	}
	override add(k: Key) {
		this.#fill();
		return super.add(k);
	}
	override delete(k: Key) {
		this.#fill();
		return super.delete(k);
	}
	override clear() {
		this.#read = null;
		super.clear();
	}
	override forEach(f: (v: Key, k: Key, s: Set<Key>) => void, self?: unknown) {
		this.#fill();
		super.forEach(f, self);
	}
	override values() {
		this.#fill();
		return super.values();
	}
	override keys() {
		this.#fill();
		return super.keys();
	}
	override entries() {
		this.#fill();
		return super.entries();
	}
	override [Symbol.iterator]() {
		return this.values();
	}
	toSet() {
		return new Set<Key>(this);
	}
}
/** A column with `accessorKey` and no `id` takes the name of the field as its id. */
export const withIds = <C extends { id?: string; accessorKey?: string }>(columns: readonly C[]) =>
	columns.map((c) => (c.id === undefined ? { ...c, id: c.accessorKey! } : c)) as (C & {
		id: string;
	})[];
