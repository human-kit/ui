import type { ChartPoint, ChartValue } from '../root/context.js';
import { read, type Channel } from './channel.js';
import type { Rect } from './rect.js';
import { uniqueKeys } from './series.js';

/** A node of a hierarchy. The nodes are in one list, each parent before its children. */
export type HierarchyNode<T> = {
	datum: T;
	index: number;
	/** The key of the row. */
	id: string | number;
	/** The name of the node, for a user. */
	name: string;
	/** The value: the sum of the children, or the value of the row for a node without children. */
	value: number;
	/** The value as a fraction of the largest value, thus the sum of huge values stays finite. */
	weight: number;
	/** The distance from the top level, which has the depth 0. */
	depth: number;
	/** The place of the parent in the list, or -1. */
	parent: number;
	/** The places of the children in the list, from the largest to the smallest. */
	children: number[];
};

/** The channels of a hierarchy. */
export type HierarchyChannels<T> = {
	key: Channel<T, ChartValue>;
	parent: Channel<T, ChartValue>;
	value: Channel<T, number>;
	label?: Channel<T, string>;
};

const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/**
 * Makes a hierarchy from rows with a key and the key of their parent. A row whose parent is not in
 * the data is on the top level. A row without children and without a value of zero or more is not
 * in the hierarchy. `lost` is the number of rows in a loop, which no top level row holds. The
 * children go from the largest to the smallest one, or in the order of the data without `sorted`.
 */
export function hierarchy<T>(
	data: readonly T[],
	channels: HierarchyChannels<T>,
	sorted = true
): { nodes: HierarchyNode<T>[]; lost: number } {
	const drafts = data.map((datum, index) => {
		const id = read(channels.key, datum, index)?.valueOf() as string | number;
		const v = read(channels.value, datum, index);
		return { datum, index, id, own: v, value: 0, weight: 0, keep: false, children: [] as number[] };
	});
	const places = new Map<unknown, number>();
	drafts.forEach((draft, i) => {
		if (draft.id != null && !places.has(draft.id)) places.set(draft.id, i);
	});
	const top: number[] = [];
	drafts.forEach((draft, i) => {
		const parent = read(channels.parent, draft.datum, draft.index)?.valueOf();
		const place = parent == null ? undefined : places.get(parent);
		if (place === undefined || place === i) top.push(i);
		else drafts[place].children.push(i);
	});

	// Each parent before its children, without recursion: a hierarchy can be deep. A loop has no
	// row on the top level, thus the walk does not reach it.
	const order = [...top];
	for (let i = 0; i < order.length; i++) for (const c of drafts[order[i]].children) order.push(c);

	let largest = 0;
	for (const i of order) {
		const { own, children } = drafts[i];
		if (!children.length && isAmount(own)) largest = Math.max(largest, own);
	}
	const byWeight = (a: number, b: number) => (sorted ? drafts[b].weight - drafts[a].weight : a - b);
	for (let i = order.length - 1; i >= 0; i--) {
		const draft = drafts[order[i]];
		draft.children = draft.children.filter((child) => drafts[child].keep);
		if (draft.children.length) {
			for (const child of draft.children) {
				draft.value += drafts[child].value;
				draft.weight += drafts[child].weight;
			}
			draft.children.sort(byWeight);
			draft.keep = true;
		} else if (isAmount(draft.own)) {
			draft.value = draft.own;
			draft.weight = largest ? Math.min(draft.own / largest, 1) : 0;
			draft.keep = true;
		}
	}

	const nodes: HierarchyNode<T>[] = [];
	const stack = top
		.filter((i) => drafts[i].keep)
		.sort(byWeight)
		.reverse()
		.map((i) => [i, -1]);
	while (stack.length) {
		const [i, parent] = stack.pop()!;
		const { datum, index, id, value, weight, children } = drafts[i];
		const place = nodes.length;
		if (parent >= 0) nodes[parent].children.push(place);
		nodes.push({
			datum,
			index,
			id: id ?? index,
			name: String((channels.label && read(channels.label, datum, index)) ?? id ?? ''),
			value,
			weight,
			depth: parent < 0 ? 0 : nodes[parent].depth + 1,
			parent,
			children: []
		});
		for (let c = children.length - 1; c >= 0; c--) stack.push([children[c], place]);
	}
	return { nodes, lost: data.length - order.length };
}

/** The nodes of the top level. */
export const topLevel = (nodes: readonly HierarchyNode<unknown>[]): number[] =>
	nodes.flatMap((node, i) => (node.parent < 0 ? [i] : []));

/**
 * The points of the nodes. The x value of a point is the name of its top level node, thus the
 * legend and the colors have one category for each of them.
 */
