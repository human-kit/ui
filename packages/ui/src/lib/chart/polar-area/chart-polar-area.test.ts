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
	{ k: 'a', v: 4 },
	{ k: 'b', v: 16 },
	{ k: 'c', v: 1 },
	{ k: 'd', v: 9 }
];
/** A circle with a radius of 100 pixels, at 100,100. The largest value is 16. */
const base = {
	mark: 'PolarArea' as const,
	scales: { x: 'band' as const },
	markProps: { labels: false, grid: false },
	root: { data, x: 'k', y: 'v', yScale: { domain: [0, 16], nice: false } },
	width: 200,
	height: 200
};
const stacked = ['one', 'two'].flatMap((s, i) => data.map((row) => ({ ...row, s, v: row.v + i })));
const radius = (d: string) => Number(d.match(/A([\d.]+),/)![1]);

describe('Chart.PolarArea', () => {
	it('gives each category one angle, and an area in proportion to its value', async () => {
		await render(MarkTest, base);
		// The square roots of 4, 16, 1 and 9 are 2, 4, 1 and 3 quarters of the radius.
		expect(shapes()).toEqual([
			'M0,-50A50,50 0 0 1 50,0L0,0Z',
			'M100,0A100,100 0 0 1 0,100L0,0Z',
			'M0,25A25,25 0 0 1 -25,0L0,0Z',
			'M-75,0A75,75 0 0 1 0,-75L0,0Z'
		]);
		expect(names()).toEqual(['a, 4', 'b, 16', 'c, 1', 'd, 9']);
	});

	it('has areas in proportion, for all data', async () => {
		const next = random(20);
		const rows = Array.from({ length: 20 }, (_, i) => ({ k: `${i}`, v: 1 + next() * 1e5 }));
		const largest = Math.max(...rows.map((row) => row.v));
		await render(MarkTest, {
			...base,
			root: { ...base.root, data: rows, yScale: { domain: [0, largest], nice: false } }
		});
		shapes().forEach((d, i) => {
			expect((radius(d) / 100) ** 2).toBeCloseTo(rows[i].v / largest, 2);
		});
	});

	it('puts the series one on the other, and the domain has the totals', async () => {
		const rows = [
			{ k: 'a', v: 9, s: 'one' },
			{ k: 'a', v: 16, s: 'two' }
		];
		await render(MarkTest, {
			...base,
			root: { data: rows, x: 'k', y: 'v', series: 's', yScale: { nice: false } }
		});
		// The total is 25: the first series ends at 3 fifths of the radius.
		expect(shapes()[0]).toBe('M0,-60A60,60 0 1 1 0,60A60,60 0 1 1 0,-60Z');
		expect(shapes()[1]).toContain('A100,100');
		expect(shapes()[1]).toContain('A60,60');
		expect(names()).toEqual(['a, one, 9', 'a, two, 16']);
		expect(table()).toEqual([
			['k', 'one', 'two'],
			['a', '9', '16']
		]);
	});

	it('goes around the circle, and to the next series', async () => {
		await render(MarkTest, { ...base, root: { ...base.root, data: stacked, series: 's' } });
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('b, one, 16');
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('b, two, 17');
	});

	it('finds the slice under the pointer, and nothing out of it', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 150, y: 150 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['b']);
		// The slice of c is small.
		await userEvent.hover(svg, { position: { x: 50, y: 150 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual([]);
	});

	it('draws a ring for each tick at its area, and the names of the categories', async () => {
		await render(MarkTest, { ...base, markProps: {} });
		const rings = [...document.querySelectorAll('[data-ring]')].map((ring) =>
			Number(ring.getAttribute('d')!.match(/a([\d.]+),/)![1])
		);
		// The radius is 76 with labels. The ticks are 5, 10 and 15 of 16.
		expect(rings).toEqual([5, 10, 15].map((v) => expect.closeTo(76 * Math.sqrt(v / 16), 1)));
		expect(texts('[data-polar-labels] text')).toEqual(['a', 'b', 'c', 'd']);
	});

	it('has the category on each slice', async () => {
		await render(MarkTest, base);
		expect(points().map((p) => p.getAttribute('data-category'))).toEqual(['a', 'b', 'c', 'd']);
	});

	markChecks(
		{ ...base, markProps: {}, root: { data: stacked, x: 'k', y: 'v', series: 's' } },
		{
			edges: [
				['no rows', [], 0],
				['one row', [{ k: 'a', v: 3 }], 1],
				['zeros', data.map((row) => ({ ...row, v: 0 })), 4],
				[
					'rows without a value, and negative values',
					[{ k: 'a', v: null }, { k: 'b', v: NaN }, { k: 'c', v: -4 }, { v: 4 }, { k: 'd', v: 4 }],
					1
				],
				[
					'the same category two times',
					[
						{ k: 'a', v: 1 },
						{ k: 'a', v: 2 }
					],
					2
				],
				[
					'huge and tiny values',
					[
						{ k: 'a', v: 1e300 },
						{ k: 'b', v: 1e-300 }
					],
					2
				]
			],
			many: [Array.from({ length: 1000 }, (_, i) => ({ k: `${i}`, v: i % 7 })), 1000]
		}
	);

	it('makes the circle smaller for a long name of a category', async () => {
		const long = data.map((row) => (row.k === 'b' ? { ...row, k: 'Long category' } : row));
		await render(MarkTest, {
			mark: 'PolarArea',
			scales: { x: 'band' },
			root: { data: long, x: 'k', y: 'v' },
			width: 300,
			height: 300,
			legend: false
		});
		for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
		const svg = document.querySelector('svg')!.getBoundingClientRect();
		const all = [...document.querySelectorAll('[data-polar-labels] text')];
		expect(all.map((text) => text.getAttribute('visibility'))).toEqual(all.map(() => null));
		for (const text of all) {
			// Not the box of the element: a browser can make it larger than the text.
			const { x, width } = (text as SVGTextElement).getBBox();
			const left = (text as SVGTextElement).getScreenCTM()!.e + x - svg.left;
			expect(left, text.textContent!).toBeGreaterThanOrEqual(-0.5);
			expect(left + width, text.textContent!).toBeLessThanOrEqual(svg.width + 0.5);
		}
	});
});
