import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, points, table } from '../../test-utils/chart.js';
import MarkTest from '../composition/mark-test.svelte';

type Props = Parameters<typeof render<typeof MarkTest>>[1];

/** The rows of the table without the header, and the number of points of the mark. */
async function rowsOf(props: Props) {
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
	await render(MarkTest, props);
	warn.mockRestore();
	return { rows: table().slice(1), points: points().length };
}

const parts = [
	{ k: 'a', v: 2 },
	{ k: 'b', v: -4 },
	{ k: 'c', v: null },
	{ k: 'd', v: 6 }
];
const root = { data: parts, x: 'k', y: 'v' };

describe('Chart.DataTable: a row that its mark cannot draw', () => {
	it.each([
		['Funnel', ['100%', '300%']],
		['Waffle', ['25%', '75%']]
	] as const)(
		'keeps a negative value and a missing one, without a share: %s',
		async (mark, share) => {
			expect(await rowsOf({ mark, root, scales: { x: 'band' } })).toEqual({
				rows: [
					['a', '2', share[0]],
					['b', '-4', ''],
					['c', '', ''],
					['d', '6', share[1]]
				],
				points: 2
			});
		}
	);

	it.each(['PolarArea', 'Stream', 'RadialBar'] as const)(
		'keeps a negative value and a missing one: %s',
		async (mark) => {
			// A radial bar can show a negative value when the domain goes below zero.
			const props = { ...root, yScale: { domain: [0, 10] } };
			expect(await rowsOf({ mark, root: props, markProps: root, scales: { x: 'band' } })).toEqual({
				rows: [
					['a', '2'],
					['b', '-4'],
					['c', ''],
					['d', '6']
				],
				points: 2
			});
		}
	);

	it('keeps a series that has only negative values', async () => {
		const data = [
			{ k: 'a', v: 2, s: 'one' },
			{ k: 'a', v: -3, s: 'two' }
		];
		for (const mark of ['PolarArea', 'Stream'] as const) {
			const props = { data, x: 'k', y: 'v', series: 's' };
			expect(await rowsOf({ mark, root: props, markProps: props, scales: { x: 'band' } })).toEqual({
				rows: [['a', '2', '-3']],
				points: 1
			});
			document.body.innerHTML = '';
		}
	});

	it('keeps the rows of a mosaic, with no share', async () => {
		const data = [
			{ k: 'a', v: 1, s: 'one' },
			{ k: 'b', v: 3, s: 'one' },
			{ k: 'a', v: -2, s: 'two' },
			{ k: 'b', v: 1, s: 'two' },
			{ k: 'c', v: null, s: 'two' }
		];
		expect(
			await rowsOf({
				mark: 'Mosaic',
				root: { data: [] },
				markProps: { data, x: 'k', y: 'v', series: 's' },
				scales: { x: 'band' }
			})
		).toEqual({
			rows: [
				['a (20%)', 'one', '1', '100%'],
				['b (80%)', 'one', '3', '75%'],
				['a (20%)', 'two', '-2', ''],
				['b (80%)', 'two', '1', '25%'],
				['c', 'two', '', '']
			],
			points: 3
		});
	});

	it('keeps the rows of bubbles after the others, with the values that they have', async () => {
		const data = [
			{ a: 1, b: null, size: 3 },
			{ a: 2, b: 5, size: null },
			{ a: 3, b: 6, size: 4 },
			{ a: 4, b: 7, size: -1 }
		];
		expect(
			await rowsOf({
				mark: 'Bubble',
				markProps: { data, x: 'a', y: 'b', size: 'size' },
				root: { data: [] }
			})
		).toEqual({
			rows: [
				['3', '6', '4'],
				['1', '', '3'],
				['2', '5', ''],
				['4', '7', '-1']
			],
			points: 1
		});
	});

	it('keeps the row of a box, with the values that it has', async () => {
		const data = [
			{ team: 'A', low: 1, q1: 2, median: 3, q3: 4, high: 5 },
			{ team: 'B', low: 1, q1: null, median: 3, q3: 4, high: 5 },
			{ team: 'C', low: null, q1: null, median: null, q3: null, high: null },
			{ team: 'D', low: 2, q1: 3, median: 4, q3: 5, high: 6 }
		];
		expect(
			await rowsOf({
				mark: 'Box',
				markProps: { data, x: 'team' },
				root: { data: [] },
				scales: { x: 'band' }
			})
		).toEqual({
			rows: [
				['A', '3', '2 – 4', '1 – 5'],
				['B', '3', '– 4', '1 – 5'],
				['C', '', '', ''],
				['D', '4', '3 – 5', '2 – 6']
			],
			points: 2
		});
	});

	it('keeps the row of a candle, with the values that it has', async () => {
		const data = [
			{ t: 'a', open: 1, high: 4, low: 0, close: 2 },
			{ t: 'b', open: 2, high: 5, low: 1, close: null },
			{ t: 'c', open: 2, high: 3, low: 1, close: 3 }
		];
		const markProps = { data, x: 't', y: 'close', open: 'open', high: 'high', low: 'low' };
		expect(
			await rowsOf({ mark: 'Candlestick', markProps, root: { data: [] }, scales: { x: 'band' } })
		).toEqual({
			rows: [
				['a', '1', '4', '0', '2'],
				['b', '2', '5', '1', ''],
				['c', '2', '3', '1', '3']
			],
			points: 2
		});
	});

	it('keeps the row of a span, and does not give a missing end to `label`', async () => {
		const data = [
			{ k: 'a', from: 1, to: 3 },
			{ k: 'b', from: 2, to: null },
			{ k: 'c', from: null, to: null },
			{ k: 'd', from: 4, to: 6 }
		];
		const label = (row: { from: number; to: number }) => `${row.to.toFixed()} hours`;
		const markProps = { data, x: 'k', start: 'from', end: 'to' };
		const base = { mark: 'Span', root: { data: [] }, scales: { x: 'band' } } as const;
		expect(await rowsOf({ ...base, markProps })).toEqual({
			rows: [
				['a', '1 – 3'],
				['b', '2 –'],
				['c', ''],
				['d', '4 – 6']
			],
			points: 2
		});
		document.body.innerHTML = '';
		expect((await rowsOf({ ...base, markProps: { ...markProps, label } })).rows).toEqual([
			['a', '3 hours'],
			['b', '2 –'],
			['c', ''],
			['d', '6 hours']
		]);
	});

	it('keeps a category of cells that has no value', async () => {
		const data = [
			{ day: 'Mon', hour: 8, v: 1 },
			{ day: 'Mon', hour: 9, v: null },
			{ day: 'Mon', hour: 10, v: 2 },
			{ day: 'Tue', hour: 8, v: null },
			{ day: 'Wed', hour: 8, v: 3 }
		];
		await render(MarkTest, {
			mark: 'Cell',
			markProps: { data, x: 'hour', y: 'day', value: 'v' },
			root: { data: [] },
			scales: { x: 'band', y: 'band' }
		});
		expect(table()).toEqual([
			['day', '8', '9', '10'],
			['Mon', '1', '', '2'],
			['Tue', '', '', ''],
			['Wed', '3', '', '']
		]);
		expect(points()).toHaveLength(3);
	});

	it('keeps a line of a parallel chart that has no value', async () => {
		const data = [
			{ a: 1, b: 2 },
			{ a: null, b: null },
			{ a: 3, b: null }
		];
		const dimensions = [
			{ value: 'a', label: 'A' },
			{ value: 'b', label: 'B' }
		];
		const found = await rowsOf({
			mark: 'Parallel',
			markProps: { data, dimensions },
			root: { data: [] }
		});
		expect(found.points).toBe(2);
		expect(found.rows.map((row) => row.slice(-2))).toEqual([
			['1', '2'],
			['', ''],
			['3', '']
		]);
	});

	it('starts a row without a category with an empty cell, not with an empty header', async () => {
		const empty = { low: 1, q1: 2, median: 3, q3: 4, high: 5 };
		const data = [{ team: 'A', ...empty }, empty];
		const markProps = { data, x: 'team' };
		expect(
			(await rowsOf({ mark: 'Box', markProps, root: { data: [] }, scales: { x: 'band' } })).rows
		).toEqual([
			['A', '3', '2 – 4', '1 – 5'],
			['', '3', '2 – 4', '1 – 5']
		]);
		expect(document.querySelectorAll('tbody th')).toHaveLength(1);
		document.body.innerHTML = '';
		const cells = [{ k: 'a', v: 1 }, { v: 2 }];
		const mosaic = { data: cells, x: 'k', y: 'v' };
		expect(
			(
				await rowsOf({
					mark: 'Mosaic',
					markProps: mosaic,
					root: { data: [] },
					scales: { x: 'band' }
				})
			).rows
		).toEqual([
			['a (100%)', '1', '100%'],
			['', '2', '']
		]);
		expect(document.querySelectorAll('tbody th')).toHaveLength(1);
	});

	it('gives the row no focus', async () => {
		await rowsOf({ mark: 'PolarArea', root, scales: { x: 'band' } });
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toMatch(/^d/);
	});
});
