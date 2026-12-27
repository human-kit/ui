import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { hexagonDistance, hexagonPath, hexagons } from './hexbin.js';

describe('hexagons', () => {
	it('puts each position in the hexagon around it', () => {
		// The radius is 10: the centers of a row are 17.32 apart, and the rows are 15 apart.
		const found = hexagons(
			[
				[0, 0],
				[4, 3],
				[17, 1],
				[9, 15]
			],
			10
		);
		expect(found.map(({ column, row, members }) => [column, row, members])).toEqual([
			[0, 0, [0, 1]],
			[1, 0, [2]],
			[0, 1, [3]]
		]);
		expect(found[2].x).toBeCloseTo(8.66, 2);
		expect(found[2].y).toBe(15);
	});

	it('puts each position in one hexagon, and that hexagon covers it, for all data', () => {
		const next = random(3);
		for (let run = 0; run < 50; run++) {
			const r = 1 + next() * 30;
			const positions = Array.from(
				{ length: 100 },
				() => [next() * 400 - 100, next() * 300 - 100] as [number, number]
			);
			const found = hexagons(positions, r);
			const members = found.flatMap((hexagon) => hexagon.members).sort((a, b) => a - b);
			expect(members).toEqual(positions.map((_, i) => i));
			for (const { x, y, members } of found) {
				for (const i of members) {
					const [px, py] = positions[i];
					expect(hexagonDistance(px - x, py - y, r)).toBeLessThan(1e-9);
				}
			}
		}
	});

	it('ignores a position that is not finite', () => {
		expect(
			hexagons(
				[
					[NaN, 1],
					[1, Infinity]
				],
				10
			)
		).toEqual([]);
	});
});

describe('the shape of a hexagon', () => {
	it('has six corners at the radius', () => {
		expect(hexagonPath(100, 50, 10)).toBe('M100,40L108.66,45L108.66,55L100,60L91.34,55L91.34,45Z');
	});

	it('has a distance of 0 in it, and the distance to a side out of it', () => {
		expect(hexagonDistance(8.6, 0, 10)).toBe(0);
		expect(hexagonDistance(10 + (10 * Math.sqrt(3)) / 2, 0, 10)).toBeCloseTo(100, 6);
	});
});
