import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { cellCounts } from './waffle.js';

describe('cellCounts', () => {
	it('gives the cells that are left to the largest rests', () => {
		expect(cellCounts([1, 1, 1], 100)).toEqual([34, 33, 33]);
		expect(cellCounts([45.6, 30.7, 23.7], 100)).toEqual([45, 31, 24]);
		expect(cellCounts([50, 25, 25], 100)).toEqual([50, 25, 25]);
	});

	it('gives a small value one cell, from a large value', () => {
		expect(cellCounts([999, 1], 100)).toEqual([99, 1]);
		expect(cellCounts([500, 499, 1], 100)).toEqual([50, 49, 1]);
	});

	it('gives no cell to a zero, and no cells without a value', () => {
		expect(cellCounts([0, 5], 10)).toEqual([0, 10]);
		expect(cellCounts([0, 0], 10)).toEqual([0, 0]);
		expect(cellCounts([], 10)).toEqual([]);
	});

	it('leaves out the smallest values when there are more values than cells', () => {
		expect(cellCounts([5, 1, 3, 4], 3)).toEqual([1, 0, 1, 1]);
		expect(cellCounts(new Array(21).fill(1), 20)).toEqual([...new Array(20).fill(1), 0]);
	});

	it('keeps the proportion of a large value with many small ones', () => {
		const counts = cellCounts([900, ...new Array(100).fill(1)], 100);
		expect(counts[0]).toBe(90);
		expect(counts.reduce((sum, count) => sum + count, 0)).toBe(100);
		// Four small values take less than 5% of the cells, thus each one has a cell.
		expect(cellCounts([996, 1, 1, 1, 1], 100)).toEqual([96, 1, 1, 1, 1]);
	});

	it('is fast with a very large number of values', () => {
		const counts = cellCounts(new Array(200_000).fill(2), 100);
		expect(counts.reduce((sum, count) => sum + count, 0)).toBe(100);
	});

	it('takes huge and tiny values', () => {
		expect(cellCounts([1e308, 1e308], 10)).toEqual([5, 5]);
		expect(cellCounts([5e-324, 5e-324], 10)).toEqual([5, 5]);
	});

	it('has the sum of the cells, and less than one cell of error, for all data', () => {
		const next = random(10);
		for (let run = 0; run < 300; run++) {
			const values = Array.from({ length: 1 + Math.floor(next() * 8) }, () => 1 + next() * 20);
			const counts = cellCounts(values, 100);
			const total = values.reduce((sum, value) => sum + value, 0);
			expect(counts.reduce((sum, count) => sum + count, 0)).toBe(100);
			counts.forEach((count, i) =>
				expect(Math.abs(count - (values[i] / total) * 100)).toBeLessThan(1)
			);
		}
	});
});
