import { getter, type ComputedColumn, type WithComputed } from './computed.js';
import {
	expansionTest,
	flatWriter,
	GROUP_ENTRY,
	TOTAL_ENTRY,
	type Expansion,
	type FlatList,
	type TotalPosition
} from './flat.js';
import type { Field, Present, Scalar } from './types.js';
import { compareValues, isBlank } from './values.js';

export * from './flat.js';

type By<V, R> = (value: V, row: R) => Scalar | null | undefined;
/** One level of groups: a field, or a field with a function that makes the value of the group. */
export type GroupBy<R, V = R> = {
	[K in Field<V>]: [Present<V, K>] extends [Scalar]
		? K | { field: K; by?: By<Present<V, K>, R> }
		: { field: K; by: By<Present<V, K>, R> };
}[Field<V>];

type FieldName<E> = E extends { field: infer K } ? K : E;
type GroupValue<R, E> = E extends { by: (...args: never[]) => infer B }
	? Exclude<B, undefined> | null
	: Present<R, FieldName<E>> | null;

/** One group. A test of `field` gives the type of `value`. `R` has the computed fields. */
export type Group<R, E> = E extends unknown
	? {
			readonly id: number;
			/** The group that holds this group, or -1. */
			readonly parent: number;
			readonly depth: number;
			/** A text that stays the same when the data changes. `Expansion` uses it. */
			readonly key: string;
			/** The number of rows in the group, at all levels. */
			readonly count: number;
			readonly field: FieldName<E>;
			readonly value: GroupValue<R, E>;
		}
	: never;

export type GroupSort<G> = 'ascending' | 'descending' | ((a: G, b: G) => number);
export type FlattenOptions<G> = {
	expanded?: Expansion;
	/** The place of the total of each open group. The default is `'none'`. */
	totals?: TotalPosition;
	/** The place of the total of all rows. The default is `'none'`. */
	grandTotal?: TotalPosition;
	/** The order of the groups. The default is the order in which the rows give them. */
	sort?: GroupSort<G>;
	/** `false` shows only the groups and the totals. */
	leaves?: boolean;
};

export type GroupOptions<R> = {
	/** The rows and their order, for example the result of a filter and a sort. */
	indexes?: Uint32Array;
	filter?: (row: R) => boolean;
	/** The values of the first level that always have a group, also without rows. */
	keep?: readonly Scalar[];
};

/** Gives the id of an empty group of one parent, for a new group of the same parent. */
export type ReuseGroup = (inside: Map<unknown, number>) => number | undefined;

/** What `transaction.ts` reads and changes. An application does not use it. */
export type GroupInternals<R> = {
	/** The number of rows of each group. */
	readonly infos: readonly { readonly count: number; readonly kept?: boolean }[];
	/** The groups inside each group, by their value. Slot 0 holds the top level. */
	readonly children: Map<unknown, number>[];
	/** `true` when `indexes` gave the order: a new row goes to its end. */
	readonly appends: boolean;
	/** Counts the row in the group of its values, and gives the group. */
	place(index: number, row: R): number;
	/** Takes a new list of rows. `arrange` runs before the next flat list. */
	load(
		rows: readonly R[],
		rowGroup: Int32Array<ArrayBuffer>,
		order: Uint32Array,
		reuse?: ReuseGroup,
		arrange?: () => void
	): void;
};

export type Grouping<R, E, V = R> = {
	readonly groupCount: number;
	readonly parents: Int32Array;
	/** The leaf group of each row. -2 is a row that does not pass. */
	readonly rowGroup: Int32Array;
	readonly order: Uint32Array;
	group(id: number): Group<V, E>;
	flatten(options?: FlattenOptions<Group<V, E>>): FlatList;
	/** Moves one row to its group after a change. The cost depends on the number of levels. */
	update(index: number, row?: R): void;
	remove(index: number): void;
	readonly internals: GroupInternals<R>;
};

