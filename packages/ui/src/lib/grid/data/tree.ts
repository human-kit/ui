import type { Hierarchy } from './aggregate.js';
import { getter, type Computed, type ComputedColumn, type WithComputed } from './computed.js';
import {
	expansionTest,
	flatWriter,
	GROUP_ENTRY,
	ROW_ENTRY,
	TOTAL_ENTRY,
	type Expansion,
	type FlatList,
	type TotalPosition
} from './flat.js';
import type { FieldOf, Key } from './types.js';
import { read } from './values.js';

export * from './flat.js';

export type TreeFlattenOptions<R> = {
	expanded?: Expansion;
	/** The rows that match, and each row above a match, stay. */
	filter?: (row: R) => boolean;
	/** The order of the rows that have the same parent, for example the result of a sort. */
	order?: Uint32Array;
	grandTotal?: TotalPosition;
};

/**
 * A tree of rows. A group is a row with children, or a level of a path that has no row. It is also a
 * `Hierarchy`, so `aggregate` gives the values of each group from the rows without children.
 */
export type TreeData<R> = Hierarchy & {
	readonly rows: readonly R[];
	/** The row of each group, or -1. */
	readonly groupRow: Int32Array;
	/** The key of a group, for `Expansion`. */
	key(group: number): string;
	/** The last level of the path of a group, or its key. */
	label(group: number): string;
	/** The rows whose parent does not exist. They are at the top level. */
	readonly missing: readonly number[];
	/** The rows that are in a cycle. One row of each cycle is at the top level. */
	readonly cycles: readonly number[];
	flatten(options?: TreeFlattenOptions<R>): FlatList;
};

type Nodes = {
	parent: ArrayLike<number>;
	/** The row of the node, or -1. */
	row: ArrayLike<number>;
	key: (node: number) => string;
	label?: (node: number) => string;
};

