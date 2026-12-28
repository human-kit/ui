import { describe, expect, it } from 'vitest';
import { buildTable, plan, type ChartColumn, type ChartInput } from './data.js';
import { en } from './messages.js';
import type { ChartModel } from './model.js';

type Row = { name: string; kind: string | null; on: boolean; day: string; price: number | null };

const rows: Row[] = [
	{ name: 'a', kind: 'x', on: true, day: '2024-01-05', price: 10 },
	{ name: 'b', kind: 'x', on: false, day: '2024-01-05', price: null },
	{ name: 'c', kind: null, on: true, day: '2024-02-01', price: 30 },
	{ name: 'd', kind: 'y', on: true, day: '2024-02-01', price: 50 }
];
const columns: ChartColumn[] = [
	{ id: 'name', label: 'Name', kind: 'text', field: 'name' },
	{ id: 'kind', label: 'Kind', kind: 'text', field: 'kind' },
	{ id: 'on', label: 'On', kind: 'boolean', field: 'on' },
	{ id: 'day', label: 'Day', kind: 'date', field: 'day' },
	{ id: 'price', label: 'Price', kind: 'number', field: 'price' }
];
const input = (more: Partial<ChartInput> = {}, list = columns): ChartInput => ({
	columns: list,
	order: rows.map((_, i) => i),
	value: (row, column) => rows[row]![column as keyof Row],
	row: (row) => rows[row],
	sorted: false,
	groupBy: [],
	locale: 'en-US',
	words: en,
	...more
});
const table = (model: ChartModel, more?: Partial<ChartInput>, list?: ChartColumn[]) => {
	const given = input(more, list);
	return buildTable(given, plan(model, given, false));
};
const values = (t: ReturnType<typeof table>) => t.data.map((d) => [d.c, d.v]);

describe('the data of a chart', () => {
	it('guesses a column with repeated values as the category, and a number as the series', () => {
		const chart = plan({}, input(), false);
		expect(chart).toMatchObject({
			source: 'rows',
			type: 'bar',
			category: 'kind',
			series: ['price']
		});
	});

	it('names a blank category, and leaves out a category without a number', () => {
		expect(values(table({ category: 'kind', series: ['price'] }))).toEqual([
			['x', 10],
			['(Blank)', 30],
			['y', 50]
		]);
		expect(values(table({ category: 'name', series: ['price'] })).map(([c]) => c)).toEqual([
			'a',
			'c',
			'd'
		]);
	});

	it('gives the words of a boolean, and the values that a filter needs', () => {
		const t = table({ category: 'on', series: ['price'], aggregate: 'max' });
		expect(values(t)).toEqual([['Yes', 50]]);
		expect(t.categories[0]!.values).toEqual([true]);
		expect(t.series[0]!.name).toBe('Maximum of Price');
	});

	it('names a category of texts as the grid shows it, and keeps its value for a filter', () => {
		const t = table(
			{ category: 'kind', series: ['price'] },
			{ text: (row, id) => `${id}: ${rows[row]![id as keyof Row]}` }
		);
		expect(t.categories[0]!.label).toBe('kind: x');
		expect(t.categories[0]!.values).toEqual(['x']);
	});

	it('counts the values that are not blank', () => {
		expect(values(table({ category: 'kind', series: ['price'], aggregate: 'count' }))).toEqual([
			['x', 1],
			['(Blank)', 1],
			['y', 1]
		]);
	});

	it('takes the aggregate of the column, also a function', () => {
		const own = columns.map((c) =>
			c.id === 'price'
				? { ...c, aggregate: (list: unknown[], all: unknown[]) => list.length * 100 + all.length }
				: c
		);
		expect(values(table({ category: 'kind', series: ['price'] }, {}, own))).toEqual([
			['x', 202],
			['(Blank)', 101],
			['y', 101]
		]);
	});

	it('puts ISO dates in their order, on a time axis for a line', () => {
		const t = table({ category: 'day', series: ['price'] }, { order: [3, 2, 1, 0] });
		expect(t.type).toBe('line');
		expect(t.time).toBe(true);
		expect(t.data.map((d) => [d.d!.getMonth(), d.v])).toEqual([
			[0, 10],
			[1, 80]
		]);
		expect(t.categories[1]!.between).toEqual(['2024-02-01', '2024-02-01']);
	});

	it('gives a scatter for two numbers of the selected cells', () => {
		const list: ChartColumn[] = [
			...columns,
			{ id: 'cost', label: 'Cost', kind: 'number', field: 'cost' }
		];
		const given = input({ range: ['price', 'cost'], value: (row) => row * 2 }, list);
		expect(plan({}, given, false)).toMatchObject({
			source: 'range',
			type: 'scatter',
			category: 'price',
			series: ['cost']
		});
	});

	it('leaves out the series of a model that are not in the selected cells', () => {
		const chart = plan({ series: ['price'] }, input({ range: ['kind', 'name'] }), false);
		expect(chart.series).toEqual(['$count']);
	});
});
