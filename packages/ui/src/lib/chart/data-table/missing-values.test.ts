import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { scaleBand } from '../scales/band.js';
import { scaleTime } from '../scales/time.js';
import ValuesTest from '../root/values-test.svelte';

const band = { type: scaleBand };
/** The rows of the body: the text of each cell, with the header cell in brackets. */
const rows = () =>
	[...document.querySelectorAll('tbody tr')].map((row) =>
		[...row.children].map((cell) =>
			cell.tagName === 'TH' ? `[${cell.textContent}]` : cell.textContent!
		)
	);
const head = () => [...document.querySelectorAll('thead th')].map((th) => th.textContent!);
const points = () => [...document.querySelectorAll('[data-point]')];

const months = [
	{ k: 'Jan', v: 1 },
	{ k: 'Feb', v: null },
	{ k: 'Mar' },
	{ k: 'Apr', v: NaN },
	{ k: 'May', v: 5 }
];
const table = [
	['[Jan]', '1'],
	['[Feb]', ''],
	['[Mar]', ''],
	['[Apr]', ''],
	['[May]', '5']
];

describe('Chart.DataTable: a row without a value', () => {
	it.each(['Line', 'Area', 'Bar'] as const)(
		'keeps the row, with an empty cell: %s',
		async (mark) => {
			await render(ValuesTest, { mark, data: months, xScale: band });
			expect(rows()).toEqual(table);
		}
	);

	it.each(['Lollipop', 'Radar', 'RadialBar', 'PolarArea', 'Stream'] as const)(
		'keeps the row of a mark that makes its series again: %s',
		async (mark) => {
			await render(ValuesTest, { mark, data: months, own: mark === 'Stream', xScale: band });
			expect(rows()).toEqual(table);
		}
	);

	it.each(['Funnel', 'Waffle'] as const)('keeps the row of a part of a whole: %s', async (mark) => {
		await render(ValuesTest, { mark, data: months, xScale: band });
		expect(rows().map(([key, value, share]) => [key, value, !!share])).toEqual(
			table.map(([key, value]) => [key, value, !!value])
		);
	});

	it('puts the rows of a beeswarm without a point last', async () => {
		await render(ValuesTest, { mark: 'Beeswarm', data: months, xScale: band });
		expect(rows().map(([key]) => key)).toEqual(['Jan', 'May', 'Feb', 'Mar', 'Apr']);
	});

	it('keeps the row of horizontal bars, and of a mark with its own data', async () => {
		await render(ValuesTest, { mark: 'Bar', data: months, horizontal: true, yScale: band });
		expect(rows()).toEqual(table);
		document.body.innerHTML = '';
		await render(ValuesTest, { mark: 'Bar', data: months, own: true, xScale: band });
		expect(rows()).toEqual(table);
	});

	it('keeps the row of a slice, with an empty share', async () => {
		await render(ValuesTest, { mark: 'Arc', data: months, xScale: band });
		expect(rows()).toEqual([
			['[Jan]', '1', '16.7%'],
			['[Feb]', '', ''],
			['[Mar]', '', ''],
			['[Apr]', '', ''],
			['[May]', '5', '83.3%']
		]);
	});

	it('keeps a negative value of a circle, with no slice, no focus and no share', async () => {
		const data = [
			{ k: 'Jan', v: 1 },
			{ k: 'Feb', v: -2 },
			{ k: 'Mar', v: null },
			{ k: 'May', v: 3 }
		];
		await render(ValuesTest, { mark: 'Arc', data, xScale: band });
		expect(rows()).toEqual([
			['[Jan]', '1', '25%'],
			['[Feb]', '-2', ''],
			['[Mar]', '', ''],
			['[May]', '3', '75%']
		]);
		expect(points().map((p) => p.getAttribute('aria-label'))).toEqual([
			'X Jan, Y 1, 25%',
			'X May, Y 3, 75%'
		]);
	});

	it('gives the row no point, no focus and no selection', async () => {
		await render(ValuesTest, { data: months, xScale: band });
		expect(points().map((p) => p.getAttribute('aria-label'))).toEqual(['X Jan, Y 1', 'X May, Y 5']);
		await userEvent.tab();
		expect(document.activeElement).toBe(points()[0]);
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(points()[1]);
		await userEvent.keyboard('{Enter}');
		expect(document.querySelectorAll('tbody [aria-current]')).toHaveLength(1);
	});

	it('keeps the rows of a chart without any value', async () => {
		await render(ValuesTest, { data: [{ k: 'Jan', v: null }, { k: 'Feb' }], xScale: band });
		expect(rows()).toEqual([
			['[Jan]', ''],
			['[Feb]', '']
		]);
		expect(head()).toEqual(['X', 'Y']);
		expect(points()).toEqual([]);
	});

	it('puts a date in the order of the dates, in the format of the others', async () => {
		const data = [
			{ k: new Date(2025, 0, 3), v: 3 },
			{ k: new Date(2025, 0, 2), v: null },
			{ k: new Date(2025, 0, 1), v: 1 }
		];
		await render(ValuesTest, { data, xScale: { type: scaleTime } });
		expect(rows()).toEqual([
			['[Jan 1, 2025]', '1'],
			['[Jan 2, 2025]', ''],
			['[Jan 3, 2025]', '3']
		]);
	});

	it('leaves only the cell of its series empty', async () => {
		const data = [
			{ s: 'A', k: 'Jan', v: 1 },
			{ s: 'B', k: 'Jan', v: 2 },
			{ s: 'B', k: 'Feb', v: null },
			{ s: 'A', k: 'Mar', v: undefined },
			{ s: 'A', k: 'Apr', v: 4 },
			{ s: 'B', k: 'Apr', v: NaN },
			{ s: 'C', k: 'Apr', v: null }
		];
		await render(ValuesTest, { data, series: true, xScale: band });
		expect(head()).toEqual(['X', 'A', 'B', 'C']);
		expect(rows()).toEqual([
			['[Jan]', '1', '2', ''],
			['[Feb]', '', '', ''],
			['[Mar]', '', '', ''],
			['[Apr]', '4', '', '']
		]);
	});

	it('gives the category to the format of the consumer', async () => {
		await render(ValuesTest, {
			data: [...months, { k: 'map', v: null }],
			xScale: band,
			xFormat: (value: unknown) => (value as string).toUpperCase()
		});
		expect(rows().map(([header]) => header)).toEqual([
			'[JAN]',
			'[FEB]',
			'[MAR]',
			'[APR]',
			'[MAY]',
			'[MAP]'
		]);
		document.body.innerHTML = '';
		// A name that is also the name of a method of an array.
		await render(ValuesTest, { data: [...months, { k: 'map', v: null }], xScale: band });
		expect(rows().at(-1)).toEqual(['[map]', '']);
	});

	it('keeps the value of a row without an x value, after the row before it in the data', async () => {
		const data = [{ k: null, v: 7 }, months[0], { v: 8 }, months[1]];
		await render(ValuesTest, { data, xScale: band });
		// Without a value the cell is not a header: a header cell must have a text.
		expect(rows()).toEqual([
			['', '7'],
			['[Jan]', '1'],
			['', '8'],
			['[Feb]', '']
		]);
	});

	it('keeps the points of the first mark when two marks have one series name', async () => {
		const second = [
			{ k: 'Jan', v: 10 },
			{ k: 'May', v: 50 },
			{ k: 'Jun', v: null }
		];
		await render(ValuesTest, { data: months, second, xScale: band });
		expect(head()).toEqual(['X', 'Y']);
		expect(rows()).toEqual(table);
	});

	it('keeps the rows of one series for a mark that shows only one', async () => {
		const data = [
			{ s: 'A', k: 'Jan', v: 1 },
			{ s: 'A', k: 'Feb', v: null },
			{ s: 'B', k: 'Mar', v: 2 },
			{ s: 'B', k: 'Apr', v: null }
		];
		await render(ValuesTest, { mark: 'Arc', data, series: true, xScale: band });
		expect(head()).toEqual(['X', 'A', '%']);
		expect(rows()).toEqual([
			['[Jan]', '1', '100%'],
			['[Feb]', '', '']
		]);
	});

	it('puts the rows of a dot mark without a dot after the others', async () => {
		const data = [
			{ k: 1, v: null },
			{ k: 3, v: 30 },
			{ k: undefined, v: 20 },
			{ k: 2, v: 10 }
		];
		await render(ValuesTest, { mark: 'Dot', data });
		expect(rows()).toEqual([
			['2', '10'],
			['3', '30'],
			['1', ''],
			['', '20']
		]);
	});

	it('fills the cell when the value comes', async () => {
		const { rerender } = await render(ValuesTest, { data: months, xScale: band });
		await rerender({ data: months.map((row) => ({ ...row, v: 3 })) });
		await tick();
		expect(rows().map(([, cell]) => cell)).toEqual(['3', '3', '3', '3', '3']);
		await rerender({ data: months });
		await tick();
		expect(rows()).toEqual(table);
	});
});
