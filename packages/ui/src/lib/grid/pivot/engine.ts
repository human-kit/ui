/**
 * The numbers of a pivot: the groups of rows and of columns, and the aggregate of each pair, with all the
 * subtotals. One pass reads the items, and the totals come from the cells of the groups inside. It is a
 * generator, so that a large pivot can give the page its thread between two parts.
 */
import type { AggregateName } from '../data/aggregate.js';
import { compareValues, isBlank } from '../data/values.js';

/** A value of a level: what JSON can hold. */
export type LevelValue = string | number | boolean | null;

export type LevelSpec = {
	/** The value of the level for a row: `null` for no value. */
	get(row: unknown): LevelValue;
};

export type MeasureSpec = {
	fn: AggregateName;
	/** Without it, `count` counts the rows. */
	get?: (row: unknown) => unknown;
};

export type Node = {
	id: number;
	/** -1 for a node of the first level. */
	parent: number;
	depth: number;
	value: LevelValue;
	/** The values from the first level, as JSON. It stays the same when the data changes. */
	key: string;
	/** The ids of the nodes inside, in ascending order of their values. */
	children: number[];
};

export type Cube = {
	readonly rows: readonly Node[];
	readonly columns: readonly Node[];
	/** The nodes of the first level, in order. */
	readonly rowRoots: readonly number[];
	readonly columnRoots: readonly number[];
	/** The aggregate of one measure, or `null` when no row is in the cell. -1 is all rows or columns. */
	value(row: number, column: number, measure: number): unknown;
	/** The positions in `items` of the rows of a cell. */
	items(row: number, column: number): number[];
	/** The number of items that the pivot read. */
	readonly count: number;
	/** Set when the columns are more than the limit: their number. The cube has no values then. */
	readonly tooMany?: number;
};

export type CubeInput = {
	items: readonly unknown[];
	rows: readonly LevelSpec[];
	columns: readonly LevelSpec[];
	measures: readonly MeasureSpec[];
	/** The largest number of columns of values. */
	limit?: number;
};

/** The rows of one part of the work. */
const CHUNK = 2000;

type Store = {
	grow(size: number): void;
	add(cell: number, value: unknown, position: number): void;
	merge(into: number, from: number): void;
	get(cell: number): unknown;
};

function numbers(array: Float64Array<ArrayBuffer>, size: number, fill = 0) {
	if (size <= array.length) return array;
	const next = new Float64Array(Math.max(size, array.length * 2, 64));
	if (fill) next.fill(fill);
	next.set(array);
	return next;
}

/** `sum`, `avg` and `count`: a total and a number of values. */
function totals(name: 'sum' | 'avg' | 'count'): Store {
	let sums = new Float64Array(0);
	let counts = new Float64Array(0);
	return {
		grow(size) {
			sums = numbers(sums, size);
			counts = numbers(counts, size);
		},
		add(cell, value) {
			if (name === 'count') {
				if (!isBlank(value)) counts[cell]++;
			} else if (typeof value === 'number' && Number.isFinite(value)) {
				sums[cell] += value;
				counts[cell]++;
			}
		},
		merge(into, from) {
			sums[into] += sums[from];
			counts[into] += counts[from];
		},
		get(cell) {
			if (name === 'count') return counts[cell];
			if (!counts[cell]) return null;
			return name === 'sum' ? sums[cell] : sums[cell] / counts[cell];
		}
	};
}

/** `min` and `max` of numbers. */
function extreme(sign: 1 | -1): Store {
	let best = new Float64Array(0);
	let counts = new Float64Array(0);
	const put = (cell: number, v: number, n: number) => {
		if (!counts[cell] || v * sign < best[cell] * sign) best[cell] = v;
		counts[cell] += n;
	};
	return {
		grow(size) {
			best = numbers(best, size);
			counts = numbers(counts, size);
		},
		add(cell, value) {
			if (typeof value === 'number' && value === value) put(cell, value, 1);
		},
		merge(into, from) {
			if (counts[from]) put(into, best[from], counts[from]);
		},
		get: (cell) => (counts[cell] ? best[cell] : null)
	};
}

