import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import {
	hierarchy,
	hierarchyMove,
	hierarchyPoints,
	squarify,
	sunburst,
	treemap
} from './hierarchy.js';

type Row = { id: string; up?: string | null; v?: number | null };
const channels = { key: 'id', parent: 'up', value: 'v' } as const;
const build = (rows: Row[]) => hierarchy(rows, channels).nodes;
const area = { x: 0, y: 0, width: 600, height: 400 };

/** A random hierarchy: each row has a parent before it, or no parent. */
function randomRows(next: () => number, n: number): Row[] {
	return Array.from({ length: n }, (_, i) => ({
		id: `n${i}`,
		up: i && next() < 0.85 ? `n${Math.floor(next() * i)}` : null,
		v: 0.1 + next() * 100
	}));
}

describe('hierarchy', () => {
	const rows: Row[] = [
		{ id: 'c', up: 'a', v: 1 },
		{ id: 'a', v: 999 },
		{ id: 'b', v: 2 },
		{ id: 'd', up: 'a', v: 4 }
	];

	it('puts each parent before its children, and the largest child first', () => {
		const nodes = build(rows);
		expect(nodes.map((n) => [n.name, n.value, n.depth, n.parent, n.children])).toEqual([
			['a', 5, 0, -1, [1, 2]],
			['d', 4, 1, 0, []],
			['c', 1, 1, 0, []],
			['b', 2, 0, -1, []]
		]);
		// The category of a point is the name of its top level node.
		expect(hierarchyPoints(nodes).map((p) => p.x)).toEqual(['a', 'a', 'a', 'b']);
	});

	it('moves to the parent, the largest child and the siblings', () => {
		const nodes = build(rows);
		const move = (from: number, key: string) => hierarchyMove(nodes, from, key);
		expect(move(0, 'ArrowDown')).toBe(1);
		expect(move(2, 'ArrowUp')).toBe(0);
		expect(move(1, 'ArrowRight')).toBe(2);
		expect(move(2, 'ArrowLeft')).toBe(1);
		expect(move(0, 'ArrowRight')).toBe(3);
		// At an end, the focus stays.
		expect([move(0, 'ArrowUp'), move(1, 'ArrowDown'), move(3, 'ArrowRight')]).toEqual([-1, -1, -1]);
		expect(move(0, 'Home')).toBe(null);
	});

	it('drops the leaves without an amount, and a parent without children that stay', () => {
		const nodes = build([
			{ id: 'a' },
			{ id: 'b', up: 'a', v: null },
			{ id: 'c', up: 'a', v: -1 },
			{ id: 'd', v: NaN },
			{ id: 'e', v: 0 },
			{ id: 'f', up: 'nobody', v: 3 },
			{ id: 'g', up: 'g', v: 2 }
		]);
		expect(nodes.map((n) => [n.name, n.depth])).toEqual([
			['f', 0],
			['g', 0],
			['e', 0]
		]);
	});

	it('counts the rows of a loop, and stops', () => {
		const { nodes, lost } = hierarchy<Row>(
			[
				{ id: 'a', up: 'b', v: 1 },
				{ id: 'b', up: 'a', v: 1 },
				{ id: 'c', v: 1 }
			],
			channels
		);
		expect([nodes.length, lost]).toEqual([1, 2]);
	});

	it('handles a chain of 20,000 levels', () => {
		const chain = Array.from({ length: 20_000 }, (_, i) => ({ id: `${i}`, up: `${i - 1}`, v: 1 }));
		const nodes = build(chain);
		expect(nodes).toHaveLength(20_000);
		expect(nodes.at(-1)!.depth).toBe(19_999);
	});

	it('has the sum of the leaves in each parent, for all data', () => {
		const next = random(4);
		for (let run = 0; run < 30; run++) {
			const data = randomRows(next, 1 + Math.floor(next() * 80));
			const nodes = build(data);
			expect(nodes).toHaveLength(data.length);
			nodes.forEach((node, i) => {
				for (const child of node.children) {
					expect(child).toBeGreaterThan(i);
					expect(nodes[child].parent).toBe(i);
				}
				if (!node.children.length) return;
				const sum = node.children.reduce((s, child) => s + nodes[child].value, 0);
				expect(node.value).toBeCloseTo(sum, 6);
			});
		}
	});
});

