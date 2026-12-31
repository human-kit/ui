import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { swarm } from './swarm.js';

/** The smallest distance between two points. */
function nearest(places: number[], across: number[]) {
	let least = Infinity;
	places.forEach((a, i) => {
		for (let j = i + 1; j < places.length && places[j] - a < 50; j++) {
			least = Math.min(least, Math.hypot(places[j] - a, across[j] - across[i]));
		}
	});
	return least;
}

describe('swarm', () => {
	it('keeps the points in the middle when they do not touch', () => {
		expect(swarm([0, 10, 20], 10, 50)).toEqual([0, 0, 0]);
		expect(swarm([], 10, 50)).toEqual([]);
	});

	it('puts equal values side by side, on the two sides in turn', () => {
		expect(swarm([5, 5, 5, 5, 5], 10, 50).sort((a, b) => a - b)).toEqual([-20, -10, 0, 10, 20]);
	});

	it('puts a point that is near next to the other one', () => {
		// Six pixels along and eight pixels across: the distance is ten pixels.
		expect(swarm([0, 6], 10, 50).map(Math.abs)).toEqual([0, 8]);
	});

	it('has no point over another one, and stays in the band', () => {
		const next = random(5);
		for (let run = 0; run < 40; run++) {
			const places = Array.from({ length: 150 }, () => (next() + next() + next()) * 150);
			places.sort((a, b) => a - b);
			const across = swarm(places, 6, 200);
			expect(nearest(places, across)).toBeGreaterThan(6 - 1e-6);
			expect(Math.max(...across.map(Math.abs))).toBeLessThanOrEqual(197);
		}
	});

	it('stays in the band when it has no room for each point', () => {
		const across = swarm(new Array(500).fill(3), 10, 20);
		expect(across.every((at) => Math.abs(at) <= 15)).toBe(true);
		expect(new Set(across.map((at) => at.toFixed(3))).size).toBeGreaterThan(100);
		expect(swarm([1, 1], 10, 0)).toEqual([0, 0]);
	});

	it('is fast with a very large number of points', () => {
		const places = Array.from({ length: 100_000 }, (_, i) => i / 250);
		const start = performance.now();
		expect(swarm(places, 8, 40)).toHaveLength(100_000);
		expect(performance.now() - start).toBeLessThan(2000);
	});
});