/** Each other aggregate: the value that stays, and the position of its row for `first` and `last`. */
function states(fn: AggregateName): Store {
	const values: unknown[] = [];
	const places: number[] = [];
	const put = (cell: number, value: unknown, place: number) => {
		const old = values[cell];
		let take = old === undefined;
		if (!take) {
			if (fn === 'sum') {
				values[cell] = (old as number) + (value as number);
				return;
			}
			if (fn === 'first') take = place < places[cell];
			else if (fn === 'last') take = place > places[cell];
			else take = compareValues(value as never, old as never) * (fn === 'min' ? 1 : -1) < 0;
		}
		if (take) {
			values[cell] = value;
			places[cell] = place;
		}
	};
	return {
		grow() {},
		add(cell, value, position) {
			if (!isBlank(value)) put(cell, value, position);
		},
		merge(into, from) {
			if (values[from] !== undefined) put(into, values[from], places[from]);
		},
		get: (cell) => values[cell] ?? null
	};
}

function storeOf({ fn, get }: MeasureSpec, items: readonly unknown[]): Store {
	if (fn === 'count' || fn === 'avg') return totals(fn);
	if (fn === 'first' || fn === 'last') return states(fn);
	let sample: unknown;
	for (let i = 0; i < items.length && isBlank(sample); i++) sample = get!(items[i]);
	if (typeof sample === 'number')
		return fn === 'sum' ? totals('sum') : extreme(fn === 'min' ? 1 : -1);
	// Without any value, a sum is still a sum of numbers.
	if (fn === 'sum' && typeof sample !== 'bigint') return totals('sum');
	return states(fn);
}

/**
 * A sort in parts, so that a long list of names does not hold the page: it sorts short runs and then merges
 * them.
 */
function* sortInParts(
	list: number[],
	order: (a: number, b: number) => number
): Generator<void, void> {
	if (list.length <= CHUNK) {
		list.sort(order);
		return;
	}
	let runs: number[][] = [];
	for (let i = 0; i < list.length; i += CHUNK) {
		runs.push(list.slice(i, i + CHUNK).sort(order));
		yield;
	}
	let work = 0;
	while (runs.length > 1) {
		const next: number[][] = [];
		for (let r = 0; r < runs.length; r += 2) {
			const a = runs[r],
				b = runs[r + 1];
			if (!b) {
				next.push(a);
				continue;
			}
			const out = new Array<number>(a.length + b.length);
			for (let i = 0, j = 0, k = 0; k < out.length; k++) {
				out[k] = j >= b.length || (i < a.length && order(a[i], b[j]) <= 0) ? a[i++] : b[j++];
				if (++work === CHUNK) {
					work = 0;
					yield;
				}
			}
			next.push(out);
		}
		runs = next;
	}
	for (let i = 0; i < list.length; i++) list[i] = runs[0][i];
}

/** The nodes of one side, made as the rows come. */
function side(levels: readonly LevelSpec[]) {
	const nodes: Node[] = [];
	const roots: number[] = [];
	// The nodes inside each node, by their value. Slot 0 holds the first level.
	const inside: Map<LevelValue, number>[] = [new Map()];
	const leaf = (row: unknown): number => {
		let at = -1;
		for (let d = 0; d < levels.length; d++) {
			const value = levels[d].get(row);
			let child = inside[at + 1].get(value);
			if (child === undefined) {
				child = nodes.length;
				const parent = at < 0 ? undefined : nodes[at];
				const own = JSON.stringify(value);
				nodes.push({
					id: child,
					parent: at,
					depth: d,
					value,
					key: parent ? `${parent.key.slice(0, -1)},${own}]` : `[${own}]`,
					children: []
				});
				(parent ? parent.children : roots).push(child);
				inside.push(new Map());
				inside[at + 1].set(value, child);
			}
			at = child;
		}
		return at;
	};
	const sort = function* () {
		const order = (a: number, b: number) => {
			const x = nodes[a].value,
				y = nodes[b].value;
			// Empty values come last.
			if (x === null || y === null) return Number(x === null) - Number(y === null);
			return compareValues(x, y);
		};
		yield* sortInParts(roots, order);
		let work = 0;
		for (const node of nodes) {
			if (node.children.length < 2) continue;
			yield* sortInParts(node.children, order);
			work += node.children.length;
			if (work > CHUNK) {
				work = 0;
				yield;
			}
		}
	};
	return { nodes, roots, leaf, sort };
}

