/**
 * Inserts and removes rows in a grouping and its aggregates without a new grouping. Import it only when
 * the application changes the list of rows: the other modules do not need it.
 */
import type { Aggregates } from './aggregate.js';
import type { GroupInternals, Grouping, ReuseGroup } from './group.js';
import { checkPositions, movedPosition, spliceRows } from './splice.js';
import type { RowChange } from './types.js';

type Children = Map<unknown, number>[];

/**
 * Gives an empty group of the same parent to each new group, so that the number of groups does not grow
 * without limit. The parent stays, so the aggregates need no change.
 */
function reuser({ infos, children }: GroupInternals<never>): ReuseGroup {
	const empties = new Map<Map<unknown, number>, [value: unknown, id: number][]>();
	return (inside) => {
		let list = empties.get(inside);
		if (!list)
			empties.set(
				inside,
				(list = [...inside].filter(([, id]) => !infos[id].count && !infos[id].kept))
			);
		for (let next = list.pop(); next; next = list.pop()) {
			const [value, id] = next;
			// A row can have come back to the group.
			if (infos[id].count || inside.get(value) !== id) continue;
			inside.delete(value);
			// The groups inside stay for the new group, but no value finds them: they are empty.
			children[id + 1] = new Map([...children[id + 1].values()].map((child) => [Symbol(), child]));
			return id;
		}
		return undefined;
	};
}

/** Puts the groups of each parent in the order of their first rows, as a new grouping has them. */
function arranger(
	grouping: { rowGroup: Int32Array; parents: Int32Array; order: Uint32Array; groupCount: number },
	children: Children
): () => void {
	return () => {
		const { rowGroup, parents, order, groupCount } = grouping;
		const first = new Int32Array(groupCount).fill(order.length);
		for (let k = order.length - 1; k >= 0; k--) {
			const g = rowGroup[order[k]];
			if (g >= 0) first[g] = k;
		}
		// A parent has a smaller number than its children.
		for (let g = groupCount - 1; g >= 0; g--) {
			const above = parents[g];
			if (above >= 0 && first[g] < first[above]) first[above] = first[g];
		}
		for (const inside of children) {
			if (inside.size < 2) continue;
			const sorted = [...inside].sort((a, b) => first[a[1]] - first[b[1]]);
			inside.clear();
			for (const [value, id] of sorted) inside.set(value, id);
		}
	};
}

/**
 * Adds, removes and moves the rows of a change of the list in a grouping. With `indexes`, the new rows go
 * to the end of the order. The groups cost a time that depends on the rows of the change and on the number
 * of levels, and the lists of positions move.
 */
export function applyToGrouping<R>(
	grouping: Pick<
		Grouping<R, never, unknown>,
		'rowGroup' | 'parents' | 'order' | 'groupCount' | 'remove' | 'internals'
	>,
	{ items, added, updated, removed }: RowChange<NoInfer<R>>
): void {
	const internals = grouping.internals;
	const length = grouping.rowGroup.length;
	const size = length - removed.length + added.length;
	if (items.length !== size) throw new Error('The change does not agree with the rows');
	checkPositions(removed, length);
	checkPositions(added, size);
	for (const index of removed) grouping.remove(index);
	// The array can be longer than the list: it has room for the next rows.
	const all = new Int32Array(grouping.rowGroup.buffer as ArrayBuffer);
	const rowGroup = spliceRows(all, length, removed, added).subarray(0, size);
	for (const index of added) rowGroup[index] = -2;

	const old = grouping.order;
	let order = old;
	/** 1 for each row that is in the order, when `indexes` gave the order. */
	let listed: Uint8Array | undefined;
	if (!internals.appends) {
		// The order is the positions. One array of numbers serves each length up to its own.
		if (size * 4 <= old.buffer.byteLength) order = new Uint32Array(old.buffer, 0, size);
		else {
			const all = new Uint32Array(Math.ceil(size * 1.25) + 16);
			for (let i = 0; i < all.length; i++) all[i] = i;
			order = all.subarray(0, size);
		}
	} else {
		if (removed.length || added.length) {
			const gone = new Set(removed);
			const next = new Uint32Array(old.length + added.length);
			let n = 0;
			// The rows that stay keep their order.
			for (let k = 0; k < old.length; k++)
				if (!gone.has(old[k])) next[n++] = movedPosition(old[k], removed, added);
			for (const index of added) next[n++] = index;
			order = next.subarray(0, n);
		}
		if (updated.length) {
			listed = new Uint8Array(size);
			for (let k = 0; k < order.length; k++) listed[order[k]] = 1;
		}
	}

	const reuse = reuser(internals);
	const arrange = arranger(grouping, internals.children);
	internals.load(items, rowGroup, order, reuse, arrange);
	for (const index of added) internals.place(index, items[index]);
	/** Rows that were not in the order, and that are in a group now. */
	const late: number[] = [];
	for (const index of updated)
		if (internals.place(index, items[index]) !== -2 && listed && !listed[index]) late.push(index);
	if (late.length) {
		const next = new Uint32Array(order.length + late.length);
		next.set(order);
		next.set(late, order.length);
		order = next;
	}
	internals.load(items, rowGroup, order, undefined, arrange);
}

/**
 * Adds, removes and reads again the rows of a change of the list in the aggregates. The values cost a time
 * that depends on the rows of the change and on the depth of the groups, and the lists of positions move.
 * Apply the change to the grouping first.
 */
export function applyToAggregates<R>(
	values: Pick<Aggregates<R, unknown>, 'internals'>,
	{ items, added, updated, removed }: RowChange<NoInfer<R>>
): void {
	const state = values.internals;
	const { hierarchy, changed, free } = state;
	const length = state.list.length;
	const size = length - removed.length + added.length;
	if (items.length !== size || hierarchy.rowGroup.length !== size)
		throw new Error('Apply the change to the grouping before the aggregates');
	checkPositions(removed, length);
	checkPositions(added, size);
	let ids = state.ids;
	if (!ids) {
		ids = new Int32Array(length);
		for (let i = 0; i < length; i++) ids[i] = i;
	}
	for (const index of removed) {
		const id = ids[index];
		state.shift(id, -2, undefined);
		changed.delete(id);
		free.push(id);
	}
	ids = spliceRows(new Int32Array(ids.buffer), length, removed, added).subarray(0, size);
	for (const index of added) ids[index] = free.pop() ?? state.used++;
	state.ids = ids;
	state.list = items;

	// `first` and `last` read the order of the rows. The rows that stay keep theirs.
	if (state.keys) {
		if (state.used > state.keys.length) {
			const next = new Float64Array(Math.ceil(state.used * 1.25) + 16);
			state.keys = next;
		}
		const { keys } = state;
		const order = hierarchy.order;
		keys.fill(Infinity);
		if (order) for (let k = 0; k < order.length; k++) keys[ids[order[k]]] = k;
		else for (let i = 0; i < size; i++) keys[ids[i]] = i;
	}
	for (const index of added) state.shift(ids[index], hierarchy.rowGroup[index], items[index]);
	for (const index of updated) {
		changed.delete(ids[index]);
		state.shift(ids[index], hierarchy.rowGroup[index], items[index]);
	}
}
