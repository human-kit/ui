import { describe, expectTypeOf, it } from 'vitest';
import {
	aggregate,
	aggregateRows,
	applyChanges,
	applyToAggregates,
	applyToGrouping,
	createFilter,
	copyRange,
	createEditor,
	createFormulaSheet,
	createHistory,
	createServerSource,
	defineState,
	formulaFunction,
	isFormulaError,
	isServerGroup,
	pdfTable,
	readRecords,
	writePdf,
	showAs,
	showPivotAs,
	defineAggregate,
	defineComputed,
	defineFilter,
	defineSort,
	fillSeries,
	groupRows,
	isIsoDate,
	parseFilter,
	pivot,
	setPatch,
	sortRows,
	summarizeRange,
	toCsv,
	toTsv,
	treeFromChildren,
	treeFromParents,
	treeFromPaths,
	xlsxSheet,
	type FormulaValue,
	type IsoDate,
	type ReadSheet,
	type Selection,
	type ServerGroup,
	type StandardSchema
} from './index.js';

// `tsc` reads this file. A line after `@ts-expect-error` must be an error.
const items = [
	{
		id: 1,
		name: 'Ana',
		total: 10 as number | null,
		status: 'paid' as 'paid' | 'open',
		day: '2024-03-05',
		created: new Date(0),
		big: BigInt(1),
		active: true,
		tags: ['a'],
		note: undefined as string | undefined,
		parentId: null as number | null
	}
];
const sparse = [
	{ id: 'a', price: 1 },
	{ id: 'b', price: undefined }
];

function filters(text: string) {
	createFilter(items, { field: 'total', op: 'between', value: [1, 5] });
	createFilter(items, { field: 'total', op: 'blank' });
	createFilter(items, { field: 'name', op: 'contains', value: text });
	createFilter(items, { field: 'status', op: 'in', value: ['paid', null] });
	createFilter(items, { field: 'day', op: '<', value: '2024-01-01' });
	createFilter(items, { field: 'day', op: 'between', value: ['2024-01-01', new Date()] });
	createFilter(items, { field: 'created', op: '>=', value: '2024-01-01T10:00:00Z' });
	createFilter(items, { field: 'big', op: '>', value: '12' });
	createFilter(items, { field: 'big', op: '=', value: BigInt(3) });
	createFilter(items, { field: 'active', op: '=', value: false });
	createFilter(items, { field: 'note', op: 'startsWith', value: 'x' });
	createFilter(items, { field: 'tags', op: 'notBlank' });
	createFilter(items, {
		or: [{ not: { field: 'total', op: '>', value: 1 } }, { quick: 'ana', fields: ['name'] }]
	});
	createFilter(sparse, { field: 'price', op: '>', value: 0 });
	if (isIsoDate(text)) createFilter(items, { field: 'day', op: '=', value: text });
	const kept = defineFilter(items, { field: 'total', op: '>', value: 3 });
	createFilter(items, kept);
	const read = parseFilter(items, JSON.parse(text));
	createFilter(items, read);

	// @ts-expect-error -- a field that does not exist
	createFilter(items, { field: 'totl', op: '=', value: 1 });
	// @ts-expect-error -- a text operator on a number
	createFilter(items, { field: 'total', op: 'contains', value: '1' });
	// @ts-expect-error -- a text for a number
	createFilter(items, { field: 'total', op: '=', value: '1' });
	// @ts-expect-error -- `between` needs two values
	createFilter(items, { field: 'total', op: 'between', value: [1] });
	// @ts-expect-error -- not a value of the union
	createFilter(items, { field: 'status', op: 'in', value: ['lost'] });
	// @ts-expect-error -- a text that is not a date
	createFilter(items, { field: 'name', op: '<', value: 'abc' });
	// @ts-expect-error -- an order of booleans
	createFilter(items, { field: 'active', op: '>', value: true });
	// @ts-expect-error -- a list only takes `blank`
	createFilter(items, { field: 'tags', op: 'equals', value: 'a' });
	// @ts-expect-error -- `blank` has no value
	createFilter(items, { field: 'name', op: 'blank', value: 'a' });
	// @ts-expect-error -- inside a group too
	createFilter(items, { and: [{ field: 'total', op: 'endsWith', value: 'a' }] });
	// @ts-expect-error -- a quick filter field that does not exist
	createFilter(items, { quick: 'a', fields: ['nope'] });
}

