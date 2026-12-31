import { describe, expect, it } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { waterfall } from './waterfall.js';

type Row = { name: string; change?: number | null; sum?: boolean };
const spans = (rows: Row[]) =>
	waterfall(rows, { value: 'change', total: 'sum' }).map((row) => [row.start, row.end, row.total]);

describe('waterfall', () => {
	it('starts each step at the end of the step before it, and a total at zero', () => {
		expect(
			spans([
				{ name: 'Sales', change: 100 },
				{ name: 'Refunds', change: -30 },
				{ name: 'Net', sum: true },
				{ name: 'Costs', change: -90 },
				{ name: 'Profit', sum: true }
			])
		).toEqual([
			[0, 100, false],
			[100, 70, false],
			[0, 70, true],
			[70, -20, false],
			[0, -20, true]
		]);
	});

	it('gives an empty span to a row without a value', () => {
		expect(
			spans([
				{ name: 'a', change: 5 },
				{ name: 'b', change: null },
				{ name: 'c', change: NaN }
			])
		).toEqual([
			[0, 5, false],
			[5, 5, false],
			[5, 5, false]
		]);
		expect(spans([])).toEqual([]);
	});

	it('keeps the fields of the rows, and does not change the rows', () => {
		const rows = [{ name: 'a', change: 1 }];
		expect(waterfall(rows, { value: 'change' })[0]).toMatchObject({ name: 'a', change: 1, end: 1 });
		expect(rows).toEqual([{ name: 'a', change: 1 }]);
	});

	it('ends at the sum of the changes', () => {
		const next = random(5);
		const rows = Array.from({ length: 200 }, (_, i) => ({ name: `${i}`, change: next() * 9 - 5 }));
		const out = waterfall(rows, { value: 'change' });
		expect(out.at(-1)!.end).toBeCloseTo(
			rows.reduce((sum, row) => sum + row.change, 0),
			9
		);
		out.forEach((row, i) => expect(row.start).toBe(i ? out[i - 1].end : 0));
	});
});
