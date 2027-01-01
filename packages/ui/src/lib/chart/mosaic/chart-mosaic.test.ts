import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	focusedName,
	names,
	points,
	random,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ k: 'a', v: 15, s: 'one' },
	{ k: 'a', v: 45, s: 'two' },
	{ k: 'b', v: 20, s: 'one' },
	{ k: 'b', v: 20, s: 'two' }
];
const base = {
	mark: 'Mosaic' as const,
	scales: { x: 'band' as const },
	markProps: { data, x: 'k', y: 'v', series: 's', gap: 0 },
	root: { data: [] }
};
const area = (d: string) => {
	const [, w, h] = d.match(/h([\d.]+)v([\d.]+)/)!.map(Number);
	return w * h;
};

describe('Chart.Mosaic', () => {
	it('has a width for the total of a category, and a height for the share in it', async () => {
		// 60 and 40 of 100 on 200 pixels. The first series is at the top.
		await render(MarkTest, base);
		expect(shapes()).toEqual([
			'M0,0h120v25h-120Z',
			'M120,0h80v50h-80Z',
			'M0,25h120v75h-120Z',
			'M120,50h80v50h-80Z'
		]);
	});

	it('has an area in proportion to each value, for all data', async () => {
		const next = random(30);
		const rows = ['a', 'b', 'c', 'd'].flatMap((k) =>
			['one', 'two', 'three'].map((s) => ({ k, s, v: 5 + next() * 100 }))
		);
		await render(MarkTest, { ...base, markProps: { ...base.markProps, data: rows } });
		const total = rows.reduce((sum, row) => sum + row.v, 0);
		const drawn = shapes().map(area);
		expect(drawn.reduce((sum, a) => sum + a, 0)).toBeCloseTo(20_000, -2);
		names().forEach((name, i) => {
			const row = rows.find((row) => name!.startsWith(`${row.k} (`) && name!.includes(row.s))!;
			expect(drawn[i] / 20_000).toBeCloseTo(row.v / total, 2);
		});
	});

	it('has the share of the column and the share in the column in the texts', async () => {
		await render(MarkTest, { ...base, markProps: { ...base.markProps, valueLabel: 'People' } });
		expect(names()[0]).toBe('a (60%), one, People 15, 25%');
		expect(table()).toEqual([
			['k', 's', 'People', '%'],
			['a (60%)', 'one', '15', '25%'],
			['b (40%)', 'one', '20', '50%'],
			['a (60%)', 'two', '45', '75%'],
			['b (40%)', 'two', '20', '50%']
		]);
		expect(texts('[data-legend] li')).toEqual(['one', 'two']);
	});

	it('writes the name of each category below its column', async () => {
		await render(MarkTest, { ...base, root: { data: [], margin: undefined } });
		expect(texts('[data-mosaic-labels] text')).toEqual(['a', 'b']);
	});

	it('puts a name that is wider than its column on a second line, in the chart', async () => {
		const rows = [
			{ k: 'Europe', v: 60, s: 'one' },
			{ k: 'Antarctica', v: 2, s: 'one' },
			{ k: 'Asia', v: 36, s: 'one' },
			{ k: 'Australia', v: 2, s: 'one' }
		];
		await render(MarkTest, {
			...base,
			root: { data: [], margin: undefined },
			markProps: { ...base.markProps, data: rows },
			width: 400
		});
		const labels = [...document.querySelectorAll('[data-mosaic-labels] text')];
		const boxes = () => labels.map((label) => label.getBoundingClientRect());
		await expect.poll(() => boxes()[1].top).toBeGreaterThan(boxes()[0].bottom - 4);
		expect(labels.map((label) => label.getAttribute('visibility'))).toEqual(Array(4).fill(null));
		const [europe, antarctica, asia, australia] = boxes();
		expect(asia.top).toBe(europe.top);
		expect(australia.top).toBe(antarctica.top);
		expect(australia.left).toBeGreaterThan(antarctica.right);
		const chart = document.querySelector('svg')!.getBoundingClientRect();
		for (const box of boxes()) {
			expect(box.bottom).toBeLessThanOrEqual(chart.bottom + 0.5);
			expect(box.right).toBeLessThanOrEqual(chart.right + 0.5);
		}
	});

	it('keeps a name that ends at the edge of the chart, at each width', async () => {
		// The last name goes back from the edge: a rounding error must not hide it.
		const rows = ['Europe', 'Antarctica', 'Asia', 'Australia'].map((k, i) => ({
			k,
			v: [60, 2, 36, 2][i],
			s: 'one'
		}));
		const hidden: number[] = [];
		for (let width = 360; width <= 440; width++) {
			const { unmount } = await render(MarkTest, {
				...base,
				root: { data: [], margin: undefined },
				markProps: { ...base.markProps, data: rows },
				width
			});
			flushSync();
			if (document.querySelector('[data-mosaic-labels] [visibility]')) hidden.push(width);
			unmount();
		}
		expect(hidden).toEqual([]);
	});

	it('hides a name that has no room on the two lines', async () => {
		const rows = [
			{ k: 'a name that is longer than the whole width of the chart', v: 1, s: 'one' },
			{ k: 'b', v: 99, s: 'one' }
		];
		await render(MarkTest, { ...base, markProps: { ...base.markProps, data: rows } });
		const hidden = [...document.querySelectorAll('[data-mosaic-labels] text')].map((text) =>
			text.getAttribute('visibility')
		);
		expect(hidden).toEqual(['hidden', null]);
	});

	it('leaves space between the parts, on each side', async () => {
		await render(MarkTest, { ...base, markProps: { ...base.markProps, gap: 4 } });
		expect(shapes()[0]).toBe('M2,2h116v21h-116Z');
	});

	it('moves in the grid with the arrows', async () => {
		await render(MarkTest, base);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toMatch(/^b .*one/);
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toMatch(/^b .*two/);
	});

	markChecks(base, {
		edges: [
			['no rows', [], 0],
			['one row', [{ k: 'a', v: 3, s: 'one' }], 1],
			['zeros', data.map((row) => ({ ...row, v: 0 })), 4],
			[
				'rows without a value, and negative values',
				[
					{ k: 'a', v: null, s: 'one' },
					{ k: 'b', v: NaN, s: 'one' },
					{ k: 'c', v: -4, s: 'one' },
					{ v: 4, s: 'one' },
					{ k: 'd', v: 4, s: 'one' }
				],
				1
			],
			['a category without one of the series', data.slice(0, 3), 3],
			[
				'huge and tiny values',
				[
					{ k: 'a', v: 1e300, s: 'one' },
					{ k: 'b', v: 1e-300, s: 'one' }
				],
				2
			]
		],
		many: [
			Array.from({ length: 1000 }, (_, i) => ({
				k: `${i % 100}`,
				v: 1 + (i % 7),
				s: `${(i / 100) | 0}`
			})),
			1000
		]
	});
});