function sorts() {
	sortRows(items, [{ field: 'name' }, { field: 'total', direction: 'descending' }]);
	sortRows(items, [{ field: 'created' }, { field: 'big' }, { field: 'active' }]);
	sortRows(items, [
		{
			field: 'total',
			compare: (a, b, rowA) => {
				expectTypeOf(a).toEqualTypeOf<number>();
				expectTypeOf(rowA.name).toEqualTypeOf<string>();
				return a - b;
			}
		},
		{ field: 'tags', compare: (a, b) => a.length - b.length }
	]);
	const kept = defineSort(items, [{ field: 'name', direction: 'ascending' }]);
	sortRows(items, kept);

	// @ts-expect-error -- a field that does not exist
	sortRows(items, [{ field: 'nope' }]);
	// @ts-expect-error -- objects need `compare`
	sortRows(items, [{ field: 'tags' }]);
	// @ts-expect-error -- not a direction
	sortRows(items, [{ field: 'name', direction: 'asc' }]);
}

function aggregates() {
	const grouping = groupRows(items, ['status', { field: 'created', by: (d) => d.getFullYear() }]);
	const group = grouping.group(0);
	if (group.field === 'status') expectTypeOf(group.value).toEqualTypeOf<'paid' | 'open' | null>();
	else expectTypeOf(group.value).toEqualTypeOf<number | null>();

	const spread = defineAggregate(items, {
		field: 'total',
		from: (v, row) => ({ low: v, high: v, name: row.name }),
		merge: (a, b) => ({
			low: Math.min(a.low, b.low),
			high: Math.max(a.high, b.high),
			name: a.name
		}),
		result: (s) => s.high - s.low
	});
	const names = defineAggregate(items, {
		field: 'name',
		from: (v) => [v],
		merge: (a, b) => [...a, ...b]
	});
	const out = aggregate(grouping, items, {
		total: 'sum',
		name: 'max',
		n: { fn: 'count' },
		mean: { field: 'total', fn: 'avg' },
		top: { field: 'big', fn: 'sum' },
		when: { field: 'created', fn: 'min' },
		who: { field: 'status', fn: 'first' },
		spread,
		names
	}).total();
	expectTypeOf(out.total).toEqualTypeOf<number>();
	expectTypeOf(out.name).toEqualTypeOf<string | null>();
	expectTypeOf(out.n).toEqualTypeOf<number>();
	expectTypeOf(out.mean).toEqualTypeOf<number | null>();
	expectTypeOf(out.top).toEqualTypeOf<bigint>();
	expectTypeOf(out.when).toEqualTypeOf<Date | null>();
	expectTypeOf(out.who).toEqualTypeOf<'paid' | 'open' | null>();
	expectTypeOf(out.spread).toEqualTypeOf<number | null>();
	expectTypeOf(out.names).toEqualTypeOf<string[] | null>();
	expectTypeOf(aggregateRows(items, { total: 'min' }).total).toEqualTypeOf<number | null>();
	expectTypeOf(aggregate(grouping, items, { total: 'sum' }).value(0, 'total')).toBeNumber();

	// @ts-expect-error -- a sum of texts
	aggregate(grouping, items, { name: 'sum' });
	// @ts-expect-error -- a sum of texts, in the long form
	aggregate(grouping, items, { x: { field: 'name', fn: 'sum' } });
	// @ts-expect-error -- an average of big integers
	aggregate(grouping, items, { big: 'avg' });
	// @ts-expect-error -- a name that is not a field needs a field
	aggregate(grouping, items, { totl: 'sum' });
	// @ts-expect-error -- a field that does not exist
	aggregate(grouping, items, { x: { field: 'nope', fn: 'count' } });
	// @ts-expect-error -- a field that does not exist
	groupRows(items, ['nope']);
	// @ts-expect-error -- objects need `by`
	groupRows(items, ['tags']);
	// @ts-expect-error -- a custom aggregate for a field that does not exist
	defineAggregate(items, { field: 'nope', from: () => 1, merge: (a: number) => a });
	// @ts-expect-error -- not a key of the measures
	aggregate(grouping, items, { total: 'sum' }).value(0, 'other');
}

