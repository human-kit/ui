import { describe, expect, it } from 'vitest';
import { createFilter, parseFilter } from './filter.js';
import { random } from './random.test.fixtures.js';
import { defineState, type StateInput } from './state.js';

const items = [
	{ id: 1, name: 'Ana', total: 10, day: '2024-01-01', big: BigInt(5) },
	{ id: 2, name: 'bruno', total: 30, day: '2024-02-01', big: BigInt(9) }
];
const columns = [
	{ accessorKey: 'name' },
	{ accessorKey: 'total' },
	{ accessorKey: 'day', id: 'when' },
	{ id: 'actions' }
] as const;
const layout = defineState(columns, {
	filter: (input) => parseFilter(items, input),
	fields: ['day', 'big']
});

describe('state', () => {
	it('keeps all parts through JSON', () => {
		const saved = layout.save({
			order: ['total', 'name'],
			widths: [
				['name', 120],
				['total', '2fr']
			],
			hidden: new Set(['when']),
			pinned: { left: ['total'], right: ['actions'] },
			sort: { column: 'name', direction: 'descending' },
			filter: {
				and: [
					{ field: 'day', op: '>', value: new Date(Date.UTC(2024, 0, 15)) },
					{ field: 'big', op: '>', value: BigInt(6) }
				]
			},
			groups: ['name'],
			expanded: { open: 1, toggled: new Set(['a']) }
		});
		const { values, dropped } = layout.parse(JSON.stringify(saved));
		expect(dropped).toEqual([]);
		expect(values).toEqual({
			order: ['total', 'name', 'when', 'actions'],
			widths: new Map<string, unknown>([
				['total', '2fr'],
				['name', 120]
			]),
			hidden: ['when'],
			pinned: { left: ['total'], right: ['actions'] },
			sort: [{ column: 'name', direction: 'descending' }],
			filter: {
				and: [
					{ field: 'day', op: '>', value: '2024-01-15T00:00:00.000Z' },
					{ field: 'big', op: '>', value: '6' }
				]
			},
			groups: ['name'],
			expanded: { open: 1, toggled: ['a'] }
		});
		expect(items.filter(createFilter(items, values.filter)).map((x) => x.id)).toEqual([2]);
		expect(layout.parse(saved).dropped).toEqual([]);
	});

	it('drops what it does not know, and tells what', () => {
		const { values, dropped } = layout.parse({
			version: 1,
			columns: [
				{ id: 'gone', width: 3 },
				{ id: 'name', width: -1, pin: 'top', hidden: 'yes' },
				{ id: 'name' },
				null
			],
			sort: [
				{ column: 'gone', direction: 'ascending' },
				{ column: 'total', direction: 'up' }
			],
			groups: ['gone', 'total', 'total', 7],
			filter: {
				and: [
					{ field: 'gone', op: '=', value: 1 },
					{ field: 'total', op: '>', value: 1 },
					{
						or: [
							{ field: 'total', op: '<', value: 1 },
							{ field: 'x', op: 'blank' }
						]
					},
					{ not: { field: 'y', op: 'blank' } },
					{ quick: 'a', fields: ['name', 'z'] }
				]
			},
			expanded: 'all'
		});
		expect(values.order).toEqual(['name', 'total', 'when', 'actions']);
		expect(values.widths.size).toBe(0);
		expect(values.hidden).toEqual([]);
		expect(values.sort).toEqual([]);
		expect(values.groups).toEqual(['total']);
		expect(values.filter).toEqual({ and: [{ field: 'total', op: '>', value: 1 }] });
		expect(values.expanded).toBe(true);
		expect(dropped.map((d) => `${d.part} ${d.reason} ${d.id ?? ''}`.trim())).toEqual([
			'columns unknown-column gone',
			'columns invalid name',
			'columns invalid name',
			'columns duplicate name',
			'columns invalid',
			'sort unknown-column gone',
			'sort invalid',
			'groups unknown-column gone',
			'groups duplicate total',
			'groups invalid',
			'expanded invalid',
			'filter unknown-column gone',
			'filter unknown-column x',
			'filter unknown-column y',
			'filter unknown-column z'
		]);
	});

	it('gives an empty state for input that is not one', () => {
		for (const input of ['{', '[1]', '"x"', 5, [], { version: 2 }, { columns: [] }]) {
			const { values, dropped } = layout.parse(input);
			expect(dropped).toHaveLength(1);
			expect(values.order).toEqual(['name', 'total', 'when', 'actions']);
		}
		expect(layout.parse(null).dropped).toEqual([]);
		expect(layout.parse(' '.repeat(2_000_000)).dropped[0].reason).toBe('too-large');
		let deep: unknown = { field: 'total', op: 'blank' };
		for (let i = 0; i < 100_000; i++) deep = { not: deep };
		expect(layout.parse({ version: 1, filter: deep }).dropped[0].reason).toBe('too-large');
		const bad = layout.parse({ version: 1, filter: { field: 'total', op: 'contains', value: 1 } });
		expect(bad.values.filter).toBeNull();
		expect(bad.dropped).toEqual([{ part: 'filter', reason: 'invalid' }]);
	});

	it('does not change a prototype', () => {
		const { values } = layout.parse(
			'{"version":1,"__proto__":{"polluted":1},"columns":[{"id":"__proto__"},{"id":"constructor"}],' +
				'"filter":{"field":"total","op":"=","value":1,"__proto__":{"polluted":1}}}'
		);
		expect(({} as Record<string, unknown>).polluted).toBeUndefined();
		expect(values.filter).toEqual({ field: 'total', op: '=', value: 1 });
		expect(Object.keys(values.filter as object)).toEqual(['field', 'op', 'value']);
	});

	it('gives back what it saved, for random states', () => {
		const ids = ['name', 'total', 'when', 'actions'] as const;
		const r = random(5);
		for (let step = 0; step < 300; step++) {
			const some = () => ids.filter(() => r.chance(0.4));
			const left = some();
			const input: StateInput<(typeof ids)[number], never> = {
				order: [...ids].sort(() => r.next() - 0.5),
				widths: some().map((id) => [id, r.pick([10, '20px', '30%', '1.5fr', '40'] as const)]),
				hidden: some(),
				pinned: { left, right: some().filter((id) => !left.includes(id)) },
				sort: some().map((column) => ({
					column,
					direction: r.pick(['ascending', 'descending'] as const)
				})),
				groups: some(),
				expanded: r.pick([true, false, 2, { toggled: ['k'] }])
			};
			const { values, dropped } = layout.parse(JSON.stringify(layout.save(input)));
			expect(dropped).toEqual([]);
			expect(values.order).toEqual(input.order);
			expect(values.widths).toEqual(new Map(input.widths));
			expect(new Set(values.hidden)).toEqual(new Set(input.hidden));
			expect(new Set(values.pinned.left)).toEqual(new Set(left));
			expect(new Set(values.pinned.right)).toEqual(new Set(input.pinned!.right));
			expect(values.sort).toEqual(input.sort);
			expect(values.groups).toEqual(input.groups);
			expect(values.expanded).toEqual(input.expanded);
		}
	});
});

