import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import type { Field, Present } from './types.js';
import { compareValues } from './values.js';

export type AggregateName = 'sum' | 'avg' | 'min' | 'max' | 'count' | 'first' | 'last';

/**
 * A custom aggregate. Make it with `defineAggregate`. `merge` must give the same result in each order,
 * and it must not change its arguments.
 */
export type CustomAggregate<O> = {
	from(value: never, row: never): unknown;
	merge(a: never, b: never): unknown;
	result(state: never): O;
};

/** The aggregates that values of type `V` accept. */
export type AggregateFor<V> =
	| 'count'
	| 'first'
	| 'last'
	| ([V] extends [never]
			? never
			: [V] extends [number]
				? 'sum' | 'avg' | 'min' | 'max'
				: [V] extends [bigint]
					? 'sum' | 'min' | 'max'
					: [V] extends [string]
						? 'min' | 'max'
						: [V] extends [Date]
							? 'min' | 'max'
							: never);

export type Measure<R> =
	| { fn: 'count'; field?: Field<R> }
	| {
			[K in Field<R>]: {
				field: K;
				fn: AggregateFor<Present<R, K>> | CustomAggregate<unknown>;
			};
	  }[Field<R>];

/** A name that is a field takes the short form `{ total: 'sum' }`. */
export type MeasureMap<R, M> = {
	[N in keyof M]: N extends Field<R> ? AggregateFor<Present<R, N>> | Measure<R> : Measure<R>;
};

type NamedResult<F, V> = F extends 'count'
	? number
	: F extends 'sum'
		? [V] extends [bigint]
			? bigint
			: number
		: F extends 'avg'
			? number | null
			: V | null;

type ResultOf<R, N, D> = D extends AggregateName
	? NamedResult<D, Present<R, N>>
	: D extends { fn: infer F; field?: infer K }
		? F extends AggregateName
			? NamedResult<F, Present<R, K>>
			: F extends CustomAggregate<infer O>
				? O | null
				: never
		: never;

export type Aggregated<R, M> = { -readonly [N in keyof M]: ResultOf<R, N, M[N]> };

/** The groups of the rows. `groupRows` and the tree functions give one. */
export type Hierarchy = {
	readonly groupCount: number;
	/** The parent of each group, or -1. A parent has a smaller number than its children. */
	readonly parents: Int32Array;
	/** The group of each row. -1 is no group, and -2 is a row that does not count. */
	readonly rowGroup: Int32Array;
	/** The order of the rows, which `first` and `last` use. */
	readonly order?: Uint32Array;
};

export type Aggregates<R, Out> = {
	/** The values of one group. -1 gives the values of all rows. */
	get(group: number): Out;
	value<N extends keyof Out>(group: number, name: N): Out[N];
	total(): Out;
	/**
	 * Reads one row again, after a change of its values or of its group. The cost depends on the depth
	 * of the row. Update the grouping before the aggregates.
	 */
	update(index: number, row?: R): void;
	readonly internals: AggregateInternals<R>;
};

/** What `transaction.ts` reads and changes. An application does not use it. */
export type AggregateInternals<R> = {
	readonly hierarchy: Hierarchy;
	/** The rows that the values came from. */
	list: readonly R[];
	/** The id of the row at each position. Without it, the id is the position. */
	ids?: Int32Array<ArrayBuffer>;
	/** The order of each row, by id, for `first` and `last`. */
	keys?: Float64Array<ArrayBuffer>;
	/** Rows that `update` gave, by id, and that the list does not hold. */
	readonly changed: Map<number, R>;
	/** Ids of removed rows, and the number of ids that exist. */
	readonly free: number[];
	used: number;
	/** Takes one row to its group, with its new value. Without `row`, the row goes away. */
	shift(id: number, group: number, row: R | undefined): void;
};

/** A custom aggregate for one field. The types of `from` give the type of the state. */
export function defineAggregate<
	R,
	K extends Field<WithComputed<R, NoInfer<C>>>,
	S,
	O = S,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	_items: readonly R[],
	definition: {
		field: K;
		from: (value: Present<WithComputed<R, NoInfer<C>>, K>, row: R) => S;
		merge: (a: NoInfer<S>, b: NoInfer<S>) => NoInfer<S>;
		result?: (state: NoInfer<S>) => O;
	},
	_options?: { computed?: C }
): { field: K; fn: CustomAggregate<O> } {
	const { field, from, merge, result = (state: S) => state as unknown as O } = definition;
	return { field, fn: { from, merge, result } };
}

/** `undefined` is a state without values. */
type State = unknown;