function pivots() {
	const result = pivot(items, {
		rows: ['status'],
		columns: [{ field: 'created', by: (d) => d.getFullYear() }],
		values: { total: 'sum', who: { field: 'name', fn: 'last' } }
	});
	expectTypeOf(result.total(-1).total).toBeNumber();
	expectTypeOf(result.total(-1).who).toEqualTypeOf<string | null>();
	expectTypeOf(result.columns[0].measure).toEqualTypeOf<'total' | 'who'>();
	expectTypeOf(result.columns[0].path).toEqualTypeOf<readonly (number | null)[]>();
	result.value(0, result.columns[0]);
	// @ts-expect-error -- a sum of texts
	pivot(items, { rows: ['status'], columns: [], values: { name: 'sum' } });
	// @ts-expect-error -- a field that does not exist
	pivot(items, { rows: ['nope'], columns: [], values: { total: 'sum' } });
}

function trees() {
	treeFromParents(items, { id: 'id', parent: 'parentId' });
	treeFromPaths(items, (row) => [row.status, row.name]);
	type Node = { name: string; children?: Node[] };
	const roots: Node[] = [];
	const tree = treeFromChildren(roots, (node) => node.children);
	tree.flatten({ filter: (node) => node.name.length > 0 });
	// @ts-expect-error -- a field that does not exist
	treeFromParents(items, { id: 'id', parent: 'nope' });
	// @ts-expect-error -- a field that cannot be a key
	treeFromParents(items, { id: 'tags', parent: 'parentId' });
}

function exports_() {
	toCsv(items, {
		columns: [
			'name',
			{ field: 'total', header: 'Total', format: (v, row) => `${v.toFixed(2)} ${row.name}` },
			{ field: 'tags', format: (tags) => tags.join(' ') },
			{ header: 'Twice', value: (row) => (row.total ?? 0) * 2 }
		]
	});
	toTsv(items, { columns: ['id', 'day'] });
	xlsxSheet(items, {
		columns: [
			'name',
			{ field: 'total', format: { currency: 'USD' } },
			{ field: 'day', format: 'date' },
			{ field: 'created', format: 'datetime' },
			{ field: 'name', href: (name) => `mailto:${name}` },
			{ field: 'total', href: (total, row) => `tel:${total.toFixed()}${row.id}` },
			{ header: 'x', value: (row) => ({ formula: `${row.id}*2` }) },
			{ header: 'y', formula: (line, row) => `B${line}+${row.id}` }
		]
	});
	// @ts-expect-error -- a field that does not exist
	toCsv(items, { columns: ['nope'] });
	// @ts-expect-error -- objects need `format`
	toCsv(items, { columns: ['tags'] });
	// @ts-expect-error -- a date format on a number
	xlsxSheet(items, { columns: [{ field: 'total', format: 'date' }] });
	// @ts-expect-error -- a number format on a date
	xlsxSheet(items, { columns: [{ field: 'created', format: 'percent' }] });
	// @ts-expect-error -- objects cannot go in a cell
	xlsxSheet(items, { columns: ['tags'] });
}

