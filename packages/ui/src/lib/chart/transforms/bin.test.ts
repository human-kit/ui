import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { bin } from './bin.js';

type Row = { v: number | null | undefined };
const rows = (...values: Row['v'][]): Row[] => values.map((v) => ({ v }));
const options = { value: 'v', locale: 'en-US' } as const;
const counts = (data: Row[], more: object = {}) =>
	bin(data, { ...options, ...more }).map((b) => b.count);

describe('bin', () => {
	it('puts a value on a limit in the bin that starts there, and the largest value in the last bin', () => {
		const out = bin(rows(0, 9.9, 10, 20, 29, 30), { ...options, bins: 3 });
		expect(out.map((b) => [b.x0, b.x1, b.label, b.count])).toEqual([
			[0, 10, '0 – 10', 2],
			[10, 20, '10 – 20', 1],
			[20, 30, '20 – 30', 3]
		]);
		expect(out[1].rows).toEqual([{ v: 10 }]);
	});

	it('uses the limits from the consumer, in any order, and leaves out the other values', () => {
		expect(counts(rows(-1, 0, 5, 18, 65, 66), { bins: [18, 0, 65, 18] })).toEqual([2, 2]);
	});

	it('uses the domain from the consumer', () => {
		const out = bin(rows(1, 3, 8, 50), { ...options, domain: [1, 9], bins: 4 });
		expect(out.map((b) => [b.x0, b.x1])).toEqual([
			[1, 2],
			[2, 4],
			[4, 6],
			[6, 8],
			[8, 9]
		]);
		expect(out.map((b) => b.count)).toEqual([1, 1, 0, 0, 1]);
	});

	it('writes the labels in the format', () => {
		const format = { style: 'percent' } as const;
		expect(bin(rows(0, 1), { ...options, bins: 2, format }).map((b) => b.label)).toEqual([
			'0% – 50%',
			'50% – 100%'
		]);
	});

	it('handles no values, one value, equal values and missing values', () => {
		expect(bin(rows(), options)).toEqual([]);
		expect(bin(rows(null, undefined, NaN, Infinity), options)).toEqual([]);
		expect(bin(rows(5, 5, 5, null), options)).toEqual([
			{ x0: 5, x1: 5, label: '5', count: 3, rows: rows(5, 5, 5) }
		]);
		expect(counts(rows(), { domain: [0, 10], bins: 2 })).toEqual([0, 0]);
	});

	it('has each value in one bin, for all data', () => {
		const next = random(2);
		for (let run = 0; run < 60; run++) {
			const scale = 10 ** Math.floor(next() * 12 - 6);
			const n = 1 + Math.floor(next() * 300);
			const data = rows(...Array.from({ length: n }, () => (next() - 0.4) * scale));
			const out = bin(data, run % 2 ? options : { ...options, bins: 1 + Math.floor(next() * 40) });
			expect(out.reduce((sum, b) => sum + b.count, 0)).toBe(n);
			out.forEach((b, i) => {
				expect(b.count).toBe(b.rows.length);
				if (i) expect(b.x0).toBe(out[i - 1].x1);
				expect(b.x1).toBeGreaterThan(b.x0);
				for (const { v } of b.rows) {
					expect(v!).toBeGreaterThanOrEqual(b.x0);
					if (i < out.length - 1) expect(v!).toBeLessThan(b.x1);
				}
			});
			expect(new Set(out.map((b) => b.label)).size).toBe(out.length);
		}
	});

	it('makes one bin for values that differ only by a rounding error', () => {
		const rows = [{ v: 0.3 }, { v: 0.1 + 0.2 }, { v: 0.3 }];
		expect(bin(rows, { value: 'v' }).map(({ count }) => count)).toEqual([3]);
	});
});
