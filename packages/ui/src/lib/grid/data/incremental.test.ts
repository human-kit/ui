import { describe, expect, it } from 'vitest';
import { aggregate, defineAggregate } from './aggregate.js';
import { applyChanges } from './changes.js';
import { GROUP_ENTRY, ROW_ENTRY } from './flat.js';
import { groupRows } from './group.js';
import { applyToAggregates, applyToGrouping } from './transaction.js';
import type { FlatList } from './flat.js';
import { makeRows, random, type Row } from './random.test.fixtures.js';

const cities = defineAggregate([] as Row[], {
	field: 'city',
	from: (city) => [city],
	merge: (a, b) => [...new Set([...a, ...b])].sort()
});

const measures = {
	price: 'sum',
	qty: 'avg',
	name: 'min',
	day: 'max',
	city: 'first',
	kind: 'last',
	big: 'sum',
	n: { fn: 'count' },
	priced: { fn: 'count', field: 'price' },
	low: { field: 'price', fn: 'min' },
	high: { field: 'price', fn: 'max' },
	places: cities,
	twice: { field: 'twice', fn: 'sum' }
} as const;
const computed = [{ id: 'twice', accessor: (row: Row) => (row.price ?? 0) * 2 }] as const;

const text = (value: unknown) =>
	// A sum without values is zero. It is of type `bigint` only when the engine saw a `bigint` value.
	JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? (v === BigInt(0) ? 0 : `${v}n`) : v));

/** Each entry with its row or with the values of its group. */
function snapshot(
	rows: readonly { id: number }[],
	grouping: {
		flatten(options: { totals: 'bottom'; grandTotal: 'bottom' }): FlatList;
		group(id: number): { key: string; count: number };
	},
	values: { get(group: number): unknown; total(): unknown }
) {
	const list = grouping.flatten({ totals: 'bottom', grandTotal: 'bottom' });
	const out = Array.from({ length: list.length }, (_, i) => {
		if (list.kind[i] === ROW_ENTRY) return `row ${rows[list.row[i]].id} ${list.depth[i]}`;
		const id = list.group[i];
		if (list.kind[i] === GROUP_ENTRY) {
			const group = grouping.group(id);
			return `group ${group.key} ${group.count} ${text(values.get(id))}`;
		}
		return `total ${list.depth[i]} ${text(values.get(id))}`;
	});
	out.push(`all ${text(values.total())}`);
	return out;
}

function run(seed: number, withOrder: boolean, filtered: boolean) {
	const r = random(seed);
	const pool = makeRows(seed + 1000, 400);
	let nextId = 0;
	const make = (id = nextId++): Row => ({ ...r.pick(pool), id });
	let items: readonly Row[] = Array.from({ length: r.pick([0, 1, 30, 120]) }, () => make());
	const by = r.pick([[], ['city'], ['city', 'kind'], ['qty', 'ok', 'city']] as const);
	const filter = filtered ? (row: Row) => (row.qty ?? 0) % 3 !== 0 : undefined;
	const indexes = withOrder
		? Uint32Array.from(
				items
					.map((_, i) => i)
					.filter(() => r.chance(0.8))
					.reverse()
			)
		: undefined;
	/** The ids in the order that the grouping must have. */
	let order = indexes && Array.from(indexes, (i) => items[i].id);
	const grouping = groupRows(items, by, { indexes, filter });
	const values = aggregate(grouping, items, measures, { computed });

	for (let step = 0; step < 14; step++) {
		const remove = items.filter(() => r.chance(r.pick([0, 0.05, 0.5]))).map((row) => row.id);
		const update = items
			.filter((row) => !remove.includes(row.id) && r.chance(0.15))
			.map((row) => make(row.id));
		const add = Array.from({ length: r.pick([0, 1, 2, 9]) }, () => make());
		const at = r.chance(0.6) ? r.int(items.length - remove.length + 1) : undefined;
		const change = applyChanges(items, { add, update, remove }, { at });
		items = change.items;
		applyToGrouping(grouping, change);
		applyToAggregates(values, change);
		if (order) {
			const gone = new Set(remove);
			order = order.filter((id) => !gone.has(id));
			for (const i of change.added) order.push(items[i].id);
			for (const i of change.updated) {
				const id = items[i].id;
				if (!order.includes(id) && (!filter || filter(items[i]))) order.push(id);
			}
			expect(
				Array.from(grouping.order, (i) => items[i].id),
				`order ${seed} ${step}`
			).toEqual(order);
		}
		const position = new Map(items.map((row, i) => [row.id, i]));
		const fresh = groupRows(items, by, {
			indexes: order && Uint32Array.from(order, (id) => position.get(id)!),
			filter
		});
		const full = aggregate(fresh, items, measures, { computed });
		expect(snapshot(items, grouping, values), `seed ${seed} step ${step}`).toEqual(
			snapshot(items, fresh, full)
		);
	}
}

