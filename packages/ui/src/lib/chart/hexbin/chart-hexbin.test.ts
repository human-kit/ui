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
import { hexagons } from '../internal/hexbin.js';

/** A plot of 200 by 100 pixels with a domain of 0 to 20 and 0 to 10: a unit is 10 pixels. */
const root = { data: [], xScale: { domain: [0, 20] }, yScale: { domain: [0, 10] } };
const data = [
	{ w: 0, h: 10 },
	{ w: 0.2, h: 9.8 },
	{ w: 1.7, h: 10 },
	{ w: 10, h: 5 }
];
const base = {
	mark: 'Hexbin' as const,
	markProps: { data, x: 'w', y: 'h', r: 10 },
	root: { ...root, xLabel: 'Width', yLabel: 'Height' }
};
const rows = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ w: (i * 7) % 20, h: (i * 3) % 10 }));

const next = random(6);
const MANY = Array.from({ length: 5000 }, () => ({ w: next() * 20, h: next() * 10 }));

describe('Chart.Hexbin', () => {
	it('draws one hexagon for the rows that are near, with a name that has the number', async () => {
		await render(MarkTest, base);
		// The first two rows are in the hexagon at the corner of the plot.
		expect(shapes()[0]).toBe('M0,-10L8.66,-5L8.66,5L0,10L-8.66,5L-8.66,-5Z');
		expect(names()).toEqual([
			'Width 0, Height 10, Values 2',
			'Width 2, Height 10, Values 1',
			'Width 10, Height 6, Values 1'
		]);
		expect(table()).toEqual([
			['Width', 'Height', 'Values'],
			['0', '10', '2'],
			['2', '10', '1'],
			['10', '6', '1']
		]);
	});

	// The place of the last hexagons depends on the size of the plot.
	it.each([200, 213, 227, 241])('keeps each hexagon inside a chart of %d pixels', async (width) => {
		const edges = [0, 0.5, 1].flatMap((x) => [0, 0.5, 1].map((y) => ({ w: x * 20, h: y * 10 })));
		await render(MarkTest, {
			...base,
			width,
			height: width - 90,
			markProps: { ...base.markProps, data: edges, r: 20 },
			root: { ...root, margin: undefined }
		});
		await expect
			.poll(() => {
				const frame = document.querySelector('svg')!.getBoundingClientRect();
				const out = points().map((shape) => {
					const box = shape.getBoundingClientRect();
					return Math.max(
						frame.left - box.left,
						box.right - frame.right,
						frame.top - box.top,
						box.bottom - frame.bottom
					);
				});
				// One pixel for the rounding of the engine.
				return out.length > 0 && Math.max(...out) <= 1;
			})
			.toBe(true);
	});

	it('gives each hexagon its place in the domain and its step', async () => {
		await render(MarkTest, base);
		expect(points().map((p) => p.style.getPropertyValue('--value'))).toEqual(['1', '0.5', '0.5']);
		// From 0 to 2 rows: three steps.
		expect(points().map((p) => p.getAttribute('data-step'))).toEqual(['2', '1', '1']);
	});

	it('uses the domain, the steps and the words of the consumer', async () => {
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, domain: [0, 4], steps: [2], valueLabel: 'People' }
		});
		expect(points().map((p) => p.getAttribute('data-step'))).toEqual(['1', '0', '0']);
		expect(names()[0]).toBe('Width 0, Height 10, People 2');
	});

	it('goes along a row with the horizontal arrows, and to the next row with the others', async () => {
		await render(MarkTest, base);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('Width 2, Height 10, Values 1');
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('Width 10, Height 6, Values 1');
		await userEvent.keyboard('{ArrowUp}');
		expect(focusedName()).toBe('Width 2, Height 10, Values 1');
	});

	it('finds the hexagon under the pointer', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 12, y: 2 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Width 2']);
		await userEvent.hover(svg, { position: { x: 5, y: 2 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Width 0']);
	});

	it('leaves out the rows out of the domain', async () => {
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, data: [...data, { w: 50, h: 5 }, { w: 5, h: -1 }] }
		});
		expect(points()).toHaveLength(3);
	});

	it('has each row in one hexagon', async () => {
		await render(MarkTest, { ...base, markProps: { ...base.markProps, data: rows(500) } });
		const counts = table()
			.slice(1)
			.map((row) => Number(row[2]));
		expect(counts.reduce((sum, count) => sum + count, 0)).toBe(500);
	});

	markChecks(
		{ ...base, markProps: { ...base.markProps, data: rows(40) } },
		{
			edges: [
				['no rows', [], 0],
				['one row', [{ w: 1, h: 1 }], 1],
				[
					'rows without a position',
					[{ w: null, h: 1 }, { w: 1, h: NaN }, { h: 1 }, { w: 2, h: 2 }],
					1
				],
				['equal rows', [1, 2, 3].map(() => ({ w: 5, h: 5 })), 1]
			],
			many: [
				MANY,
				hexagons(
					MANY.map(({ w, h }) => [w * 10, 100 - h * 10]),
					10
				).length
			]
		}
	);
});

describe('Chart.Hexbin without a domain', () => {
	it.each([
		[
			'huge values',
			[
				{ w: 1e300, h: 1e300 },
				{ w: -1e300, h: 0 }
			]
		],
		[
			'tiny values',
			[
				{ w: 1e-300, h: 1 },
				{ w: 2e-300, h: 2 }
			]
		],
		['one row', [{ w: 3, h: 3 }]]
	])('draws %s', async (_name, data) => {
		await render(MarkTest, {
			mark: 'Hexbin',
			markProps: { data, x: 'w', y: 'h' },
			root: { data: [] }
		});
		expect(points().length).toBeGreaterThan(0);
		for (const name of names()) expect(name).not.toMatch(/NaN|∞|undefined/);
	});
});