function changes(row: (typeof items)[number]) {
	const out = applyChanges(items, { add: [row], update: [row], remove: [1] });
	expectTypeOf(out.items).toEqualTypeOf<readonly (typeof row)[]>();
	expectTypeOf(out.missing).toEqualTypeOf<number[]>();
	const byName = applyChanges(items, { remove: ['Ana'] }, { key: 'name' });
	expectTypeOf(byName.missing).toEqualTypeOf<string[]>();
	applyChanges(items, { remove: ['1'] }, { key: (r) => `${r.id}` });
	// @ts-expect-error -- not a key that the function gives
	applyChanges(items, { remove: ['x'] }, { key: (r) => `${r.id}` });
	const history = createHistory();
	history.run(setPatch(row, 'total', 5));
	history.run(setPatch(row, 'total', null));

	// @ts-expect-error -- the key is a number
	applyChanges(items, { remove: ['1'] });
	// @ts-expect-error -- a row without all the fields
	applyChanges(items, { update: [{ id: 1 }] });
	// @ts-expect-error -- rows without `id` need `key`
	applyChanges([{ sku: 'a' }], { remove: ['a'] });
	// @ts-expect-error -- not a value of the field
	history.run(setPatch(row, 'total', 'five'));
	// @ts-expect-error -- not a value of the union
	setPatch(row, 'status', 'lost');
}

const orders = [
	{
		id: 1,
		total: 10,
		tax: null as number | null,
		name: 'Ana',
		city: null as string | null,
		status: 'open' as 'open' | 'paid',
		priority: 1 as 1 | 2 | 3,
		at: new Date(0),
		day: '2024-01-01' as IsoDate,
		big: BigInt(1),
		ok: true,
		meta: { tag: 'a' }
	}
];

function computedColumns() {
	const computed = defineComputed(orders, [
		{ id: 'net', accessor: (row) => row.total * 0.79 },
		{ id: 'label', accessor: (row) => `${row.name}!` }
	]);
	createFilter(orders, { field: 'net', op: '>', value: 3 }, { computed });
	sortRows(orders, [{ field: 'net', compare: (a, b) => a - b }], { computed });
	const grouping = groupRows(orders, [{ field: 'net', by: (net) => net > 1 }, 'label'], {
		computed
	});
	const group = grouping.group(0);
	if (group.field === 'label') expectTypeOf(group.value).toEqualTypeOf<string | null>();
	const values = aggregate(grouping, orders, { net: 'sum', label: 'min' }, { computed });
	expectTypeOf(values.total()).toEqualTypeOf<{ net: number; label: string | null }>();
	const table = pivot(
		orders,
		{ rows: ['label'], columns: ['status'], values: { net: 'avg' } },
		{ computed }
	);
	expectTypeOf(table.total(0).net).toEqualTypeOf<number | null>();
	toCsv(orders, { columns: ['net', { field: 'label', format: (v) => v.toUpperCase() }], computed });
	xlsxSheet(orders, { columns: [{ field: 'net', format: 'decimal' }, 'label'], computed });

	// @ts-expect-error -- a text operator on a computed number
	createFilter(orders, { field: 'net', op: 'contains', value: 'a' }, { computed });
	// @ts-expect-error -- a computed column that does not exist
	sortRows(orders, [{ field: 'gross' }], { computed });
	// @ts-expect-error -- a sum of a computed text
	aggregate(grouping, orders, { label: 'sum' }, { computed });
	// @ts-expect-error -- without the computed columns, the field does not exist
	groupRows(orders, ['net']);
	// @ts-expect-error -- a number format on a computed text
	xlsxSheet(orders, { columns: [{ field: 'label', format: 'decimal' }], computed });
}