/** The values of one measure, for each slot. Slot 0 is all rows, and slot `g + 1` is the group `g`. */
type Kernel = {
	grow(slots: number): void;
	add(slot: number, row: number): void;
	fold(into: number, from: number): void;
	get(slot: number): unknown;
	/**
	 * Reads the new value of a row, and keeps the old one for `delta`. A removed row has no value: then
	 * `row` is `undefined`.
	 */
	read(index: number, row: unknown): void;
	/** Changes a slot without the other members. `false` when it cannot. */
	delta(slot: number, removes: boolean, adds: boolean): boolean;
	lift(index: number): State;
	state(slot: number): State;
	put(slot: number, state: State): void;
	merge(a: State, b: State): State;
};

function resize(array: Float64Array<ArrayBuffer>, size: number, fill: number) {
	if (size <= array.length) return array;
	const next = new Float64Array(Math.max(size, Math.ceil(array.length * 1.25))).fill(fill);
	next.set(array);
	return next;
}

/** A longer copy, for the ids of new rows. */
function widen(array: Int32Array<ArrayBuffer>, size: number, fill: number) {
	const next = new Int32Array(Math.ceil(size * 1.25) + 16).fill(fill);
	next.set(array);
	return next;
}

/** `sum`, `avg` and `count` of numbers. A change applies as a difference. */
function totals(
	name: 'sum' | 'avg' | 'count',
	n: number,
	extract: (row: unknown) => number,
	items: readonly unknown[]
): Kernel {
	let column = new Float64Array(n);
	for (let i = 0; i < n; i++) column[i] = extract(items[i]);
	let sums = new Float64Array(0);
	let counts = new Float64Array(0);
	let before = NaN;
	let after = NaN;
	return {
		grow(slots) {
			sums = resize(sums, slots, 0);
			counts = resize(counts, slots, 0);
		},
		add(slot, i) {
			const v = column[i];
			if (v === v) {
				sums[slot] += v;
				counts[slot]++;
			}
		},
		fold(into, from) {
			sums[into] += sums[from];
			counts[into] += counts[from];
		},
		get(slot) {
			if (name === 'count') return counts[slot];
			if (name === 'sum') return sums[slot];
			return counts[slot] ? sums[slot] / counts[slot] : null;
		},
		read(i, row) {
			column = resize(column, i + 1, NaN);
			before = column[i];
			after = column[i] = row === undefined ? NaN : extract(row);
		},
		delta(slot, removes, adds) {
			const out = removes && before === before;
			const into = adds && after === after;
			if (
				(out && !Number.isFinite(before)) ||
				(into && !Number.isFinite(after)) ||
				!Number.isFinite(sums[slot])
			)
				return false;
			sums[slot] += (into ? after : 0) - (out ? before : 0);
			counts[slot] += (into ? 1 : 0) - (out ? 1 : 0);
			if (!counts[slot]) sums[slot] = 0;
			return true;
		},
		lift: (i) => (column[i] === column[i] ? [column[i], 1] : undefined),
		state: (slot) => (counts[slot] ? [sums[slot], counts[slot]] : undefined),
		put(slot, state) {
			const [sum, count] = (state as [number, number] | undefined) ?? [0, 0];
			sums[slot] = sum;
			counts[slot] = count;
		},
		merge(a, b) {
			const x = a as [number, number];
			const y = b as [number, number];
			return [x[0] + y[0], x[1] + y[1]];
		}
	};
}

/** `min` and `max` of numbers. `max` keeps the values with the sign changed. */
function extreme(
	sign: 1 | -1,
	n: number,
	valueOf: (row: unknown) => unknown,
	items: readonly unknown[]
): Kernel {
	const extract = (row: unknown) => {
		const v = valueOf(row);
		return typeof v === 'number' ? v * sign : NaN;
	};
	let column = new Float64Array(n);
	for (let i = 0; i < n; i++) column[i] = extract(items[i]);
	let best = new Float64Array(0);
	let counts = new Float64Array(0);
	let before = NaN;
	let after = NaN;
	return {
		grow(slots) {
			best = resize(best, slots, Infinity);
			counts = resize(counts, slots, 0);
		},
		add(slot, i) {
			const v = column[i];
			if (v === v) {
				if (v < best[slot]) best[slot] = v;
				counts[slot]++;
			}
		},
		fold(into, from) {
			if (best[from] < best[into]) best[into] = best[from];
			counts[into] += counts[from];
		},
		get: (slot) => (counts[slot] ? best[slot] * sign : null),
		read(i, row) {
			column = resize(column, i + 1, NaN);
			before = column[i];
			after = column[i] = row === undefined ? NaN : extract(row);
		},
		delta(slot, removes, adds) {
			const out = removes && before === before;
			const into = adds && after === after;
			// The old value was the best, and the new one is not as good: read the other members.
			if (out && before <= best[slot] && !(into && after <= before)) return false;
			counts[slot] += (into ? 1 : 0) - (out ? 1 : 0);
			if (into && after < best[slot]) best[slot] = after;
			if (!counts[slot]) best[slot] = Infinity;
			return true;
		},
		lift: (i) => (column[i] === column[i] ? [column[i], 1] : undefined),
		state: (slot) => (counts[slot] ? [best[slot], counts[slot]] : undefined),
		put(slot, state) {
			const [value, count] = (state as [number, number] | undefined) ?? [Infinity, 0];
			best[slot] = value;
			counts[slot] = count;
		},
		merge(a, b) {
			const x = a as [number, number];
			const y = b as [number, number];
			return [x[0] < y[0] ? x[0] : y[0], x[1] + y[1]];
		}
	};
}

