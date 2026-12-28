import { describe, expect, it } from 'vitest';
import { aggregate, aggregateRows, defineAggregate } from './aggregate.js';
import { defineComputed } from './computed.js';
import { parseDelimited, parseTsv, serializeTsv, toCsv, toTsv } from './delimited.js';
import { createFilter, filterIndexes, parseFilter } from './filter.js';
import { groupRows } from './group.js';
import { pivot } from './pivot.js';
import { sortRows } from './sort.js';
import { treeFromParents } from './tree.js';

const items = [
	{ id: 1, name: 'Ana', city: 'Lima', total: 100, boss: 0 },
	{ id: 2, name: 'Bo', city: 'Quito', total: 50, boss: 1 },
	{ id: 3, name: 'Cy', city: 'Lima', total: 200, boss: 1 }
];
const computed = defineComputed(items, [
	{ id: 'net', header: 'Net', accessor: (row) => row.total * 0.5 },
	{ id: 'label', accessor: (row) => `${row.name} of ${row.city}` },
	{ id: 'size', accessor: (row) => (row.total > 60 ? 'large' : 'small') },
	{ id: 'key', accessor: (row) => `k${row.id}` },
	{ id: 'up', accessor: (row) => `k${row.boss}` }
]);

describe('computed columns', () => {
	it('filter', () => {
		const test = createFilter(items, { field: 'net', op: '>', value: 40 }, { computed });
		expect([...filterIndexes(items, test)]).toEqual([0, 2]);
		const quick = createFilter(items, { quick: 'of quito' }, { computed });
		expect([...filterIndexes(items, quick)]).toEqual([1]);
		const model = { field: 'net', op: '<', value: 30 };
		expect(parseFilter(items, model, { computed })).toEqual(model);
		expect(parseFilter(items, model)).toBeUndefined();
		expect(
			parseFilter(items, { field: 'net', op: 'contains', value: 'x' }, { computed })
		).toBeUndefined();
	});

	it('sort, group and pivot', () => {
		expect([...sortRows(items, [{ field: 'net', direction: 'descending' }], { computed })]).toEqual(
			[2, 0, 1]
		);
		const grouping = groupRows(items, ['size'], { computed });
		const values = aggregate(grouping, items, { net: 'sum', label: 'max' }, { computed });
		const list = grouping.flatten({ sort: 'ascending', leaves: false });
		expect(
			Array.from({ length: list.length }, (_, i) => [
				grouping.group(list.group[i]).value,
				values.get(list.group[i])
			])
		).toEqual([
			['large', { net: 150, label: 'Cy of Lima' }],
			['small', { net: 25, label: 'Bo of Quito' }]
		]);
		const table = pivot(
			items,
			{ rows: ['city'], columns: ['size'], values: { net: 'sum' } },
			{ computed }
		);
		expect(table.columns.map((c) => c.path)).toEqual([['large'], ['small']]);
		expect(table.columns.map((c) => table.value(-1, c))).toEqual([150, 25]);
		expect(aggregateRows(items, { net: 'avg' }, { computed })).toEqual({ net: 175 / 3 });
	});

	it('custom aggregate and tree', () => {
		const longest = defineAggregate(
			items,
			{
				field: 'label',
				from: (label) => label,
				merge: (a, b) => (b.length > a.length ? b : a)
			},
			{ computed }
		);
		// Two texts have the longest length: the first one stays.
		expect(aggregateRows(items, { longest }, { computed })).toEqual({ longest: 'Ana of Lima' });
		const tree = treeFromParents(items, { id: 'key', parent: 'up' }, { computed });
		const list = tree.flatten({ expanded: true });
		expect(Array.from(list.depth)).toEqual([0, 1, 1]);
	});

	it('export', () => {
		expect(parseDelimited(toCsv(items, { columns: ['name', 'net'], computed }), ',')).toEqual([
			['name', 'Net'],
			['Ana', '50'],
			['Bo', '25'],
			['Cy', '100']
		]);
		expect(parseTsv(toTsv(items, { computed }))[0]).toEqual([
			'id',
			'name',
			'city',
			'total',
			'boss',
			'Net',
			'label',
			'size',
			'key',
			'up'
		]);
	});
});

describe('clipboard text', () => {
	const rows = [['=1+1', '-5', '-5,5 %', '+x', '@a', 'a=b', '']];

	it('keeps each cell by default', () => {
		expect(parseTsv(serializeTsv(rows))).toEqual(rows);
		expect(parseTsv(toTsv([{ a: '=1' }], { header: false }))).toEqual([['=1']]);
	});

	it('can stop formulas', () => {
		expect(parseTsv(serializeTsv(rows, { escapeFormulas: true }))).toEqual([
			["'=1+1", '-5', '-5,5 %', "'+x", "'@a", 'a=b', '']
		]);
		expect(toTsv([{ a: '=1', b: -2 }], { header: false, escapeFormulas: true })).toBe("'=1\t-2");
	});
});
