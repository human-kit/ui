import { describe, expect, it } from 'vitest';
import { aggregate } from './aggregate.js';
import { groupRows } from './group.js';
import { pivot } from './pivot.js';
import { makeRows, random } from './random.test.fixtures.js';
import { showAs, showPivotAs, type ShowPivotAs } from './show-as.js';

const rows = [
	{ country: 'ar', city: 'a', year: 2023, total: 10, big: BigInt(1) },
	{ country: 'ar', city: 'b', year: 2024, total: 30, big: BigInt(2) },
	{ country: 'br', city: 'c', year: 2023, total: 60, big: BigInt(3) },
	{ country: 'br', city: 'c', year: 2024, total: 100, big: BigInt(4) }
];

describe('showAs', () => {
	const grouping = groupRows(rows, ['country', 'city']);
	const totals = aggregate(grouping, rows, { total: 'sum', big: 'sum' });
	const show = showAs(grouping, totals, { sort: 'ascending' });
	const id = (value: string) =>
		Array.from({ length: grouping.groupCount }, (_, i) => i).find(
			(i) => grouping.group(i).value === value
		)!;
	const [ar, br, a, b] = [id('ar'), id('br'), id('a'), id('b')];

	it('gives the parts of the totals', () => {
		expect(show.value(ar, 'total', 'percentOfTotal')).toBe(0.2);
		expect(show.value(a, 'total', 'percentOfTotal')).toBe(0.05);
		expect(show.value(a, 'total', 'percentOfParent')).toBe(0.25);
		expect(show.value(br, 'total', 'percentOfParent')).toBe(0.8);
		expect(show.value(-1, 'total', 'percentOfTotal')).toBe(1);
		expect(show.value(ar, 'big', 'percentOfTotal')).toBe(0.3);
	});

	it('compares with the member before, adds them and gives ranks', () => {
		expect(show.value(ar, 'total', 'difference')).toBeNull();
		expect(show.value(br, 'total', 'difference')).toBe(120);
		expect(show.value(br, 'total', 'percentDifference')).toBe(3);
		expect(show.value(b, 'total', 'difference', { from: 'first' })).toBe(20);
		expect(show.value(br, 'big', 'difference')).toBe(BigInt(4));
		expect(show.value(br, 'total', 'runningTotal')).toBe(200);
		expect(show.value(br, 'big', 'runningTotal')).toBe(BigInt(10));
		expect(show.value(ar, 'total', 'percentRunningTotal')).toBe(0.2);
		expect(show.value(ar, 'total', 'rank')).toBe(2);
		expect(show.value(ar, 'total', 'rank', { order: 'ascending' })).toBe(1);
		expect(show.value(-1, 'total', 'rank')).toBeNull();
	});
});

describe('showPivotAs', () => {
	const result = pivot(rows, { rows: ['country'], columns: ['year'], values: { total: 'sum' } });
	const show = showPivotAs(result, { sort: 'ascending' });
	const [y2023, y2024] = result.columns;
	const br = 1;

	it('gives the parts of rows, columns and all', () => {
		expect(show.value(br, y2023, 'percentOfRowTotal')).toBe(60 / 160);
		expect(show.value(br, y2023, 'percentOfColumnTotal')).toBe(60 / 70);
		expect(show.value(br, y2023, 'percentOfTotal')).toBe(0.3);
		expect(show.value(br, y2023, 'percentOfParent')).toBe(60 / 70);
		expect(show.value(-1, y2024, 'percentOfRowTotal')).toBe(130 / 200);
	});

	it('goes along rows or columns', () => {
		expect(show.value(br, y2024, 'difference')).toBe(70);
		expect(show.value(br, y2024, 'difference', { along: 'columns' })).toBe(40);
		expect(show.value(br, y2024, 'runningTotal', { along: 'columns' })).toBe(160);
		expect(show.value(br, y2023, 'rank', { along: 'columns' })).toBe(2);
		expect(show.value(br, y2023, 'rank')).toBe(1);
	});

	it('agrees with a naive calculation', () => {
		for (let seed = 1; seed <= 20; seed++) {
			const data = makeRows(seed, 150);
			const table = pivot(data, {
				rows: ['city', 'kind'],
				columns: ['ok'],
				values: { qty: 'sum' }
			});
			const shown = showPivotAs(table);
			const r = random(seed);
			const order = table.rows.flatten({ leaves: false });
			const groups = Array.from(order.group);
			for (let step = 0; step < 60; step++) {
				const group = r.pick(groups);
				const column = r.pick(table.columns);
				const value = table.value(group, column);
				const parent = table.rows.parents[group];
				const next = groups.filter((g) => table.rows.parents[g] === parent);
				const at = next.indexOf(group);
				const list = next.map((g) => table.value(g, column));
				const part = (a: number | null, b: number | null) =>
					a === null || b === null || b === 0 ? null : a / b;
				let sum: number | null = null;
				for (const v of list.slice(0, at + 1)) if (v !== null) sum = (sum ?? 0) + v;
				const before = at ? list[at - 1] : null;
				const wanted: Record<Exclude<ShowPivotAs, 'percentRunningTotal'>, number | null> = {
					percentOfTotal: part(value, table.total(-1).qty),
					percentOfRowTotal: part(value, table.total(group).qty),
					percentOfColumnTotal: part(value, table.value(-1, column)),
					percentOfParent: part(value, table.value(parent, column)),
					difference: value === null || before === null ? null : value - before,
					percentDifference:
						value === null || before === null ? null : part(value - before, before),
					runningTotal: sum,
					rank: value === null ? null : list.filter((v) => v !== null && v > value).length + 1
				};
				for (const [as, expected] of Object.entries(wanted))
					expect(shown.value(group, column, as as ShowPivotAs), `${seed} ${as}`).toEqual(expected);
			}
		}
	});
});
