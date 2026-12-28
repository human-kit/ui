import { describe, expect, it } from 'vitest';
import { aggregate, aggregateRows, defineAggregate } from './aggregate.js';
import { groupRows } from './group.js';
import { makeRows, random, type Row } from './random.test.fixtures.js';

const MEASURES = (rows: Row[]) => ({
	qty: 'sum' as const,
	price: 'avg' as const,
	n: { fn: 'count' as const },
	named: { field: 'name' as const, fn: 'count' as const },
	low: { field: 'price' as const, fn: 'min' as const },
	high: { field: 'qty' as const, fn: 'max' as const },
	sum: { field: 'price' as const, fn: 'sum' as const },
	big: 'sum' as const,
	bigLow: { field: 'big' as const, fn: 'min' as const },
	at: 'max' as const,
	name: 'min' as const,
	city: 'first' as const,
	day: 'last' as const,
	spread: defineAggregate(rows, {
		field: 'qty',
		from: (v) => [v, v],
		merge: (a, b) => [Math.min(a[0], b[0]), Math.max(a[1], b[1])],
		result: ([low, high]) => high - low
	})
});

const text = new Intl.Collator(undefined, { numeric: true });

function naive(rows: readonly Row[], members: number[]) {
	const list = <K extends keyof Row>(field: K) =>
		members.map((i) => rows[i][field]).filter((v) => v !== null) as NonNullable<Row[K]>[];
	const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
	const best = <T>(v: T[], better: (a: T, b: T) => boolean) =>
		v.length ? v.reduce((a, b) => (better(b, a) ? b : a)) : null;
	const price = list('price');
	const qty = list('qty');
	return {
		qty: sum(qty),
		price: price.length ? sum(price) / price.length : null,
		n: members.length,
		named: list('name').length,
		low: best(price, (a, b) => a < b),
		high: best(qty, (a, b) => a > b),
		sum: sum(price),
		big: list('big').reduce((a, b) => a + b, BigInt(0)),
		bigLow: best(list('big'), (a, b) => a < b),
		at: best(list('at'), (a, b) => a.getTime() > b.getTime()),
		name: best(list('name'), (a, b) => text.compare(a, b) < 0),
		city: list('city')[0] ?? null,
		day: list('day').at(-1) ?? null,
		spread: qty.length ? Math.max(...qty) - Math.min(...qty) : null
	};
}

function check(rows: readonly Row[], out: (group: number) => unknown, groups: number[][]) {
	for (let g = -1; g < groups.length - 1; g++)
		expect(out(g), `group ${g}`).toEqual(naive(rows, groups[g + 1]));
}

describe('aggregate', () => {
	it('gives the same values as a simple version, before and after changes', () => {
		for (let seed = 0; seed < 8; seed++) {
			const r = random(seed + 100);
			const rows = makeRows(seed, 120);
			const keep = (row: Row) => row.id % 11 !== 3;
			const grouping = groupRows(rows, ['city', 'kind'], { filter: keep });
			const result = aggregate(grouping, rows, MEASURES(rows));
			const excluded = new Set<number>();
			const members = () => {
				const groups: number[][] = Array.from({ length: grouping.groupCount + 1 }, () => []);
				rows.forEach((row, i) => {
					if (excluded.has(i) || !keep(row)) return;
					for (let g = grouping.rowGroup[i]; g >= 0; g = grouping.parents[g]) groups[g + 1].push(i);
					groups[0].push(i);
				});
				return groups;
			};
			check(rows, result.get, members());
			for (let step = 0; step < 150; step++) {
				const i = r.int(rows.length);
				const source = makeRows(seed * 1000 + step, 1)[0];
				const change = r.pick(['value', 'row', 'group', 'remove', 'same'] as const);
				if (change === 'remove') {
					excluded.add(i);
					grouping.remove(i);
					result.update(i);
				} else {
					excluded.delete(i);
					if (change === 'row') rows[i] = { ...source, id: i };
					else if (change === 'group') rows[i] = { ...rows[i], city: `c${r.int(30)}` };
					else if (change === 'value') Object.assign(rows[i], { price: source.price, qty: -step });
					grouping.update(i);
					result.update(i, rows[i]);
				}
				if (step % 3 === 0 || step > 140) check(rows, result.get, members());
			}
			check(rows, result.get, members());
		}
	});

	it('handles numbers that are not finite', () => {
		const rows = [{ v: 1 }, { v: Infinity }, { v: 3 }];
		const grouping = groupRows(rows, []);
		const result = aggregate(grouping, rows, { v: 'sum' });
		expect(result.total().v).toBe(Infinity);
		result.update(1, { v: 2 });
		expect(result.total().v).toBe(6);
	});

	it('gives the values of a list without groups', () => {
		const rows = makeRows(2, 60);
		const indexes = Uint32Array.from([5, 4, 3, 30, 31]);
		expect(aggregateRows(rows, MEASURES(rows), { indexes })).toEqual(
			naive(rows, Array.from(indexes))
		);
		expect(aggregateRows(rows, { qty: 'sum' }).qty).toBe(
			naive(
				rows,
				rows.map((_, i) => i)
			).qty
		);
		expect(aggregateRows([] as Row[], { qty: 'max', n: { fn: 'count' } })).toEqual({
			qty: null,
			n: 0
		});
	});

	it('takes `min` and `max` from a column that starts empty', () => {
		const rows = [{ v: null as string | null }];
		const result = aggregate(groupRows(rows, []), rows, { v: 'max' });
		expect(result.total().v).toBeNull();
		result.update(0, { v: 'b' });
		expect(result.total().v).toBe('b');
	});

	it('reads one row only for a change in a large group', () => {
		let reads = 0;
		const rows = Array.from({ length: 5000 }, (_, i) => ({
			g: 'a',
			get v() {
				reads++;
				return i;
			}
		}));
		const grouping = groupRows(rows, ['g']);
		const result = aggregate(grouping, rows, { v: 'sum', low: { field: 'v', fn: 'min' } });
		reads = 0;
		result.update(100, { g: 'a', v: -5 });
		expect(reads).toBe(0);
		expect(result.total().low).toBe(-5);
		// The minimum goes away. The first time, the engine builds its tree from its own values.
		result.update(100, { g: 'a', v: 100 });
		expect(result.total()).toEqual({ v: (4999 * 5000) / 2, low: 0 });
		expect(reads).toBe(0);
	});
});