/** Makes the cube. Run it to its end: each `yield` is a place where the page can have its thread. */
export function* cube(input: CubeInput): Generator<void, Cube, void> {
	const { items, measures, limit = Infinity } = input;
	const n = items.length;
	const rows = side(input.rows);
	const columns = side(input.columns);
	const rowLeaf = new Int32Array(n);
	const columnLeaf = new Int32Array(n);
	const stores = measures.map((m) => storeOf(m, items));

	// The cells of each row node, by column node.
	const cells: Map<number, number>[] = [];
	let size = 0;
	let room = 0;
	const cellOf = (row: number, column: number): number => {
		const map = (cells[row + 1] ??= new Map());
		let cell = map.get(column);
		if (cell === undefined) {
			map.set(column, (cell = size++));
			if (size > room) {
				room = Math.max(256, room * 2);
				for (const store of stores) store.grow(room);
			}
		}
		return cell;
	};

	let leaves = 0;
	let over = false;
	const depth = input.columns.length - 1;
	const values = Math.max(1, measures.length);
	let known = 0;
	for (let i = 0; i < n; i++) {
		const row = items[i];
		const r = (rowLeaf[i] = rows.leaf(row));
		const c = (columnLeaf[i] = columns.leaf(row));
		if (columns.nodes.length !== known) {
			for (; known < columns.nodes.length; known++)
				if (columns.nodes[known].depth === depth) leaves++;
			over = leaves * values > limit;
		}
		if (!over) {
			const cell = cellOf(r, c);
			for (let m = 0; m < stores.length; m++) {
				const get = measures[m].get;
				stores[m].add(cell, get ? get(row) : 1, i);
			}
		}
		if (i % CHUNK === CHUNK - 1) yield;
	}
	yield* rows.sort();
	yield* columns.sort();

	if (!over) {
		const merge = (into: number, from: number) => {
			for (const store of stores) store.merge(into, from);
		};
		let work = 0;
		// The totals of the column groups, in each row that has cells of its own.
		if (input.columns.length) {
			for (let r = 0; r < cells.length; r++) {
				const map = cells[r];
				if (!map) continue;
				for (const [column, cell] of [...map]) {
					for (let up = columns.nodes[column].parent; ; up = columns.nodes[up].parent) {
						merge(cellOf(r - 1, up), cell);
						work++;
						if (up < 0) break;
					}
				}
				if (work > CHUNK) {
					work = 0;
					yield;
				}
			}
		}
		// The totals of the row groups. A node comes after its parent, so the last one goes first.
		for (let r = rows.nodes.length - 1; r >= 0; r--) {
			const map = cells[r + 1];
			if (!map) continue;
			const parent = rows.nodes[r].parent;
			for (const [column, cell] of map) merge(cellOf(parent, column), cell);
			work += map.size;
			if (work > CHUNK) {
				work = 0;
				yield;
			}
		}
	}

	const under = (nodes: readonly Node[], leaf: number, of: number) => {
		if (of < 0) return true;
		const depth = nodes[of].depth;
		while (leaf >= 0 && nodes[leaf].depth > depth) leaf = nodes[leaf].parent;
		return leaf === of;
	};

	return {
		rows: rows.nodes,
		columns: columns.nodes,
		rowRoots: rows.roots,
		columnRoots: columns.roots,
		count: n,
		tooMany: over ? leaves * values : undefined,
		value(row, column, measure) {
			const cell = cells[row + 1]?.get(column);
			return cell === undefined ? null : stores[measure].get(cell);
		},
		items(row, column) {
			const out: number[] = [];
			for (let i = 0; i < n; i++)
				if (under(rows.nodes, rowLeaf[i], row) && under(columns.nodes, columnLeaf[i], column))
					out.push(i);
			return out;
		}
	};
}