function editOptions() {
	const editor = createEditor(orders, {
		columns: {
			total: { min: 0, max: 9, validate: (v) => v.toFixed(0) !== '1' },
			tax: { empty: null, validate: (v, row) => (v ?? 0) < row.total || 'Too large' },
			name: { validate: (v) => v.length > 0 },
			status: { options: ['open', { value: 'paid', label: 'Paid' }] },
			priority: { options: [1, 2] },
			at: { min: new Date(0) },
			day: { type: 'date', max: '2030-01-01' },
			big: { min: BigInt(0) },
			ok: true,
			meta: { parse: (text) => ({ tag: text }), format: (v) => v.tag }
		},
		onEdit(edits) {
			expectTypeOf(edits[0].changes.total).toEqualTypeOf<number | undefined>();
			expectTypeOf(edits[0].row.status).toEqualTypeOf<'open' | 'paid'>();
		}
	});
	const draft = editor.begin(0, 'status');
	draft?.set('paid');
	expectTypeOf(editor.value(0, 'tax')).toEqualTypeOf<number | null>();
	void editor.write([{ index: 0, field: 'total', value: 2 }]);
	// @ts-expect-error -- a value that the field does not have
	draft?.set('closed');
	// @ts-expect-error -- a text for a number field
	void editor.write([{ index: 0, field: 'total', value: '2' }]);
	// @ts-expect-error -- a field that does not exist
	editor.begin(0, 'totals');

	const onEdit = () => {};
	// @ts-expect-error -- `min` on a text
	createEditor(orders, { columns: { name: { min: 1 } }, onEdit });
	// @ts-expect-error -- a number limit on a date
	createEditor(orders, { columns: { at: { min: 1 } }, onEdit });
	// @ts-expect-error -- a value that is not of the field
	createEditor(orders, { columns: { status: { options: ['closed'] } }, onEdit });
	// @ts-expect-error -- a number that the field does not have
	createEditor(orders, { columns: { priority: { options: [4] } }, onEdit });
	// @ts-expect-error -- a type with a few values needs its options
	createEditor(orders, { columns: { status: true }, onEdit });
	// @ts-expect-error -- an object needs `parse` or options
	createEditor(orders, { columns: { meta: true }, onEdit });
	// @ts-expect-error -- a date as text needs `type: 'date'`
	createEditor(orders, { columns: { day: true }, onEdit });
	// @ts-expect-error -- `null` for a field that does not accept it
	createEditor(orders, { columns: { total: { empty: null } }, onEdit });
	// @ts-expect-error -- a type that does not agree with the field
	createEditor(orders, { columns: { total: { type: 'text' } }, onEdit });
	// @ts-expect-error -- a column of a field that does not exist
	createEditor(orders, { columns: { totals: true }, onEdit });
	// @ts-expect-error -- a schema whose output is not the field
	createEditor(orders, { columns: { total: { validate: textSchema } }, onEdit });
	createEditor(orders, { columns: { name: { validate: textSchema } }, onEdit });

	const keyless = [{ code: 'a', qty: 1 }];
	createEditor(keyless, { columns: { qty: true }, key: (row) => row.code, onEdit });
	// @ts-expect-error -- rows without `id` need `key`
	createEditor(keyless, { columns: { qty: true }, onEdit });
}
declare const textSchema: StandardSchema<string, string>;

function ranges(selection: Selection) {
	const computed = defineComputed(orders, [{ id: 'net', accessor: (row) => row.total * 0.79 }]);
	const view = {
		columns: ['total', { field: 'net', format: (v: number) => v.toFixed(2) }]
	} as const;
	copyRange(orders, selection, { ...view, computed, values: 'raw' });
	summarizeRange(orders, selection, { columns: ['total', 'net'], computed });
	expectTypeOf(fillSeries([new Date()], 2)).toEqualTypeOf<Date[]>();
	const editor = createEditor(orders, { columns: {}, computed, onEdit: () => {} });
	void editor.paste(view, [['1']], { top: 0, left: 0, bottom: 0, right: 0 });
	// @ts-expect-error -- a column that does not exist
	summarizeRange(orders, selection, { columns: ['gross'] });
	// @ts-expect-error -- an object needs a format
	copyRange(orders, selection, { columns: ['meta'] });
}

describe('types', () => {
	it('accepts the correct uses and rejects the wrong ones, which `tsc` checks', () => {
		expectTypeOf([
			filters,
			sorts,
			aggregates,
			pivots,
			trees,
			exports_,
			changes,
			computedColumns,
			editOptions,
			ranges,
			transactions,
			formulas,
			servers,
			shown,
			states,
			records,
			pdfs
		]).toBeArray();
	});
});

function transactions() {
	const grouping = groupRows(orders, ['status']);
	const values = aggregate(grouping, orders, { total: 'sum' });
	const change = applyChanges(orders, { remove: [1] });
	applyToGrouping(grouping, change);
	applyToAggregates(values, change);
	const other = applyChanges([{ id: 1, code: 'a' }], { remove: [1] });
	// @ts-expect-error -- a change of other rows
	applyToGrouping(grouping, other);
	// @ts-expect-error -- a change of other rows
	applyToAggregates(values, other);
}