function makeTree<R>(
	rows: readonly R[],
	nodes: Nodes,
	missing: number[],
	cycles: number[]
): TreeData<R> {
	const count = nodes.parent.length;
	// The children of each node as linked lists, in the order of the nodes.
	const first = new Int32Array(count + 1).fill(-1);
	const next = new Int32Array(count).fill(-1);
	for (let i = count - 1; i >= 0; i--) {
		const at = nodes.parent[i] + 1;
		next[i] = first[at];
		first[at] = i;
	}
	// Parents before children. A group gets its number here, so it is after its parent.
	const preorder = new Int32Array(count);
	const depth = new Uint16Array(count);
	const groupOf = new Int32Array(count).fill(-1);
	const parents: number[] = [];
	const groupRow: number[] = [];
	const groupNode: number[] = [];
	const rowGroup = new Int32Array(rows.length).fill(-2);
	const stack: number[] = [];
	for (let c = first[0]; c >= 0; c = next[c]) stack.push(c);
	stack.reverse();
	for (let n = 0; stack.length; n++) {
		const node = stack.pop() as number;
		preorder[n] = node;
		const up = nodes.parent[node];
		if (up >= 0) depth[node] = depth[up] + 1;
		const above = up >= 0 ? groupOf[up] : -1;
		if (first[node + 1] >= 0) {
			groupOf[node] = parents.length;
			parents.push(above);
			groupRow.push(nodes.row[node]);
			groupNode.push(node);
			const from = stack.length;
			for (let c = first[node + 1]; c >= 0; c = next[c]) stack.push(c);
			for (let a = from, b = stack.length - 1; a < b; a++, b--) {
				const swap = stack[a];
				stack[a] = stack[b];
				stack[b] = swap;
			}
		} else if (nodes.row[node] >= 0) rowGroup[nodes.row[node]] = above;
	}

	const flatten = ({
		expanded,
		filter,
		order,
		grandTotal = 'none'
	}: TreeFlattenOptions<R> = {}): FlatList => {
		const open = expansionTest(expanded);
		let visible: Uint8Array | undefined;
		if (filter) {
			visible = new Uint8Array(count);
			for (let n = count - 1; n >= 0; n--) {
				const node = preorder[n];
				const row = nodes.row[node];
				if (!visible[node] && row >= 0 && filter(rows[row])) visible[node] = 1;
				const up = nodes.parent[node];
				if (visible[node] && up >= 0) visible[up] = 1;
			}
		}
		let rank: Float64Array | undefined;
		if (order) {
			const at = new Float64Array(rows.length).fill(Infinity);
			for (let i = 0; i < order.length; i++) at[order[i]] = i;
			rank = new Float64Array(count).fill(Infinity);
			// A level without a row takes the first position of its children.
			for (let n = count - 1; n >= 0; n--) {
				const node = preorder[n];
				const row = nodes.row[node];
				if (row >= 0) rank[node] = at[row];
				const up = nodes.parent[node];
				if (up >= 0 && nodes.row[up] < 0 && rank[node] < rank[up]) rank[up] = rank[node];
			}
		}
		const out = flatWriter(count + 2);
		const pending: number[] = [];
		const places: number[] = [];
		const scratch: number[] = [];
		const queue = (slot: number, place: number) => {
			scratch.length = 0;
			for (let c = first[slot]; c >= 0; c = next[c]) if (!visible || visible[c]) scratch.push(c);
			if (rank) {
				const by = rank;
				scratch.sort((a, b) => (by[a] < by[b] ? -1 : by[a] > by[b] ? 1 : a - b));
			}
			for (let i = scratch.length - 1; i >= 0; i--) {
				pending.push(scratch[i]);
				places.push(place);
			}
		};
		if (grandTotal === 'top') out.push(TOTAL_ENTRY, 0, -1, -1, -1);
		queue(0, -1);
		while (pending.length) {
			const node = pending.pop() as number;
			const place = places.pop() as number;
			const group = groupOf[node];
			if (group < 0) {
				const above = nodes.parent[node] >= 0 ? groupOf[nodes.parent[node]] : -1;
				out.push(ROW_ENTRY, depth[node], nodes.row[node], above, place);
				continue;
			}
			const at = out.push(GROUP_ENTRY, depth[node], nodes.row[node], group, place);
			if (!expanded || open(nodes.key(node), depth[node])) queue(node + 1, at);
		}
		if (grandTotal === 'bottom') out.push(TOTAL_ENTRY, 0, -1, -1, -1);
		return out.done();
	};

	return {
		rows,
		groupCount: parents.length,
		parents: Int32Array.from(parents),
		rowGroup,
		groupRow: Int32Array.from(groupRow),
		key: (group) => nodes.key(groupNode[group]),
		label: (group) => (nodes.label ?? nodes.key)(groupNode[group]),
		missing,
		cycles,
		flatten
	};
}

/** A tree from the path of each row, for example `['src', 'lib', 'grid.ts']`. */
export function treeFromPaths<R>(
	items: readonly R[],
	getPath: (row: R) => readonly string[]
): TreeData<R> {
	const nodes = {
		parent: [] as number[],
		row: [] as number[],
		key: [] as string[],
		label: [] as string[]
	};
	const byKey = new Map<string, number>();
	const missing: number[] = [];
	const add = (parent: number, row: number, key: string, label: string) => {
		nodes.parent.push(parent);
		nodes.row.push(row);
		nodes.label.push(label);
		return nodes.key.push(key) - 1;
	};
	for (let i = 0; i < items.length; i++) {
		const path = getPath(items[i]);
		if (!path.length) {
			missing.push(i);
			add(-1, i, `\u001f${i}`, '');
			continue;
		}
		let node = -1;
		let key = '';
		for (let d = 0; d < path.length; d++) {
			key += `\u001f${JSON.stringify(path[d])}`;
			let found = byKey.get(key);
			const last = d === path.length - 1;
			if (found === undefined) {
				found = add(node, last ? i : -1, key, path[d]);
				byKey.set(key, found);
			} else if (last) {
				if (nodes.row[found] < 0) nodes.row[found] = i;
				// A second row with the same path is a row of its own.
				else found = add(node, i, `${key}\u001f${i}`, path[d]);
			}
			node = found;
		}
	}
	const { parent, row, key, label } = nodes;
	return makeTree(
		items,
		{ parent, row, key: (node) => key[node], label: (node) => label[node] },
		missing,
		[]
	);
}