describe('squarify', () => {
	it('gives the example of the original description of the layout', () => {
		// The rectangle is 6 × 4, and the weights are 6, 6, 4, 3, 2, 2, 1.
		const tiles = squarify([6, 6, 4, 3, 2, 2, 1], { x: 0, y: 0, width: 6, height: 4 });
		expect(tiles[0]).toEqual({ x: 0, y: 0, width: 3, height: 2 });
		expect(tiles[1]).toEqual({ x: 0, y: 2, width: 3, height: 2 });
		expect(tiles[2].x).toBe(3);
		expect(tiles[2].width).toBeCloseTo(12 / 7, 9);
		expect(tiles[2].height).toBeCloseTo(7 / 3, 9);
		expect(tiles[3].width).toBeCloseTo(9 / 7, 9);
	});

	it('handles no weights, zeros and an area without a size', () => {
		expect(squarify([], area)).toEqual([]);
		expect(squarify([0, 0], area).every((t) => !t.width && !t.height)).toBe(true);
		expect(squarify([2, 0], area)[0]).toEqual(area);
		expect(squarify([2, 1], { x: 5, y: 5, width: 0, height: 9 })).toHaveLength(2);
	});

	it('has areas in proportion, no overlap and no tile out of the area, for all weights', () => {
		const next = random(17);
		for (let run = 0; run < 80; run++) {
			const n = 1 + Math.floor(next() * 40);
			const weights = Array.from({ length: n }, () => next() ** 6 + 1e-6).sort((a, b) => b - a);
			const total = weights.reduce((a, b) => a + b);
			const space = { x: 7, y: -3, width: 20 + next() * 900, height: 20 + next() * 900 };
			const tiles = squarify(weights, space);
			tiles.forEach((t, i) => {
				const expected = (space.width * space.height * weights[i]) / total;
				expect((t.width * t.height) / expected).toBeCloseTo(1, 5);
				expect(t.x).toBeGreaterThanOrEqual(space.x - 1e-6);
				expect(t.y).toBeGreaterThanOrEqual(space.y - 1e-6);
				expect(t.x + t.width).toBeLessThanOrEqual(space.x + space.width + 1e-6);
				expect(t.y + t.height).toBeLessThanOrEqual(space.y + space.height + 1e-6);
				for (const o of tiles.slice(0, i)) {
					const wide = Math.min(t.x + t.width, o.x + o.width) - Math.max(t.x, o.x);
					const high = Math.min(t.y + t.height, o.y + o.height) - Math.max(t.y, o.y);
					expect(Math.min(wide, high)).toBeLessThan(1e-6);
				}
			});
		}
	});
});

describe('treemap and sunburst', () => {
	it('puts the children in their parent, below its header, for all data', () => {
		const next = random(6);
		for (let run = 0; run < 30; run++) {
			const nodes = build(randomRows(next, 60));
			const { rects, headers } = treemap(nodes, area, 2, 16);
			expect(rects).toHaveLength(nodes.length);
			nodes.forEach((node, i) => {
				const { x, y, width, height } = rects[i];
				expect(width).toBeGreaterThanOrEqual(0);
				expect(height).toBeGreaterThanOrEqual(0);
				const outer = node.parent < 0 ? area : rects[node.parent];
				const top = outer.y + (node.parent < 0 ? 0 : headers[node.parent]);
				expect(x).toBeGreaterThanOrEqual(outer.x - 1e-6);
				expect(y).toBeGreaterThanOrEqual(Math.min(top, outer.y + outer.height) - 1e-6);
				expect(x + width).toBeLessThanOrEqual(outer.x + outer.width + 1e-6);
				expect(y + height).toBeLessThanOrEqual(outer.y + outer.height + 1e-6);
			});
		}
	});

	it('divides the angle of a parent between its children, for all data', () => {
		const next = random(9);
		for (let run = 0; run < 30; run++) {
			const nodes = build(randomRows(next, 60));
			const angles = sunburst(nodes);
			const sum = (children: number[]) =>
				children.reduce((s, child) => s + angles[child][1] - angles[child][0], 0);
			const top = nodes.flatMap((node, i) => (node.parent < 0 ? [i] : []));
			expect(sum(top)).toBeCloseTo(2 * Math.PI, 9);
			nodes.forEach((node, i) => {
				const [a0, a1] = angles[i];
				if (node.children.length) expect(sum(node.children)).toBeCloseTo(a1 - a0, 9);
				// The angle has the proportion of the value in the total of all of the nodes.
				const total = top.reduce((s, t) => s + nodes[t].value, 0);
				expect(a1 - a0).toBeCloseTo((2 * Math.PI * node.value) / total, 6);
			});
		}
	});

	it('has no broken numbers for zeros, one node and huge values', () => {
		for (const rows of [
			[],
			[{ id: 'a', v: 0 }],
			[{ id: 'a', v: 1 }],
			[
				{ id: 'a', v: 1.7e308 },
				{ id: 'b', v: 1.7e308 },
				{ id: 'c', v: 1e-300 }
			]
		]) {
			const nodes = build(rows);
			for (const { x, y, width, height } of treemap(nodes, area, 2, 16).rects) {
				expect([x, y, width, height].every(Number.isFinite)).toBe(true);
			}
			expect(sunburst(nodes).flat().every(Number.isFinite)).toBe(true);
		}
	});
});