type Level = { field: string; by?: By<unknown, unknown> };
type Info = {
	id: number;
	parent: number;
	depth: number;
	key: string;
	count: number;
	field: string;
	value: Scalar | null;
	/** The group of a value of `keep`. Another value does not take its place. */
	kept?: boolean;
};

function keyText(v: Scalar | null): string {
	if (v === null) return 'null';
	if (typeof v === 'string') return JSON.stringify(v);
	if (typeof v === 'bigint') return `${v}n`;
	return v instanceof Date ? `d${v.getTime()}` : String(v);
}

/** Puts the rows in groups, one level for each entry of `by`. */
export function groupRows<
	R,
	const G extends readonly GroupBy<NoInfer<R>, WithComputed<NoInfer<R>, NoInfer<C>>>[],
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	by: G,
	{ indexes, filter, computed, keep }: GroupOptions<NoInfer<R>> & { computed?: C } = {}
): Grouping<R, G[number], WithComputed<R, C>> {
	const levels = (by as readonly (string | Level)[]).map((given) => {
		const level = typeof given === 'string' ? ({ field: given } as Level) : given;
		return { field: level.field, by: level.by, get: getter(level.field, computed) };
	});
	const infos: Info[] = [];
	let parents = new Int32Array(16);
	// The groups inside each group, by their value. Slot 0 holds the top level.
	const children: Map<unknown, number>[] = [new Map()];

	let reuse: ReuseGroup | undefined;

	/** The group of a value inside a group. It makes the group when there is none. */
	const childOf = (group: number, d: number, v: unknown): number => {
		const value = isBlank(v) ? null : (v as Scalar);
		const lookup = value instanceof Date ? `\u0000${value.getTime()}` : value;
		const map = children[group + 1];
		let child = map.get(lookup);
		if (child !== undefined) return child;
		child = reuse?.(map) ?? infos.length;
		if (child === infos.length) {
			if (child === parents.length) {
				const next = new Int32Array(child * 2);
				next.set(parents);
				parents = next;
			}
			children.push(new Map());
		}
		parents[child] = group;
		const above = group < 0 ? '' : infos[group].key;
		infos[child] = {
			id: child,
			parent: group,
			depth: d,
			key: `${above}\u001f${keyText(value)}`,
			count: 0,
			field: levels[d].field,
			value
		};
		map.set(lookup, child);
		return child;
	};
	const leafOf = (row: R): number => {
		let group = -1;
		for (let d = 0; d < levels.length; d++) {
			const level = levels[d];
			let v = level.get(row) as Scalar | null | undefined;
			if (level.by && !isBlank(v)) v = level.by(v, row);
			group = childOf(group, d, v);
		}
		return group;
	};
	if (keep && levels.length) for (const value of keep) infos[childOf(-1, 0, value)].kept = true;

	let rows = items;
	let rowGroup = new Int32Array(items.length).fill(-2);
	const total = indexes ? indexes.length : items.length;
	let order = indexes ?? new Uint32Array(total);
	if (!indexes) for (let i = 0; i < total; i++) order[i] = i;
	for (let k = 0; k < total; k++) {
		const i = order[k];
		const row = items[i];
		if (filter && !filter(row)) continue;
		const g = leafOf(row);
		rowGroup[i] = g;
		if (g >= 0) infos[g].count++;
	}
	for (let g = infos.length - 1; g >= 0; g--)
		if (parents[g] >= 0) infos[parents[g]].count += infos[g].count;

	// The rows of each group, in order. A change makes them again.
	let buckets: { start: Int32Array; rows: Uint32Array } | undefined;
	const bucket = () => {
		if (buckets) return buckets;
		const start = new Int32Array(infos.length + 2);
		for (let k = 0; k < order.length; k++) {
			const g = rowGroup[order[k]];
			if (g !== -2) start[g + 2]++;
		}
		for (let s = 2; s < start.length; s++) start[s] += start[s - 1];
		const list = new Uint32Array(start[start.length - 1]);
		const next = start.slice();
		for (let k = 0; k < order.length; k++) {
			const i = order[k];
			const g = rowGroup[i];
			if (g !== -2) list[next[g + 1]++] = i;
		}
		return (buckets = { start, rows: list });
	};

	const count = (from: number, by: number) => {
		for (let g = from; g >= 0; g = parents[g]) infos[g].count += by;
	};
	const move = (index: number, to: number) => {
		const from = rowGroup[index];
		if (from === to) return;
		count(from, -1);
		count(to, 1);
		rowGroup[index] = to;
		buckets = undefined;
	};
	const groupOf = (row: R) => (filter && !filter(row) ? -2 : leafOf(row));
	/** The rows of the order, when a change needs them. */
	let listed: Set<number> | undefined;
	/** A row that was not in `indexes` goes to the end of the order. */
	const list = (index: number) => {
		if (!indexes) return;
		listed ??= new Set(order);
		if (listed.has(index)) return;
		listed.add(index);
		const next = new Uint32Array(order.length + 1);
		next.set(order);
		next[order.length] = index;
		order = next;
		buckets = undefined;
	};
	/** Puts the groups in the order of their first rows, after a change of the list. */
	let arrange: (() => void) | undefined;

	const flatten = ({
		expanded,
		totals = 'none',
		grandTotal = 'none',
		sort,
		leaves = true
	}: FlattenOptions<Info> = {}): FlatList => {
		arrange?.();
		arrange = undefined;
		const { start, rows: inOrder } = bucket();
		const open = expansionTest(expanded);
		const out = flatWriter(inOrder.length + infos.length * 2 + 1);
		const compare =
			typeof sort === 'function'
				? sort
				: sort &&
					((a: Info, b: Info) => {
						if (a.value === null || b.value === null)
							return (a.value === null ? 1 : 0) - (b.value === null ? 1 : 0);
						return compareValues(a.value, b.value) * (sort === 'ascending' ? 1 : -1);
					});
		const emit = (group: number, depth: number, parent: number) => {
			const inside: Info[] = [];
			for (const id of children[group + 1].values())
				if (infos[id].count || infos[id].kept) inside.push(infos[id]);
			if (compare) inside.sort(compare);
			for (const info of inside) {
				const at = out.push(GROUP_ENTRY, depth, -1, info.id, parent);
				if (!open(info.key, depth)) continue;
				if (totals === 'top') out.push(TOTAL_ENTRY, depth + 1, -1, info.id, at);
				emit(info.id, depth + 1, at);
				if (totals === 'bottom') out.push(TOTAL_ENTRY, depth + 1, -1, info.id, at);
			}
			if (leaves)
				out.rows(depth, inOrder.subarray(start[group + 1], start[group + 2]), group, parent);
		};
		if (grandTotal === 'top') out.push(TOTAL_ENTRY, 0, -1, -1, -1);
		emit(-1, 0, -1);
		if (grandTotal === 'bottom') out.push(TOTAL_ENTRY, 0, -1, -1, -1);
		return out.done();
	};

	const grouping = {
		get groupCount() {
			return infos.length;
		},
		get parents() {
			return parents;
		},
		get rowGroup() {
			return rowGroup;
		},
		get order() {
			return order;
		},
		group: (id: number) => infos[id],
		flatten,
		update(index: number, row: R = rows[index]) {
			const to = groupOf(row);
			move(index, to);
			if (to !== -2) list(index);
		},
		remove(index: number) {
			move(index, -2);
		},
		internals: {
			infos,
			children,
			appends: indexes !== undefined,
			place(index: number, row: R) {
				const to = groupOf(row);
				move(index, to);
				return to;
			},
			load(next, groups, positions, spare, sorter) {
				rows = next;
				rowGroup = groups;
				order = positions;
				reuse = spare;
				arrange = sorter;
				buckets = listed = undefined;
			}
		} satisfies GroupInternals<R>
	};
	// The types of the public groups come from `by`, which the code reads as plain texts.
	return grouping as unknown as Grouping<R, G[number], WithComputed<R, C>>;
}
