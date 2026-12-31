import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { extent, scaleColor } from './color.js';

describe('scaleColor', () => {
	it('gives a value its place, and keeps a value out of the domain at the end', () => {
		const scale = scaleColor([10, 20]);
		expect([5, 10, 15, 20, 99].map(scale)).toEqual([0, 0, 0.5, 1, 1]);
	});

	it('divides the domain into equal steps, and a limit starts the next step', () => {
		const scale = scaleColor([0, 100], 4);
		expect(scale.steps).toEqual([
			{ from: 0, to: 25 },
			{ from: 25, to: 50 },
			{ from: 50, to: 75 },
			{ from: 75, to: 100 }
		]);
		expect([-1, 0, 24.9, 25, 50, 99, 100, 101].map(scale.step)).toEqual([0, 0, 0, 1, 2, 3, 3, 3]);
	});

	it('uses limits in any order, and a domain that goes down', () => {
		expect(scaleColor([0, 9], [6, 3]).steps.map((s) => s.to)).toEqual([3, 6, 9]);
		const down = scaleColor([9, 0], [3, 6]);
		expect(down.steps.map((s) => [s.from, s.to])).toEqual([
			[9, 6],
			[6, 3],
			[3, 0]
		]);
		expect([9, 5, 1].map(down.step)).toEqual([0, 1, 2]);
	});

	it.each([0, -3, NaN, 1])('makes one step of %s steps', (steps) => {
		expect(scaleColor([0, 1], steps).steps).toHaveLength(1);
	});

	it('puts the values of an empty domain in the middle, in one step', () => {
		const scale = scaleColor([5, 5], 5);
		expect(scale(5)).toBe(0.5);
		expect(scale.steps).toEqual([{ from: 5, to: 5 }]);
		expect(scale.step(5)).toBe(0);
	});

	it('is monotone: a larger value never has a smaller place or step', () => {
		const next = random(3);
		for (let run = 0; run < 50; run++) {
			const [a, b] = [next() * 200 - 100, next() * 200 - 100].sort((x, y) => x - y);
			const scale = scaleColor([a, b], 1 + Math.floor(next() * 9));
			const values = Array.from({ length: 40 }, () => next() * 300 - 150).sort((x, y) => x - y);
			for (let i = 1; i < values.length; i++) {
				expect(scale(values[i])).toBeGreaterThanOrEqual(scale(values[i - 1]));
				expect(scale.step(values[i])).toBeGreaterThanOrEqual(scale.step(values[i - 1]));
			}
		}
	});
});

describe('extent', () => {
	it('ignores the values that are not finite', () => {
		expect(extent([3, NaN, -2, Infinity])).toEqual([-2, 3]);
		expect(extent([])).toEqual([0, 1]);
	});
});