export function hierarchyPoints<T>(nodes: readonly HierarchyNode<T>[]): ChartPoint<T>[] {
	const names: string[] = [];
	const points = nodes.map((node, i): ChartPoint<T> => {
		names[i] = node.parent < 0 ? node.name : names[node.parent];
		const { datum, index, id, value } = node;
		return { datum, index, key: id, series: '', x: names[i], y: value };
	});
	uniqueKeys(points);
	return points;
}

/**
 * The place of the node that an arrow key goes to: up to the parent, down to the largest child,
 * and to the sides to a sibling. It is -1 when there is no such node, and `null` for a key that
 * does not move.
 */
export function hierarchyMove(
	nodes: readonly HierarchyNode<unknown>[],
	from: number,
	key: string
): number | null {
	const node = nodes[from];
	if (key === 'ArrowUp') return node.parent;
	if (key === 'ArrowDown') return node.children[0] ?? -1;
	if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null;
	const siblings = node.parent < 0 ? topLevel(nodes) : nodes[node.parent].children;
	return siblings[siblings.indexOf(from) + (key === 'ArrowRight' ? 1 : -1)] ?? -1;
}

/**
 * Divides a rectangle into one tile for each weight, with the area in proportion. The weights go
 * from the largest to the smallest. The tiles are as near to a square as the rows permit.
 */
export function squarify(weights: readonly number[], area: Rect): Rect[] {
	let { x, y, width, height } = area;
	const total = weights.reduce((sum, weight) => sum + weight, 0);
	const k = total > 0 ? (width * height) / total : 0;
	const out: Rect[] = [];
	let i = 0;
	while (i < weights.length) {
		const side = Math.min(width, height);
		if (!(weights[i] * k > 0) || !(side > 0)) {
			// Nothing to divide: the tiles that stay have no area.
			out.push({ x, y, width: 0, height: 0 });
			i++;
			continue;
		}
		// Add tiles to the row while the worst of its tiles comes nearer to a square.
		let sum = 0;
		let worst = Infinity;
		let end = i;
		while (end < weights.length) {
			const next = sum + weights[end] * k;
			const ratio = Math.max(
				(side * side * weights[i] * k) / (next * next),
				(next * next) / (side * side * weights[end] * k)
			);
			if (!(ratio <= worst)) break;
			[sum, worst] = [next, ratio];
			end++;
		}
		const across = width >= height;
		const depth = Math.min(sum / side, across ? width : height);
		let at = across ? y : x;
		for (; i < end; i++) {
			const length = (side * weights[i] * k) / sum;
			out.push(
				across
					? { x, y: at, width: depth, height: length }
					: { x: at, y, width: length, height: depth }
			);
			at += length;
		}
		if (across) [x, width] = [x + depth, width - depth];
		else [y, height] = [y + depth, height - depth];
	}
	return out;
}

/** The space of a rectangle without `size` on each side. It is not less than zero. */
function inset(rect: Rect, size: number, header = 0): Rect {
	const dx = Math.min(size, rect.width / 2);
	const dy = Math.min(size, rect.height / 2);
	const height = Math.max(0, rect.height - 2 * dy - header);
	return { x: rect.x + dx, y: rect.y + dy + header, width: rect.width - 2 * dx, height };
}

/**
 * The rectangle of each node of a treemap. The children are in the rectangle of their parent,
 * below its `header`. A parent without space for its header has none.
 */
export function treemap(
	nodes: readonly HierarchyNode<unknown>[],
	area: Rect,
	padding: number,
	header: number
): { rects: Rect[]; headers: number[] } {
	const rects: Rect[] = [];
	const headers: number[] = [];
	const place = (children: readonly number[], space: Rect) =>
		squarify(
			children.map((child) => nodes[child].weight),
			space
		).forEach((rect, i) => (rects[children[i]] = inset(rect, padding / 2)));
	place(topLevel(nodes), area);
	nodes.forEach((node, i) => {
		headers[i] = node.children.length && rects[i].height >= 2 * header ? header : 0;
		if (node.children.length) place(node.children, inset(rects[i], padding / 2, headers[i]));
	});
	return { rects, headers };
}

/** The start and the end angle of each node of a sunburst: the children divide their parent. */
export function sunburst(nodes: readonly HierarchyNode<unknown>[]): [number, number][] {
	const angles: [number, number][] = [];
	const place = (children: readonly number[], start: number, end: number) => {
		const total = children.reduce((sum, child) => sum + nodes[child].weight, 0);
		let at = start;
		children.forEach((child, i) => {
			const size = total ? ((end - start) * nodes[child].weight) / total : 0;
			// The last child ends at the end of the parent, without a rounding error.
			const stop = total && i === children.length - 1 ? end : at + size;
			angles[child] = [at, stop];
			at = stop;
		});
	};
	place(topLevel(nodes), 0, 2 * Math.PI);
	nodes.forEach((node, i) => place(node.children, ...angles[i]));
	return angles;
}