function formulas() {
	const invoices = [{ id: 1, price: 2, qty: 3, label: 'a' }];
	const sheet = createFormulaSheet(invoices, {
		formulas: { total: '[price]*[qty]', tax: '[total]*0.21' },
		functions: {
			TWICE: formulaFunction(['number', 'text?', '...number'], (n, unit, ...more) => {
				expectTypeOf(n).toEqualTypeOf<number>();
				expectTypeOf(unit).toEqualTypeOf<string | undefined>();
				expectTypeOf(more).toEqualTypeOf<number[]>();
				return n * 2;
			})
		}
	});
	sheet.setFormula(1, 'total', '=1');
	sheet.setColumnFormula('tax', null);
	sheet.setFormulas([{ key: 1, field: 'price', formula: '=2' }]);
	expectTypeOf(sheet.columns).toEqualTypeOf<
		readonly ('id' | 'price' | 'qty' | 'label' | 'total' | 'tax')[]
	>();
	expectTypeOf(sheet.value(1, 'price')).toEqualTypeOf<number | FormulaValue | undefined>();
	const value = sheet.value(1, 'total');
	if (isFormulaError(value)) expectTypeOf(value.code).toBeString();
	sheet.xlsxColumns(['price', 'total']);
	xlsxSheet(invoices, { columns: sheet.xlsxColumns() });
	defineComputed(invoices, [{ id: 'due', accessor: sheet.numberAccessor('total') }]);

	const keyless = [{ code: 'a', qty: 1 }];
	const other = createFormulaSheet(keyless, { getKey: (row) => row.code });
	other.value('a', 'qty');
	// @ts-expect-error -- the key is a text
	other.value(1, 'qty');
	// @ts-expect-error -- rows without `id` need `getKey`
	createFormulaSheet(keyless);
	// @ts-expect-error -- the key is a number
	sheet.value('1', 'price');
	// @ts-expect-error -- a field that does not exist
	sheet.value(1, 'prices');
	// @ts-expect-error -- a field that does not exist
	sheet.setFormula(1, 'totl', '=1');
	// @ts-expect-error -- a formula with a field that does not exist
	createFormulaSheet(invoices, { formulas: { total: '[price]*[qtty]' } });
	// @ts-expect-error -- a column that does not exist
	createFormulaSheet(invoices, { columns: ['nope'] });
	// @ts-expect-error -- a kind that does not exist
	formulaFunction(['integer'], () => 1);
	// @ts-expect-error -- the argument is a number
	formulaFunction(['number'], (n) => n.toUpperCase());
	// @ts-expect-error -- not a value of a cell
	formulaFunction(['number'], () => ({ a: 1 }));
}

type Person = { id: number; name: string; age: number; tags: string[] };
declare const parsePerson: (input: unknown) => Person;
declare const loadPeople: () => Promise<{ rows: Person[] }>;
declare const readJson: () => Promise<{ rows: ReturnType<typeof JSON.parse>[] }>;