describe('header groups and page size', () => {
	const columns = [{ id: 'a' }, { id: 'b' }] as const;
	const groups = [{ id: 'all', columns: [{ id: 'some', columns: ['a'] }, 'b'] }];

	it('saves them only when it gets them, and drops bad values', () => {
		const state = defineState(columns, { columnGroups: groups });
		expect(state.save()).not.toHaveProperty('pageSize');
		const saved = state.save({ collapsedColumnGroups: ['all', 'some'], pageSize: 'auto' });
		const { values } = state.parse(JSON.stringify(saved));
		expect(values.collapsedColumnGroups).toEqual(['all', 'some']);
		expect(values.pageSize).toBe('auto');
		const bad = state.parse({ ...saved, collapsedColumnGroups: ['no', 4], pageSize: -1 });
		expect(bad.values.collapsedColumnGroups).toEqual([]);
		expect(bad.dropped.map((d) => d.part)).toEqual([
			'collapsedColumnGroups',
			'collapsedColumnGroups',
			'pageSize'
		]);
	});
});

describe('state of the columns of the user', () => {
	const own = defineState(columns, { userColumns: true });
	const made = {
		columnNames: { name: 'Person' },
		columnCopies: [{ id: 'total~1' as const, of: 'total' as const }],
		calculatedColumns: [{ id: 'calc:1' as const, header: 'Double', expression: '[total] * 2' }],
		columnGroupNames: { who: 'People' },
		shownValues: { total: 'rank' as const, 'calc:1': null }
	};

	it('keeps them through JSON, with their ids in the other parts', () => {
		const saved = own.save({
			...made,
			widths: [['calc:1', 90]],
			sort: { column: 'total~1', direction: 'ascending' }
		});
		const { values, dropped } = own.parse(JSON.stringify(saved));
		expect(dropped).toEqual([]);
		expect(values).toMatchObject(made);
		expect(values.sort).toEqual([{ column: 'total~1', direction: 'ascending' }]);
		expect(values.widths.get('calc:1')).toBe(90);
		expect(values.order).toContain('total~1');
	});

	it('drops what is not correct', () => {
		const { values, dropped } = own.parse({
			version: 1,
			columns: [{ id: 'total~7' }, { id: 'name', showAs: { as: 'nothing' }, name: 5 }],
			columnCopies: [
				{ id: 'nope~1', of: 'nope' },
				{ id: 'x', of: 'total' }
			],
			calculatedColumns: [{ id: 'total', header: 'Bad', expression: '1' }],
			columnGroupNames: JSON.parse('{"__proto__":"x"}')
		});
		expect(values.columnCopies).toEqual([]);
		expect(values.calculatedColumns).toEqual([]);
		expect(values.columnNames ?? {}).toEqual({});
		expect(dropped.length).toBeGreaterThanOrEqual(4);
		expect(({} as Record<string, unknown>).polluted).toBeUndefined();
	});
});