/**
 * A tree from rows that hold their children. `tree.rows` has all the rows, parents first. A row object
 * appears one time only. When it comes back, for example below itself, it is in `cycles`.
 */
export function treeFromChildren<R>(
	roots: readonly R[],
	getChildren: (row: R) => readonly NoInfer<R>[] | null | undefined,
	{ key }: { key?: (row: NoInfer<R>) => Key } = {}
): TreeData<R> {
	const rows: R[] = [];
	const nodes = { parent: [] as number[], row: [] as number[], key: [] as string[] };
	const cycles: number[] = [];
	const seen = new Map<R, number>();
	const stack: [row: R, parent: number, path: string][] = [];
	for (let i = roots.length - 1; i >= 0; i--) stack.push([roots[i], -1, `${i}`]);
	while (stack.length) {
		const [row, parent, path] = stack.pop() as [R, number, string];
		const before = seen.get(row);
		if (before !== undefined) {
			cycles.push(before);
			continue;
		}
		const at = rows.push(row) - 1;
		seen.set(row, at);
		const id = key ? key(row) : read(row, 'id');
		nodes.parent.push(parent);
		nodes.row.push(at);
		nodes.key.push(typeof id === 'string' || typeof id === 'number' ? String(id) : path);
		const inside = getChildren(row);
		if (inside)
			for (let i = inside.length - 1; i >= 0; i--) stack.push([inside[i], at, `${path}.${i}`]);
	}
	const keys = nodes.key;
	return makeTree(rows, { ...nodes, key: (node) => keys[node] }, [], cycles);
}

/** A tree from rows that have the id of their parent. */
export function treeFromParents<
	R,
	const C extends readonly ComputedColumn<NoInfer<R>>[] = readonly []
>(
	items: readonly R[],
	{
		id,
		parent
	}: {
		id: FieldOf<WithComputed<NoInfer<R>, NoInfer<C>>, Key>;
		parent: FieldOf<WithComputed<NoInfer<R>, NoInfer<C>>, Key>;
	},
	{ computed }: { computed?: C } = {}
): TreeData<R> {
	const idOf = getter(id, computed as Computed | undefined);
	const parentOf = getter(parent, computed as Computed | undefined);
	const n = items.length;
	const byId = new Map<unknown, number>();
	for (let i = 0; i < n; i++) byId.set(idOf(items[i]), i);
	const nodes = { parent: new Int32Array(n), row: new Int32Array(n) };
	const missing: number[] = [];
	for (let i = 0; i < n; i++) {
		const above = parentOf(items[i]);
		let at = -1;
		if (above !== null && above !== undefined && above !== '') {
			at = byId.get(above) ?? -1;
			if (at < 0) missing.push(i);
		}
		nodes.parent[i] = at;
		nodes.row[i] = i;
	}
	// Follow each chain to a top row. A row that the same walk already has closes a cycle.
	const cycles: number[] = [];
	const state = new Uint8Array(n);
	const chain: number[] = [];
	for (let i = 0; i < n; i++) {
		chain.length = 0;
		let at = i;
		while (at >= 0 && !state[at]) {
			state[at] = 1;
			chain.push(at);
			at = nodes.parent[at];
		}
		if (at >= 0 && state[at] === 1) {
			const loop = chain.slice(chain.indexOf(at));
			let cut = loop[0];
			for (const row of loop) {
				cycles.push(row);
				if (row < cut) cut = row;
			}
			nodes.parent[cut] = -1;
		}
		for (const row of chain) state[row] = 2;
	}
	const key = (node: number) => String(idOf(items[node]));
	return makeTree(items, { ...nodes, key }, missing, cycles);
}
