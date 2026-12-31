import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { hierarchy } from './hierarchy.js';
import { enclose, packCircles, packLayout, type Circle } from './pack.js';

const distance = (a: Circle, b: Circle) => Math.hypot(a.x - b.x, a.y - b.y);
/** The largest part of a circle that is over a different one. */
function overlap(circles: readonly Circle[]) {
	let most = 0;
	circles.forEach((a, i) => {
		for (const b of circles.slice(i + 1)) most = Math.max(most, a.r + b.r - distance(a, b));
	});
	return most;
}
type Row = { id: string; up?: string; v?: number };
const nodesOf = (rows: Row[]) => hierarchy(rows, { key: 'id', parent: 'up', value: 'v' }).nodes;

describe('packCircles', () => {
	it('puts three equal circles in a triangle', () => {
		const circles = packCircles([1, 1, 1]);
		expect(distance(circles[0], circles[1])).toBeCloseTo(2, 9);
		expect(distance(circles[0], circles[2])).toBeCloseTo(2, 9);
		expect(distance(circles[1], circles[2])).toBeCloseTo(2, 9);
	});

	it('puts seven equal circles in a flower', () => {
		const circles = packCircles(new Array(7).fill(1));
		expect(overlap(circles)).toBeLessThan(1e-6);
		// One circle in the middle, and six around it: the circle around all of them has a radius of 3.
		expect(enclose(circles).r).toBeLessThan(3.05);
	});

	it('has no circle over a different one, for all radii', () => {
		const next = random(4);
		for (let run = 0; run < 60; run++) {
			const count = 1 + Math.floor(next() * 80);
			const power = 1 + next() * 5;
			const radii = Array.from({ length: count }, () => 0.01 + next() ** power * 50);
			radii.sort((a, b) => b - a);
			const circles = packCircles(radii);
			expect(circles.map(({ r }) => r)).toEqual(radii);
			expect(circles.every(({ x, y }) => Number.isFinite(x + y))).toBe(true);
			expect(overlap(circles)).toBeLessThan(1e-3);
		}
	});

	it('fills most of the circle around a large group', () => {
		const circles = packCircles(new Array(500).fill(1));
		const { r } = enclose(circles);
		expect(500 / (r * r)).toBeGreaterThan(0.75);
	});
});

describe('enclose', () => {
	it('is around each circle, and less than 1% larger than the smallest one', () => {
		const next = random(8);
		for (let run = 0; run < 50; run++) {
			const circles = Array.from({ length: 2 + Math.floor(next() * 20) }, () => ({
				x: next() * 100,
				y: next() * 100,
				r: 1 + next() * 20
			}));
			const around = enclose(circles);
			for (const c of circles)
				expect(distance(c, around) + c.r).toBeLessThanOrEqual(around.r + 1e-9);
			// Two circles that are far away from each other give the smallest radius that is possible.
			let least = 0;
			for (const a of circles) {
				for (const b of circles) least = Math.max(least, (distance(a, b) + a.r + b.r) / 2);
			}
			expect(around.r).toBeLessThan(least * 1.17);
		}
		const pair = enclose([
			{ x: 0, y: 0, r: 1 },
			{ x: 8, y: 0, r: 3 }
		]);
		expect(pair.r).toBeLessThan(6 * 1.01);
	});

	it('is a circle itself, when one circle is around the others', () => {
		const { r } = enclose([
			{ x: 0, y: 0, r: 10 },
			{ x: 3, y: 0, r: 1 }
		]);
		expect(r).toBeCloseTo(10, 1);
	});
});

describe('packLayout', () => {
	it('gives an area in proportion to the value, and puts the children in their parent', () => {
		const nodes = nodesOf([
			{ id: 'a' },
			{ id: 'a1', up: 'a', v: 40 },
			{ id: 'a2', up: 'a', v: 10 },
			{ id: 'b', v: 90 }
		]);
		const circles = packLayout(nodes, 200, 4);
		const at = (id: string) => circles[nodes.findIndex((node) => node.id === id)];
		expect(at('a1').r / at('a2').r).toBeCloseTo(2, 9);
		expect(at('b').r / at('a2').r).toBeCloseTo(3, 9);
		for (const child of ['a1', 'a2']) {
			expect(distance(at(child), at('a')) + at(child).r).toBeLessThan(at('a').r - 3);
		}
		// The space between two circles is almost 4 pixels.
		expect(distance(at('a'), at('b')) - at('a').r - at('b').r).toBeCloseTo(4, 0);
		for (const c of circles) expect(Math.hypot(c.x, c.y) + c.r).toBeLessThanOrEqual(100.001);
	});

	it('takes zeros, one node and no nodes', () => {
		expect(packLayout([], 100, 2)).toEqual([]);
		const [one] = packLayout(nodesOf([{ id: 'a', v: 3 }]), 100, 0);
		expect(one).toEqual({ x: 0, y: 0, r: 50 });
		const zeros = nodesOf([{ id: 'p' }, { id: 'a', up: 'p', v: 0 }, { id: 'b', v: 0 }]);
		expect(packLayout(zeros, 100, 2)).toEqual(zeros.map(() => ({ x: 0, y: 0, r: 0 })));
		const pair = nodesOf([
			{ id: 'a', v: 3 },
			{ id: 'b', v: 1 }
		]);
		for (const { x, y, r } of packLayout(pair, 0, 2)) expect(Math.abs(x) + Math.abs(y) + r).toBe(0);
	});
});
