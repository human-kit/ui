import { describe, expect, it } from 'vitest';
import { random } from './random.test.fixtures.js';
import { spread } from './spread.js';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('spread', () => {
	it('keeps the parts in proportion, or gives equal parts', () => {
		expect(spread([10, 30], 80, 'proportional')).toEqual([20, 60]);
		expect(spread([10, 30], 80, 'equal')).toEqual([40, 40]);
		expect(spread([0, 0], 3, 'proportional')).toEqual([2, 1]);
		expect(spread([null, 5], 10, 'proportional')).toEqual([0, 10]);
		expect(spread([], 10, 'equal')).toEqual([]);
	});

	it('loses no unit to rounding', () => {
		expect(spread([1, 1, 1], 100, 'equal')).toEqual([34, 33, 33]);
		expect(spread([0.1, 0.1, 0.1], 1, 'equal')).toEqual([0.4, 0.3, 0.3]);
		expect(spread([1, 2], -10, 'proportional', 0)).toEqual([-3, -7]);
	});

	it('adds to the total for random values', () => {
		const r = random(11);
		for (let step = 0; step < 500; step++) {
			const values = Array.from(
				{ length: 1 + Math.floor(r.next() * 20) },
				() => Math.round(r.next() * 100000 - 20000) / 100
			);
			const total = Math.round(r.next() * 100000 - 30000) / 100;
			for (const mode of ['equal', 'proportional'] as const)
				expect(sum(spread(values, total, mode))).toBeCloseTo(total, 6);
		}
	});
});
