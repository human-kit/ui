import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { boxes, quantile } from './quartiles.js';

const rows = (group: string, ...values: (number | null)[]) => values.map((v) => ({ group, v }));
const make = (data: { group: string; v: number | null }[], whisker?: number) =>
	boxes(data, { by: 'group', value: 'v', whisker });

describe('quantile', () => {
	it('is on a value or between two values', () => {
		expect([0, 0.25, 0.5, 0.75, 1].map((f) => quantile([1, 2, 3, 4], f))).toEqual([
			1, 1.75, 2.5, 3.25, 4
		]);
		expect(quantile([7], 0.3)).toBe(7);
		expect(quantile([], 0.5)).toBeNaN();
		expect(quantile([-1e308, 1e308], 0.5)).toBe(0);
	});
});

describe('boxes', () => {
	it('gives the five numbers and the outliers of each group', () => {
		// The box is 3 to 7, thus a whisker goes to -3 and 13 at most.
		const [box] = make(rows('a', 5, 1, 2, 3, 4, 6, 7, 8, 100));
		expect(box).toMatchObject({ low: 1, q1: 3, median: 5, q3: 7, high: 8, count: 9 });
		expect(box.outliers).toEqual([100]);
		expect(make(rows('a', 5, 1, 2, 3, 4, 6, 7, 8, 100), Infinity)[0]).toMatchObject({
			high: 100,
			outliers: []
		});
	});

	it('keeps the order of the groups, and drops the rows without a value', () => {
		const out = make([
			...rows('b', 1, null, NaN),
			...rows('a', 2),
			...rows('b', 3),
			...rows('c', null)
		]);
		expect(out.map((box) => [box.group, box.count])).toEqual([
			['b', 2],
			['a', 1]
		]);
		expect(make([])).toEqual([]);
	});

	it('has one value for equal values, and makes the others outliers', () => {
		expect(make(rows('a', 5, 5, 5))[0]).toMatchObject({
			low: 5,
			q1: 5,
			q3: 5,
			high: 5,
			outliers: []
		});
		expect(make(rows('a', 5, 5, 5, 5, 5, 9))[0].outliers).toEqual([9]);
		expect(make(rows('a', 5, 5, 5, 5, 5, 9), Infinity)[0]).toMatchObject({ high: 9, outliers: [] });
	});

	it('puts the numbers in order, for all data', () => {
		const next = random(8);
		for (let run = 0; run < 200; run++) {
			const values = Array.from(
				{ length: 1 + Math.floor(next() * 40) },
				() => (next() - 0.5) ** 5 * 1000
			);
			const [box] = make(rows('a', ...values));
			const five = [box.low, box.q1, box.median, box.q3, box.high];
			expect(five).toEqual([...five].sort((a, b) => a - b));
			const inside = values.filter((v) => v >= box.low && v <= box.high).length;
			expect(inside + box.outliers.length).toBe(values.length);
			expect(box.rows.map((row) => row.v)).toEqual(values);
		}
	});
});