describe('apply', () => {
	it('gives the same groups and values as a full regroup, in the order of the list', () => {
		for (let seed = 0; seed < 30; seed++) run(seed, false, seed % 2 === 1);
	});

	it('gives the same groups and values as a full regroup, with a given order', () => {
		for (let seed = 100; seed < 130; seed++) run(seed, true, seed % 2 === 1);
	});

	it('keeps first and last right after many inserts at one position', () => {
		let items: readonly { id: number; name: string }[] = [
			{ id: 0, name: 'a' },
			{ id: 1, name: 'z' }
		];
		const grouping = groupRows(items, []);
		const values = aggregate(grouping, items, {
			name: 'first',
			last: { field: 'name', fn: 'last' }
		});
		for (let k = 2; k < 80; k++) {
			const change = applyChanges(items, { add: [{ id: k, name: `n${k}` }] }, { at: 1 });
			items = change.items;
			applyToGrouping(grouping, change);
			applyToAggregates(values, change);
		}
		const change = applyChanges(items, { remove: [0] });
		applyToGrouping(grouping, change);
		applyToAggregates(values, change);
		expect(values.total()).toEqual({ name: 'n79', last: 'z' });
	});

	it('refuses a change that does not agree with the rows', () => {
		const items = [{ id: 1, total: 2 }];
		const grouping = groupRows(items, []);
		const values = aggregate(grouping, items, { total: 'sum' });
		const change = applyChanges(items, { add: [{ id: 2, total: 3 }] });
		expect(() => applyToAggregates(values, change)).toThrow('grouping');
		expect(() => applyToGrouping(grouping, { ...change, items })).toThrow('agree');
		expect(() => applyToGrouping(grouping, { ...change, added: [7] })).toThrow('ascending');
	});
});

describe('ids of groups', () => {
	it('uses the ids of empty groups again, so that the number of groups stays small', () => {
		let items = Array.from({ length: 12 }, (_, id) => ({
			id,
			city: `c${id % 3}`,
			code: `x${id}`,
			total: id
		}));
		let next = items.length;
		const grouping = groupRows(items, ['city', 'code']);
		const values = aggregate(grouping, items, { total: 'sum', code: 'last' });
		const groups = grouping.groupCount;
		let round = 0;
		// Each step removes rows and adds rows with new values: each old group becomes empty.
		for (; round < 200; round++) {
			const change = applyChanges(items, {
				remove: [items[0].id, items[5].id],
				update: [{ ...items[2], code: `u${next}`, city: `d${round}` }],
				add: [next++, next++].map((id) => ({ id, city: `c${id % 3}`, code: `x${id}`, total: id }))
			});
			items = change.items as typeof items;
			applyToGrouping(grouping, change);
			applyToAggregates(values, change);
			const fresh = groupRows(items, ['city', 'code']);
			const full = aggregate(fresh, items, { total: 'sum', code: 'last' });
			expect(snapshot(items, grouping, values), `round ${round}`).toEqual(
				snapshot(items, fresh, full)
			);
		}
		// Without the reuse, there would be some hundreds of groups.
		expect(grouping.groupCount).toBeLessThan(groups * 3);
	});

	it('uses the ids again for new groups with groups inside', () => {
		let items = [{ id: 0, a: 'a0', b: 'b0', c: 'c0' }];
		const grouping = groupRows(items, ['a', 'b', 'c']);
		const values = aggregate(grouping, items, { id: 'sum' });
		for (let k = 1; k < 30; k++) {
			const change = applyChanges(items, {
				remove: [k - 1],
				add: [{ id: k, a: `a${k}`, b: `b${k}`, c: `c${k}` }]
			});
			items = change.items as typeof items;
			applyToGrouping(grouping, change);
			applyToAggregates(values, change);
			const list = grouping.flatten();
			expect(list.length).toBe(4);
			expect(grouping.group(list.group[2]).value).toBe(`c${k}`);
			expect(values.get(list.group[0])).toEqual({ id: k });
		}
		// Two sets of three groups: the new one starts before the old one goes away.
		expect(grouping.groupCount).toBeLessThanOrEqual(6);
	});
});
