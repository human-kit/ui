import type { FieldOf, Key, Value } from './types.js';
import { read } from './values.js';

export type Changes<R, K> = {
	/** New rows. A row whose key exists goes to `duplicates`. */
	add?: readonly R[];
	/** Rows that replace the rows with the same key. */
	update?: readonly R[];
	/** The keys of the rows to remove. */
	remove?: readonly K[];
};

export type Changed<R, K> = {
	/** A new list. The input does not change. Without changes it is the input. */
	items: readonly R[];
	/** Positions in `items`. */
	added: number[];
	updated: number[];
	/** Positions in the input. */
	removed: number[];
	/** Keys of `update` and `remove` that no row has. */
	missing: K[];
	duplicates: K[];
};

type Options = {
	/** The position of the new rows. The default is the end. */
	at?: number;
};

/** Adds, replaces and removes rows by their key: the field `id`, or the `key` of the options. */
export function applyChanges<R extends { id: Key }>(
	items: readonly R[],
	changes: Changes<NoInfer<R>, NoInfer<R>['id']>,
	options?: Options
): Changed<R, R['id']>;
export function applyChanges<R, F extends FieldOf<NoInfer<R>, Key>>(
	items: readonly R[],
	changes: Changes<NoInfer<R>, Value<NoInfer<R>, NoInfer<F>>>,
	options: Options & { key: F }
): Changed<R, Value<R, F>>;
export function applyChanges<R, K extends Key>(
	items: readonly R[],
	changes: Changes<NoInfer<R>, NoInfer<K>>,
	options: Options & { key: (row: NoInfer<R>) => K }
): Changed<R, K>;
export function applyChanges<R>(
	items: readonly R[],
	{ add = [], update = [], remove = [] }: Changes<R, unknown>,
	{ key = 'id', at }: { key?: string | ((row: R) => Key); at?: number } = {}
): Changed<R, unknown> {
	const keyOf = typeof key === 'function' ? key : (row: R) => read(row, key) as Key;
	const removes = new Set<unknown>(remove);
	const replaces = new Map<unknown, R>();
	for (const row of update) replaces.set(keyOf(row), row);
	const adds = new Map<unknown, R>();
	const duplicates: unknown[] = [];
	for (const row of add) {
		const k = keyOf(row);
		if (adds.has(k)) duplicates.push(k);
		else adds.set(k, row);
	}
	const removed: number[] = [];
	const replaced: [position: number, row: R][] = [];
	const found = new Set<unknown>();
	// One pass finds each key, so the list needs no map of its keys. Without new rows, it stops at the
	// last key: a key is in one row only.
	const wanted = removes.size + replaces.size;
	for (let i = 0; i < items.length && (adds.size || found.size < wanted); i++) {
		const k = keyOf(items[i]);
		if (removes.size && removes.has(k)) {
			removed.push(i);
			found.add(k);
			continue;
		}
		const next = replaces.size ? replaces.get(k) : undefined;
		if (next !== undefined) {
			replaced.push([i - removed.length, next]);
			found.add(k);
		}
		if (adds.size && adds.delete(k)) duplicates.push(k);
	}
	const missing = [...removes, ...replaces.keys()].filter((k) => !found.has(k));

	let next = items as R[];
	if (removed.length) {
		next = new Array<R>(items.length - removed.length);
		for (let i = 0, r = 0, o = 0; i < items.length; i++) {
			if (removed[r] === i) r++;
			else next[o++] = items[i];
		}
	}
	if (next === items && (replaced.length || adds.size)) next = items.slice();
	const updated: number[] = [];
	for (const [position, row] of replaced) {
		next[position] = row;
		updated.push(position);
	}
	const added: number[] = [];
	if (adds.size) {
		const start = Math.max(0, Math.min(at ?? next.length, next.length));
		next = next.slice(0, start).concat([...adds.values()], next.slice(start));
		for (let i = 0; i < adds.size; i++) added.push(start + i);
		for (let i = 0; i < updated.length; i++) if (updated[i] >= start) updated[i] += adds.size;
	}
	return { items: next, added, updated, removed, missing, duplicates };
}