function servers() {
	const source = createServerSource({ load: loadPeople });
	expectTypeOf(source.row(0)).toEqualTypeOf<Person | undefined>();
	source.setQuery({
		filter: { field: 'age', op: '>', value: 1 },
		sort: [{ field: 'name' }],
		aggregates: { age: 'sum' },
		pivot: ['name']
	});
	source.apply({ remove: [1], update: [{ id: 1, name: 'a', age: 2, tags: [] }] });

	const parsed = createServerSource({
		load: readJson,
		row: parsePerson,
		groups: true,
		getKey: (row) => row.id
	});
	expectTypeOf(parsed.row(0)).toEqualTypeOf<Person | ServerGroup | undefined>();
	parsed.setQuery({ groupBy: ['name'] });
	const row = parsed.row(0);
	if (row && !isServerGroup(row)) expectTypeOf(row).toEqualTypeOf<Person>();

	const unchecked = createServerSource({ load: readJson });
	expectTypeOf(unchecked.row(0)).toEqualTypeOf<unknown>();

	const codes = async () => ({ rows: [{ code: 'a' }] });
	createServerSource({ load: codes, getKey: (row) => row.code });
	// @ts-expect-error -- rows without `id` need `getKey`
	createServerSource({ load: codes });
	// @ts-expect-error -- the same with a parser
	createServerSource({ load: readJson, row: (input) => ({ code: String(input) }) });

	// @ts-expect-error -- a sort by a field that does not exist
	source.setQuery({ sort: [{ field: 'nme' }] });
	// @ts-expect-error -- a sum of a text
	source.setQuery({ aggregates: { name: 'sum' } });
	// @ts-expect-error -- a text operator on a number
	source.setQuery({ filter: { field: 'age', op: 'contains', value: '1' } });
	// @ts-expect-error -- `groupBy` needs `groups`
	source.setQuery({ groupBy: ['name'] });
	// @ts-expect-error -- a group of a list
	parsed.setQuery({ groupBy: ['tags'] });
	// @ts-expect-error -- not a row
	source.apply({ add: [{ id: 1 }] });
	// @ts-expect-error -- the key is a number
	source.apply({ remove: ['1'] });
	// @ts-expect-error -- the first query has the same rules
	createServerSource({ load: loadPeople, query: { sort: [{ field: 'nme' }] } });
}

function shown() {
	const grouping = groupRows(orders, ['status']);
	const totals = aggregate(grouping, orders, { total: 'sum', big: 'sum', name: 'first' });
	const view = showAs(grouping, totals);
	expectTypeOf(view.value(0, 'total', 'percentOfTotal')).toEqualTypeOf<number | null>();
	expectTypeOf(view.value(0, 'big', 'difference')).toEqualTypeOf<bigint | null>();
	expectTypeOf(view.value(0, 'big', 'rank')).toEqualTypeOf<number | null>();
	// @ts-expect-error -- a measure of text
	view.value(0, 'name', 'rank');
	// @ts-expect-error -- not a measure
	view.value(0, 'status', 'rank');
	// @ts-expect-error -- not a mode
	view.value(0, 'total', 'percentOfRowTotal');
	const table = pivot(orders, { rows: ['status'], columns: ['ok'], values: { total: 'sum' } });
	const cells = showPivotAs(table);
	showPivotAs(table).value(0, table.columns[0], 'difference', { along: 'columns' });
	for (const column of table.columns) {
		expectTypeOf(cells.value(0, column, 'percentOfRowTotal')).toEqualTypeOf<number | null>();
		// @ts-expect-error -- not a mode
		cells.value(0, column, 'percent');
	}
}

function states(text: string) {
	const layout = defineState(['name', { id: 'total' }, { accessorKey: 'day' }], {
		filter: (input) => parseFilter(orders, input)
	});
	const { values } = layout.parse(text);
	expectTypeOf(values.order).toEqualTypeOf<('name' | 'total' | 'day')[]>();
	expectTypeOf(values.widths.get).parameter(0).toEqualTypeOf<'name' | 'total' | 'day'>();
	expectTypeOf(values.filter).not.toBeUnknown();
	expectTypeOf(values.filter).not.toBeAny();
	createFilter(orders, values.filter ?? { and: [] });
	layout.save(values);
	layout.save({ widths: [['name', 120]], sort: { column: 'total', direction: 'ascending' } });
	// @ts-expect-error -- a column that does not exist
	layout.save({ order: ['totl'] });
	// @ts-expect-error -- a width of a column that does not exist
	layout.save({ widths: [['nope', 1]] });
	// @ts-expect-error -- not a direction
	layout.save({ sort: { column: 'name', direction: 'up' } });
}

declare const readSheet: ReadSheet;

