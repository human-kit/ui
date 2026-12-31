import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import {
	contourRings,
	densityAt,
	densityGrid,
	ringsPath,
	shareLevels,
	type DensityGrid
} from './contour.js';

type Ring = readonly (readonly [number, number])[];
const area = (ring: Ring) =>
	ring.reduce((sum, [x, y], i) => {
		const [nx, ny] = ring[(i + 1) % ring.length];
		return sum + (x * ny - nx * y) / 2;
	}, 0);
const inRing = (ring: Ring, x: number, y: number) =>
	ring.reduce((inside, [ax, ay], i) => {
		const [bx, by] = ring[(i + 1) % ring.length];
		return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside;
	}, false);
const grid = (lines: number[][], cell = 10): DensityGrid => ({
	values: Float64Array.from(lines.flat()),
	columns: lines[0].length,
	rows: lines.length,
	cell,
	width: (lines[0].length - 1) * cell,
	height: (lines.length - 1) * cell
});

describe('densityGrid', () => {
	it('is the normal curve around one position', () => {
		const g = densityGrid([[80, 40]], 160, 80, 12);
		const peak = densityAt(g, [80, 40]);
		for (const [dx, dy] of [
			[12, 0],
			[0, 12],
			[-24, 8]
		]) {
			const expected = Math.exp(-(dx * dx + dy * dy) / (2 * 12 * 12));
			expect(densityAt(g, [80 + dx, 40 + dy]) / peak).toBeCloseTo(expected, 1);
		}
		// All of the density of the position is in the grid.
		expect(g.values.reduce((sum, v) => sum + v, 0)).toBeCloseTo(1, 2);
	});

	it('takes a position on the last edge, and a rectangle without a size', () => {
		expect(densityGrid([[160, 80]], 160, 80).values.some(Number.isNaN)).toBe(false);
		expect(densityGrid([[0, 0]], 0, 0).values.some(Number.isNaN)).toBe(false);
	});
});

describe('contourRings', () => {
	it('goes around a node, between the nodes in proportion', () => {
		const rings = contourRings(
			grid([
				[0, 0, 0],
				[0, 4, 0],
				[0, 0, 0]
			]),
			1
		);
		expect(ringsPath(rings)).toBe('M2.5,10L10,2.5L17.5,10L10,17.5Z');
	});

	it('goes the other way around a hole', () => {
		const rings = contourRings(
			grid([
				[2, 2, 2],
				[2, 0, 2],
				[2, 2, 2]
			]),
			1
		);
		expect(rings).toHaveLength(2);
		const areas = rings.map(area).sort((a, b) => a - b);
		expect(areas[0]).toBeCloseTo(-50, 6);
		expect(areas[1]).toBeCloseTo(400, 6);
	});

	it('closes along the edge of the plot', () => {
		const rings = contourRings(
			grid([
				[4, 0],
				[4, 0]
			]),
			2
		);
		expect(rings).toHaveLength(1);
		expect(Math.abs(area(rings[0]))).toBeCloseTo(50, 6);
	});

	it('joins two opposite corners only when the middle is in the region', () => {
		const saddle = (v: number) => [
			[0, 0, 0, 0],
			[0, v, 0, 0],
			[0, 0, v, 0],
			[0, 0, 0, 0]
		];
		expect(contourRings(grid(saddle(3)), 1)).toHaveLength(1);
		expect(contourRings(grid(saddle(3)), 2)).toHaveLength(2);
	});

	it('has closed lines around the nodes of the level only, for all data', () => {
		const next = random(8);
		for (let run = 0; run < 40; run++) {
			const lines = Array.from({ length: 6 }, () => Array.from({ length: 8 }, () => next()));
			const g = grid(lines);
			const level = next();
			const rings = contourRings(g, level);
			lines.forEach((line, j) =>
				line.forEach((v, i) => {
					// A position near the node: a node can be on the edge of the plot.
					const [x, y] = [
						Math.min(Math.max(i * 10, 0.001), 69.999),
						Math.min(Math.max(j * 10, 0.001), 49.999)
					];
					if (Math.abs(v - level) < 0.02) return;
					const inside = rings.filter((ring) => inRing(ring, x, y)).length % 2 === 1;
					expect(inside).toBe(v >= level);
				})
			);
		}
	});
});

describe('shareLevels', () => {
	it('gives regions with the share of the positions, for all data', () => {
		const next = random(4);
		for (let run = 0; run < 10; run++) {
			const positions = Array.from({ length: 200 }, (_, i) => {
				const middle = i % 3 ? 100 : 220;
				return [middle + (next() + next() - 1) * 60, 80 + (next() - 0.5) * 90] as [number, number];
			});
			const g = densityGrid(positions, 320, 160);
			const shares = [0.25, 0.5, 0.75, 0.95];
			const levels = shareLevels(g, positions, shares);
			levels.forEach((level, i) => {
				const rings = contourRings(g, level);
				const inside = positions.filter(
					([x, y]) => rings.filter((ring) => inRing(ring, x, y)).length % 2 === 1
				);
				// The line is straight in a cell, thus a position on the edge can be on its other side.
				expect(Math.abs(inside.length / 200 - shares[i])).toBeLessThan(0.03);
			});
			expect([...levels].sort((a, b) => b - a)).toEqual(levels);
		}
	});
});
