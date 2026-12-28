import { describe, expect, it } from 'vitest';
import { makeRows, random, type Row } from './random.test.fixtures.js';
import { sortRows, type SortSpec } from './sort.js';

const text = new Intl.Collator(undefined, { numeric: true });
const FIELDS = ['name', 'city', 'qty', 'price', 'day', 'at', 'big', 'ok', 'id'] as const;

function naive(rows: readonly Row[], sorts: readonly SortSpec<Row>[], indexes: number[]): number[] {
	const blank = (v: unknown) => v === null || v === '';
	return [...indexes].sort((a, b) => {
		for (const { field, direction } of sorts) {
			const x = rows[a][field];
			const y = rows[b][field];
			if (blank(x) || blank(y)) {
				if (blank(x) && blank(y)) continue;
				return blank(x) ? 1 : -1;
			}
			let order: number;
			if (typeof x === 'string') order = text.compare(x, y as string);
			else {
				const m = x instanceof Date ? x.getTime() : x!;
				const n = y instanceof Date ? y.getTime() : y!;
				order = m < n ? -1 : m > n ? 1 : 0;
			}
			if (order) return direction === 'descending' ? -order : order;
		}
		return 0;
	});
}

describe('sortRows', () => {
	it('gives the same order as a simple version, for short and long lists', () => {
		const r = random(3);
		for (let i = 0; i < 200; i++) {
			const rows = makeRows(i, r.pick([0, 1, 7, 127, 128, 500, 2000]));
			const sorts = Array.from({ length: 1 + r.int(3) }, () => ({
				field: r.pick(FIELDS),
				direction: r.pick(['ascending', 'descending'] as const)
			}));
			const all = rows.map((_, at) => at);
			const subset = r.chance(0.3) ? all.filter(() => r.chance(0.5)).reverse() : undefined;
			const out = sortRows(rows, sorts, { indexes: subset && Uint32Array.from(subset) });
			expect(Array.from(out), `${i} ${JSON.stringify(sorts)}`).toEqual(
				naive(rows, sorts, subset ?? all)
			);
		}
	});

	it('puts numbers of all sizes in order, with the blank ones last', () => {
		const values = [3.5, -0, 0, -Infinity, Infinity, NaN, null, -2.25, 1e300, -1e300, 5e-324, 1];
		const rows = Array.from({ length: 600 }, (_, i) => ({ v: values[i % values.length] }));
		for (const direction of ['ascending', 'descending'] as const) {
			const out = Array.from(sortRows(rows, [{ field: 'v', direction }]), (i) => rows[i].v);
			const numbers = out.filter((v) => v !== null && !Number.isNaN(v)) as number[];
			const sign = direction === 'ascending' ? 1 : -1;
			expect(numbers).toEqual([...numbers].sort((a, b) => (a - b) * sign));
			expect(out.slice(numbers.length).every((v) => v === null || Number.isNaN(v))).toBe(true);
		}
	});

	it('sorts whole numbers of a wide range', () => {
		const r = random(11);
		const rows = Array.from({ length: 3000 }, () => ({ v: r.int(2 ** 31) - 2 ** 30 }));
		const out = Array.from(sortRows(rows, [{ field: 'v' }]), (i) => rows[i].v);
		expect(out).toEqual(rows.map((row) => row.v).sort((a, b) => a - b));
	});

	it('uses a comparator, and keeps the order of rows that it finds equal', () => {
		const rows = makeRows(5, 500);
		const out = sortRows(rows, [
			{ field: 'city', compare: (a, b) => a.length - b.length },
			{ field: 'id', direction: 'descending' }
		]);
		const expected = [...rows]
			.sort((a, b) => a.city.length - b.city.length || b.id - a.id)
			.map((row) => row.id);
		expect(Array.from(out)).toEqual(expected);
	});

	it('takes the collator of the options', () => {
		const rows = [{ v: 'item10' }, { v: 'item2' }];
		expect(Array.from(sortRows(rows, [{ field: 'v' }]))).toEqual([1, 0]);
		const plain = new Intl.Collator('en');
		expect(Array.from(sortRows(rows, [{ field: 'v' }], { collator: plain }))).toEqual([0, 1]);
	});
});