function records() {
	const { rows, errors } = readRecords(readSheet, {
		name: { type: 'string', required: true },
		total: 'number',
		day: { type: 'date', header: 'Day' },
		kind: { parse: (value) => (value === 'a' || value === 'b' ? value : undefined) }
	});
	expectTypeOf(rows).toEqualTypeOf<
		{ name: string; total: number | null; day: Date | null; kind: 'a' | 'b' }[]
	>();
	expectTypeOf(errors[0].key).toEqualTypeOf<'name' | 'total' | 'day' | 'kind'>();
	// @ts-expect-error -- not a type of column
	readRecords(readSheet, { name: 'text' });
	// @ts-expect-error -- a property that does not exist
	void rows[0]?.nope;
}

function pdfs() {
	const table = pdfTable(items, {
		columns: [
			'name',
			{ field: 'total', format: { currency: 'USD' }, style: (v) => ({ bold: v > 1 }) },
			{ field: 'total', format: (v, row) => `${v.toFixed(2)} ${row?.name ?? ''}` },
			{ field: 'day', format: 'date' },
			{ field: 'created', format: { month: 'long' } },
			{ field: 'tags', format: (tags) => tags.join(' ') },
			{ field: 'name', href: (name, row) => `mailto:${name}${row.id}` },
			{ header: 'x', value: (row) => ({ link: `tel:${row.id}`, text: row.name }) }
		],
		rowStyle: (row) => (row.active ? { italic: true } : undefined)
	});
	void writePdf([table], {
		footer: { right: ({ page, pages }) => `${page}/${pages}` },
		onTextProblem: (problem) => expectTypeOf(problem.reason).toEqualTypeOf<'glyph' | 'shaping'>()
	});

	const computed = defineComputed(orders, [{ id: 'net', accessor: (row) => row.total * 0.79 }]);
	const grouping = groupRows(orders, ['status']);
	const totals = aggregate(grouping, orders, { total: 'sum', tax: 'sum', at: 'min', big: 'sum' });
	const list = grouping.flatten({ totals: 'bottom' });
	const label = (id: number) => `${grouping.group(id).value}`;
	pdfTable(orders, {
		computed,
		columns: [{ field: 'net', format: (v) => v.toFixed(2) }, 'total', 'name'],
		groups: { list, label, totals: (id) => totals.get(id) }
	});
	pdfTable(orders, {
		groups: { list, label, totals: () => ({ name: { value: 3, format: 'integer' }, total: 1 }) }
	});
	pdfTable(orders, {
		groups: { list, label, continued: false, totalLabel: (id) => (id === null ? 'All' : label(id)) }
	});
	// @ts-expect-error -- the total of all rows has `null` as its group
	pdfTable(orders, { groups: { list, label, totalLabel: (id) => id.toFixed() } });

	// @ts-expect-error -- a field that does not exist
	pdfTable(items, { columns: ['nope'] });
	// @ts-expect-error -- objects need a function in `format`
	pdfTable(items, { columns: ['tags'] });
	// @ts-expect-error -- the same in the long form
	pdfTable(items, { columns: [{ field: 'tags' }] });
	// @ts-expect-error -- a date format on a number
	pdfTable(items, { columns: [{ field: 'total', format: 'date' }] });
	// @ts-expect-error -- a number format on a date
	pdfTable(items, { columns: [{ field: 'created', format: 'percent' }] });
	// @ts-expect-error -- a format on a boolean
	pdfTable(items, { columns: [{ field: 'active', format: 'integer' }] });
	// @ts-expect-error -- not a method of a number
	pdfTable(items, { columns: [{ field: 'total', format: (v) => v.toUpperCase() }] });
	// @ts-expect-error -- a line of totals has no row
	pdfTable(items, { columns: [{ field: 'total', format: (v, row) => `${v}${row.name}` }] });
	// @ts-expect-error -- not a field of the row
	pdfTable(items, { rowStyle: (row) => (row.nope ? {} : undefined) });
	// @ts-expect-error -- a text for the total of a number
	pdfTable(orders, { groups: { list, label, totals: () => ({ total: 'many' }) } });
	// @ts-expect-error -- a computed column that does not exist
	pdfTable(orders, { columns: ['gross'], computed });
	// @ts-expect-error -- not a size of a page
	void writePdf([table], { pageSize: 'a9' });
}