/** Each other aggregate. A change reads the members of the groups of the row again. */
function states(
	column: unknown[],
	extract: (row: unknown) => unknown,
	lift: (index: number) => State,
	merge: (a: State, b: State) => State,
	result: (state: State) => unknown,
	/** A custom aggregate keeps the row of each value. */
	rows?: unknown[]
): Kernel {
	const slots: State[] = [];
	const join = (a: State, b: State) => (a === undefined ? b : b === undefined ? a : merge(a, b));
	return {
		grow(size) {
			while (slots.length < size) slots.push(undefined);
		},
		add(slot, i) {
			slots[slot] = join(slots[slot], lift(i));
		},
		fold(into, from) {
			slots[into] = join(slots[into], slots[from]);
		},
		get: (slot) => result(slots[slot]),
		read(i, row) {
			column[i] = row === undefined ? undefined : extract(row);
			if (rows) rows[i] = row;
		},
		delta: () => false,
		lift,
		state: (slot) => slots[slot],
		put(slot, state) {
			slots[slot] = state;
		},
		merge
	};
}

/** The members of one group as a binary tree of merged states. A change costs the height of the tree. */
class MergeTree {
	private slots = new Map<number, number>();
	private nodes: State[];
	private size = 2;
	constructor(
		private merge: (a: State, b: State) => State,
		members: readonly number[],
		stateOf: (member: number) => State
	) {
		while (this.size < members.length * 2) this.size *= 2;
		this.nodes = new Array<State>(this.size * 2);
		for (let i = 0; i < members.length; i++) {
			this.slots.set(members[i], i);
			this.nodes[this.size + i] = stateOf(members[i]);
		}
		this.build();
	}
	private build(): void {
		for (let i = this.size - 1; i > 0; i--) this.join(i);
	}
	private join(i: number): void {
		const a = this.nodes[i * 2];
		const b = this.nodes[i * 2 + 1];
		this.nodes[i] = a === undefined ? b : b === undefined ? a : this.merge(a, b);
	}
	set(member: number, state: State): void {
		let slot = this.slots.get(member);
		if (slot === undefined) {
			slot = this.slots.size;
			this.slots.set(member, slot);
			if (slot === this.size) {
				const leaves = this.nodes.slice(this.size);
				this.size *= 2;
				this.nodes = new Array<State>(this.size * 2);
				for (let i = 0; i < leaves.length; i++) this.nodes[this.size + i] = leaves[i];
				this.build();
			}
		}
		let at = this.size + slot;
		this.nodes[at] = state;
		for (at >>= 1; at > 0; at >>= 1) this.join(at);
	}
	get root(): State {
		return this.nodes[1];
	}
}

const blank = (v: unknown) =>
	v === null || v === undefined || v !== v || (v instanceof Date && Number.isNaN(v.getTime()));

type Definition = { field?: string; fn: AggregateName | CustomAggregate<unknown> };

