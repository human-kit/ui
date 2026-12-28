import { describe, expect, it } from 'vitest';
import { makeRows, random, type Row } from './random.test.fixtures.js';
import { pivot } from './pivot.js';
import type { GroupBy } from './group.js';

describe('pivot', () => {
	it('gives the same cells and totals as a simple version', () => {
		const r = random(41);
		const FIELDS = ['city', 'kind', 'ok', 'qty'] as const;
		for (let run = 0; run < 80; run++) {
			const rows = makeRows(run, r.pick([0, 1, 30, 300]));
			const by = Array.from(new Set([r.pick(FIELDS), r.pick(FIELDS)])).slice(0, r.int(3));
			const across = Array.from(new Set([r.pick(FIELDS), r.pick(FIELDS)])).slice(0, r.int(3));
			const keep = (row: Row) => row.id % 5 !== 1;
			const result = pivot(
				rows,
				{
					rows: by as GroupBy<Row>[],
					columns: across as GroupBy<Row>[],
					values: { qty: 'sum', low: { field: 'price', fn: 'min' }, n: { fn: 'count' } }
				},
				{ filter: keep }
			);
			const passing = rows.filter(keep);
			const paths = new Set(passing.map((row) => JSON.stringify(across.map((f) => row[f]))));
			expect(result.columns.length, `run ${run}`).toBe((across.length ? paths.size : 1) * 3);

			const groupPath = (g: number) => {
				const path: unknown[] = [];
				for (let at = g; at >= 0; at = result.rows.parents[at])
					path.unshift(result.rows.group(at).value);
				return path;
			};
			const expected = (members: Row[]) => {
				if (!members.length) return { qty: null, low: null, n: null };
				const prices = members.flatMap((row) => (row.price === null ? [] : [row.price]));
				return {
					qty: members.reduce((s, row) => s + (row.qty ?? 0), 0),
					low: prices.length ? Math.min(...prices) : null,
					n: members.length
				};
			};
			for (let g = -1; g < result.rows.groupCount; g++) {
				const path = groupPath(g);
				const inGroup = passing.filter((row) => path.every((v, d) => row[by[d]] === v));
				for (const column of result.columns) {
					const cell = inGroup.filter((row) => column.path.every((v, d) => row[across[d]] === v));
					expect(result.value(g, column), `run ${run} group ${g} ${column.id}`).toBe(
						expected(cell)[column.measure]
					);
				}
				if (inGroup.length) expect(result.total(g)).toEqual(expected(inGroup));
			}
		}
	});

	it('makes columns in ascending order, with the value of each pivot field', () => {
		const sales = [
			{ country: 'AR', year: 2024, quarter: 2, total: 5 },
			{ country: 'AR', year: 2023, quarter: 1, total: 7 },
			{ country: 'PE', year: 2024, quarter: 1, total: 11 }
		];
		const result = pivot(sales, {
			rows: ['country'],
			columns: ['year', 'quarter'],
			values: { total: 'sum' }
		});
		expect(result.columns.map((c) => c.path)).toEqual([
			[2023, 1],
			[2024, 1],
			[2024, 2]
		]);
		expect(result.columns.map((c) => result.value(0, c))).toEqual([7, null, 5]);
		expect(result.columns.map((c) => result.value(-1, c))).toEqual([7, 11, 5]);
		expect([result.total(0).total, result.total(-1).total]).toEqual([12, 23]);
		expect(result.rows.flatten({ leaves: false, grandTotal: 'bottom' }).length).toBe(3);
	});
});
