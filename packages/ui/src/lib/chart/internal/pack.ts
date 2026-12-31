import type { HierarchyNode } from './hierarchy.js';

export type Circle = { x: number; y: number; r: number };

/** The place of a circle that touches two others, on the right of the line from `a` to `b`. */
function beside(a: Circle, b: Circle, r: number): Circle {
	const [dx, dy] = [b.x - a.x, b.y - a.y];
	const d = Math.hypot(dx, dy) || 1;
	const [toA, toB] = [a.r + r, b.r + r];
	const along = (d * d + toA * toA - toB * toB) / (2 * d);
	const across = Math.sqrt(Math.max(0, toA * toA - along * along));
	return {
		x: a.x + (dx * along + dy * across) / d,
		y: a.y + (dy * along - dx * across) / d,
		r
	};
}

/**
 * Puts circles side by side around 0,0, without one over another. Each circle touches two of the
 * circles at the edge of the group, at the place that is the nearest one to the center. The radii
 * are above zero, and they go from the largest to the smallest.
 */
export function packCircles(radii: readonly number[]): Circle[] {
	const out: Circle[] = [];
	// The circles at the edge of the group, in their order around it.
	const edge: number[] = [];
	for (const r of radii) {
		const index = out.length;
		if (index < 2) {
			out.push({ x: index ? out[0].r + r : 0, y: 0, r });
			edge.push(index);
			continue;
		}
		// Start between the two neighbors that are the nearest to the center.
		let from = 0;
		let least = Infinity;
		edge.forEach((at, i) => {
			const [a, b] = [out[at], out[edge[(i + 1) % edge.length]]];
			const [x, y] = [(a.x * b.r + b.x * a.r) / (a.r + b.r), (a.y * b.r + b.y * a.r) / (a.r + b.r)];
			const distance = x * x + y * y;
			if (distance < least) [least, from] = [distance, i];
		});
		// The start of the list is the first neighbor, thus the second one is next to it.
		edge.push(...edge.splice(0, from));
		let circle = beside(out[edge[0]], out[edge[1]], r);
		for (;;) {
			// The nearest circle along the edge, on each side, that the new circle goes over.
			const over = (at: number) => {
				const { x, y, r: other } = out[at];
				return Math.hypot(circle.x - x, circle.y - y) < (other + r) * (1 - 1e-9);
			};
			let [next, back] = [2, edge.length - 1];
			while (next <= back && !over(edge[next]) && !over(edge[back])) {
				next++;
				back--;
			}
			if (next > back) break;
			// The circles between are no longer at the edge: they are behind the new circle.
			if (over(edge[next])) edge.splice(1, next - 1);
			else edge.unshift(...edge.splice(back).slice(0, 1));
			if (edge.length < 2) break;
			circle = beside(out[edge[0]], out[edge[1]], r);
		}
		out.push(circle);
		edge.splice(1, 0, index);
	}
	return out;
}

/** A small circle around all of the circles. It is less than 1% larger than the smallest one. */
export function enclose(circles: readonly Circle[]): Circle {
	if (circles.length === 1) return { ...circles[0] };
	let [x, y] = [0, 0];
	let best: Circle = { x, y, r: Infinity };
	for (let i = 1; i <= 200; i++) {
		// Go to the farthest circle, with smaller and smaller steps.
		let far = circles[0];
		let r = -Infinity;
		for (const circle of circles) {
			const distance = Math.hypot(circle.x - x, circle.y - y) + circle.r;
			if (distance > r) [far, r] = [circle, distance];
		}
		if (r < best.r) best = { x, y, r };
		const away = Math.hypot(far.x - x, far.y - y) || 1;
		const step = (away + far.r) / away / (i + 1);
		x += (far.x - x) * Math.min(step, 1);
		y += (far.y - y) * Math.min(step, 1);
	}
	return best;
}

/**
 * The circle of each node: the area of a node without children is in proportion to its value, and
 * the circle of a parent is around its children. The largest group fills a square of `size` pixels
 * around 0,0, with `padding` pixels between the circles.
 */
export function packLayout(
	nodes: readonly HierarchyNode<unknown>[],
	size: number,
	padding: number
): Circle[] {
	/** The circles, each one from the center of its parent, and the radius of the whole. */
	const place = (space: number) => {
		const circles: Circle[] = [];
		const group = (children: readonly number[]) => {
			// The children are from the largest to the smallest value, but a parent has a larger circle.
			const shown = children.filter((i) => circles[i].r > 0);
			for (const i of children) [circles[i].x, circles[i].y] = [0, 0];
			if (!shown.length) return 0;
			shown.sort((a, b) => circles[b].r - circles[a].r);
			const packed = packCircles(shown.map((i) => circles[i].r + space / 2));
			const around = enclose(packed);
			shown.forEach((i, at) => {
				circles[i].x = packed[at].x - around.x;
				circles[i].y = packed[at].y - around.y;
			});
			return around.r;
		};
		// Each parent is before its children, thus the children are complete here.
		for (let i = nodes.length - 1; i >= 0; i--) {
			const { children, weight } = nodes[i];
			circles[i] = { x: 0, y: 0, r: Math.sqrt(weight) };
			if (children.length) {
				const r = group(children);
				circles[i].r = r && r + space / 2;
			}
		}
		const top = nodes.flatMap((node, i) => (node.parent < 0 ? [i] : []));
		return { circles, r: group(top) };
	};
	// The size of the space is in pixels, thus the first pass finds the scale without it.
	const first = place(0);
	const { circles, r } =
		padding > 0 && size > 0 && first.r ? place((padding * 2 * first.r) / size) : first;
	const k = r ? size / 2 / r : 0;
	nodes.forEach((node, i) => {
		const parent = circles[node.parent] ?? { x: 0, y: 0 };
		const { x, y, r: own } = circles[i];
		circles[i] = { x: parent.x + x * k, y: parent.y + y * k, r: own * k };
	});
	return circles;
}