/** Makes the values of each group, from the leaf groups to all rows. */
export function aggregate<
	R,
	const M extends MeasureMap<WithComputed<NoInfer<R>, NoInfer<C>>, M>,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	hierarchy: Hierarchy,
	items: readonly R[],
	measures: M,
	{ computed }: { computed?: C } = {}
): Aggregates<R, Aggregated<WithComputed<R, C>, M>> {
	type Out = Aggregated<WithComputed<R, C>, M>;
	const n = hierarchy.rowGroup.length;
	const order = hierarchy.order;
	/** The slot of each row, by id, or -1 for a row that does not count. */
	let at = new Int32Array(n);
	for (let i = 0; i < n; i++) {
		const g = hierarchy.rowGroup[i];
		at[i] = g === -2 ? -1 : g + 1;
	}
	// Each row has an id that stays when rows come and go. At the start, the id is the position.
	const state: AggregateInternals<R> = {
		hierarchy,
		list: items,
		changed: new Map(),
		free: [],
		used: n,
		shift
	};
	const orderKeys = () => {
		if (!state.keys) {
			const keys = new Float64Array(n);
			if (order) {
				keys.fill(Infinity);
				for (let i = 0; i < order.length; i++) keys[order[i]] = i;
			} else for (let i = 0; i < n; i++) keys[i] = i;
			state.keys = keys;
		}
	};

	const names = Object.keys(measures);
	const kernels = names.map((name): Kernel => {
		const given = (measures as Record<string, AggregateName | Definition>)[name];
		const { field, fn } = typeof given === 'string' ? { field: name, fn: given } : given;
		if (fn === 'count') {
			const of = field === undefined ? undefined : getter(field, computed as Computed | undefined);
			return totals(fn, n, (row) => (of && blank(of(row)) ? NaN : 1), items);
		}
		const valueOf = getter(field as string, computed as Computed | undefined);
		let sample: unknown;
		for (let i = 0; i < n && blank(sample); i++) sample = valueOf(items[i]);
		const number = (row: unknown) => {
			const v = valueOf(row);
			return typeof v === 'number' ? v : NaN;
		};
		if (fn === 'avg' || (fn === 'sum' && typeof sample === 'number'))
			return totals(fn, n, number, items);
		if ((fn === 'min' || fn === 'max') && typeof sample === 'number')
			return extreme(fn === 'min' ? 1 : -1, n, valueOf, items);

		const column = new Array<unknown>(n);
		for (let i = 0; i < n; i++) column[i] = valueOf(items[i]);
		const index = (i: number) => (blank(column[i]) ? undefined : i);
		const value = (state: State) => (state === undefined ? null : column[state as number]);
		if (fn === 'first' || fn === 'last') {
			orderKeys();
			const sign = fn === 'first' ? 1 : -1;
			const pick = (a: State, b: State) => {
				const x = a as number;
				const y = b as number;
				return (state.keys![x] - state.keys![y] || x - y) * sign < 0 ? a : b;
			};
			return states(column, valueOf, index, pick, value);
		}
		if (fn === 'min' || fn === 'max') {
			const sign = fn === 'min' ? 1 : -1;
			const pick = (a: State, b: State) =>
				compareValues(column[a as number], column[b as number]) * sign <= 0 ? a : b;
			return states(column, valueOf, index, pick, value);
		}
		if (fn === 'sum') {
			// Without a number as the first value, the values can be of type bigint, or can come later.
			let big = typeof sample === 'bigint';
			return states(
				column,
				(row) => {
					const v = valueOf(row);
					if (typeof v === 'bigint') big = true;
					return v;
				},
				(i) => {
					const v = column[i];
					return typeof v === 'bigint' || (typeof v === 'number' && v === v) ? v : undefined;
				},
				(a, b) => (a as number) + (b as number),
				(state) => state ?? (big ? BigInt(0) : 0)
			);
		}
		const custom = fn as unknown as {
			from(value: unknown, row: unknown): State;
			merge(a: State, b: State): State;
			result(state: State): unknown;
		};
		const rows: unknown[] = items.slice(0, n);
		return states(
			column,
			valueOf,
			(i) => (blank(column[i]) ? undefined : custom.from(column[i], rows[i])),
			(a, b) => custom.merge(a, b),
			(state) => (state === undefined ? null : custom.result(state)),
			rows
		);
	});

	let slots = hierarchy.groupCount + 1;
	const up = hierarchy.parents;
	for (const kernel of kernels) {
		kernel.grow(slots);
		const count = order ? order.length : n;
		for (let k = 0; k < count; k++) {
			const i = order ? order[k] : k;
			if (at[i] >= 0) kernel.add(at[i], i);
		}
		for (let s = slots - 1; s > 0; s--) kernel.fold(up[s - 1] + 1, s);
	}

	// Only the first change that cannot apply as a difference makes these.
	let members: number[][] | undefined;
	let place: Int32Array<ArrayBuffer> | undefined;
	const trees = kernels.map(() => new Map<number, MergeTree>());

	const listMembers = () => {
		if (members) return members;
		members = [];
		for (let s = 0; s < slots; s++) members.push([]);
		place = new Int32Array(at.length);
		for (let i = 0; i < at.length; i++) if (at[i] >= 0) place[i] = members[at[i]].push(i) - 1;
		const up = hierarchy.parents;
		// A child group is the member `-slot`. Rows are 0 or more.
		for (let s = 1; s < slots; s++) members[up[s - 1] + 1].push(-s);
		return members;
	};

	const grow = () => {
		const next = hierarchy.groupCount + 1;
		if (next === slots) return;
		for (const kernel of kernels) kernel.grow(next);
		if (members) {
			const up = hierarchy.parents;
			for (let s = slots; s < next; s++) {
				members.push([]);
				members[up[s - 1] + 1].push(-s);
			}
		}
		slots = next;
	};

	const move = (i: number, from: number, to: number) => {
		if (!members || !place) return;
		if (from >= 0) {
			const list = members[from];
			const last = list.pop() as number;
			if (last !== i) {
				// The child groups stay after or between the rows. Their order has no effect.
				list[place[i]] = last;
				if (last >= 0) place[last] = place[i];
			}
		}
		if (to >= 0) {
			if (i >= place.length) place = widen(place, i + 1, 0);
			place[i] = members[to].push(i) - 1;
		}
	};

	function shift(id: number, group: number, row: R | undefined): void {
		grow();
		if (id >= at.length) at = widen(at, id + 1, -1);
		const from = at[id];
		const to = group === -2 ? -1 : group + 1;
		if (from < 0 && to < 0 && row === undefined) return;
		at[id] = to;
		if (from !== to) move(id, from, to);
		for (const kernel of kernels) kernel.read(id, row);

		const up = hierarchy.parents;
		let a = from;
		let b = to;
		let childA = 0;
		let childB = 0;
		while (a >= 0 || b >= 0) {
			// A child has a larger number than its parent: the two paths meet at the same group.
			const slot = a > b ? a : b;
			const removes = a === slot;
			const adds = b === slot;
			const left = removes ? childA : 0;
			const right = adds ? childB : 0;
			for (let k = 0; k < kernels.length; k++) {
				const kernel = kernels[k];
				let tree = trees[k].get(slot);
				if (!tree) {
					if (kernel.delta(slot, removes, adds)) continue;
					tree = new MergeTree(kernel.merge, listMembers()[slot], (m) =>
						m >= 0 ? kernel.lift(m) : kernel.state(-m)
					);
					trees[k].set(slot, tree);
				} else {
					if ((removes && !left) || (adds && !right))
						tree.set(id, to === slot ? kernel.lift(id) : undefined);
					if (left) tree.set(-left, kernel.state(left));
					if (right && right !== left) tree.set(-right, kernel.state(right));
				}
				kernel.put(slot, tree.root);
			}
			if (removes) {
				childA = slot;
				a = slot ? up[slot - 1] + 1 : -1;
			}
			if (adds) {
				childB = slot;
				b = slot ? up[slot - 1] + 1 : -1;
			}
		}
	}

	const update = (index: number, row?: R) => {
		const id = state.ids ? state.ids[index] : index;
		if (row !== undefined) state.changed.set(id, row);
		shift(id, hierarchy.rowGroup[index], state.changed.get(id) ?? state.list[index]);
	};

	const get = (group: number): Out => {
		grow();
		const out: Record<string, unknown> = {};
		for (let k = 0; k < kernels.length; k++) out[names[k]] = kernels[k].get(group + 1);
		return out as Out;
	};
	return {
		get,
		value: <N extends keyof Out>(group: number, name: N) => {
			grow();
			return kernels[names.indexOf(name as string)].get(group + 1) as Out[N];
		},
		total: () => get(-1),
		update,
		internals: state
	};
}

/** The values of all rows, or of the rows of `indexes`, without groups. */
export function aggregateRows<
	R,
	const M extends MeasureMap<WithComputed<NoInfer<R>, NoInfer<C>>, M>,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	measures: M,
	{ indexes, computed }: { indexes?: Uint32Array; computed?: C } = {}
): Aggregated<WithComputed<R, C>, M> {
	const rowGroup = new Int32Array(items.length).fill(indexes ? -2 : -1);
	if (indexes) for (let i = 0; i < indexes.length; i++) rowGroup[indexes[i]] = -1;
	const all = { groupCount: 0, parents: new Int32Array(0), rowGroup, order: indexes };
	// The signature above already checked the measures.
	const run = aggregate as unknown as (
		hierarchy: Hierarchy,
		list: readonly R[],
		values: object,
		options: object
	) => Aggregates<R, Aggregated<WithComputed<R, C>, M>>;
	return run(all, items, measures, { computed }).total();
}
