import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	broken,
	focusedName,
	hydration,
	names,
	points,
	random,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import BubbleTest from './bubble-test.svelte';

const radius = (d: string) => Number(d.match(/a([\d.]+),/)![1]);
const labelled = {
	label: (row: { city?: string }) => row.city ?? '',
	sizeLabel: 'People'
};

describe('Chart.Bubble', () => {
	it('has an area in proportion to the size, and the largest bubble has the radius r', async () => {
		await render(BubbleTest, { bubble: { r: 20 } });
		// The bubbles are in the order of x. A quarter of the size is a half of the radius.
		expect(shapes()).toEqual([
			'M-20,200a20,20 0 1 0 40,0a20,20 0 1 0 -40,0Z',
			'M190,0a10,10 0 1 0 20,0a10,10 0 1 0 -20,0Z'
		]);
	});

	it('has areas in proportion, for all data', async () => {
		const next = random(12);
		const data = Array.from({ length: 50 }, (_, a) => ({ a, b: next(), size: next() * 1e6 }));
		await render(BubbleTest, { data, bubble: { r: 100 } });
		const largest = Math.max(...data.map((row) => row.size));
		shapes().forEach((d, i) => {
			expect(radius(d) ** 2 / 100 ** 2).toBeCloseTo(data[i].size / largest, 3);
		});
	});

	it('has the three values in the name, the table and the tooltip', async () => {
		await render(BubbleTest, { bubble: labelled, root: { xLabel: 'Income', yLabel: 'Age' } });
		expect(names()).toEqual([
			'Quito, Income 0, Age 0, People 100',
			'Lima, Income 100, Age 100, People 25'
		]);
		expect(table()).toEqual([
			['name', 'Income', 'Age', 'People'],
			['Quito', '0', '0', '100'],
			['Lima', '100', '100', '25']
		]);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toContain('Lima');
	});

	it('uses the position as the name without a label', async () => {
		await render(BubbleTest);
		expect(names()[0]).toBe('0, 0, 100');
		expect(table()[0]).toEqual(['a', 'b', 'size']);
	});

	it('finds the small bubble on a large one under the pointer', async () => {
		const data = [
			{ a: 0, b: 0, size: 0, city: 'corner' },
			{ a: 5, b: 5, size: 100, city: 'large' },
			{ a: 5.2, b: 5, size: 4, city: 'small' },
			{ a: 10, b: 10, size: 0, city: 'other' }
		];
		await render(BubbleTest, { data, bubble: { ...labelled, r: 60 } });
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 105, y: 100 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['small']);
		await userEvent.hover(svg, { position: { x: 70, y: 100 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['large']);
	});

	it('shows the series in the legend, the names and the table', async () => {
		const data = [
			{ a: 1, b: 1, size: 1, area: 'North' },
			{ a: 2, b: 2, size: 2, area: 'South' }
		];
		await render(BubbleTest, { data, bubble: { series: 'area' } });
		expect(texts('[data-legend] li')).toEqual(['North', 'South']);
		expect(names()[0]).toBe('1, North, 1, 1');
		expect(table()[1]).toEqual(['North', '1', '1', '1']);
	});

	it.each([
		['no rows', [], 0],
		['one row', [{ a: 1, b: 1, size: 1 }], 1],
		['zeros', [{ a: 0, b: 0, size: 0 }], 1],
		[
			'rows without a size',
			[
				{ a: 1, b: 1 },
				{ a: 1, b: 1, size: -1 },
				{ a: 1, b: 1, size: NaN },
				{ a: 2, b: 2, size: 3 }
			],
			1
		],
		['a row without a position', [{ b: 1, size: 1 }], 0],
		[
			'huge and tiny values',
			[
				{ a: 1, b: 1, size: 1e300 },
				{ a: 2, b: 2, size: 1e-300 }
			],
			2
		]
	])('draws %s', async (_name, data, count) => {
		await render(BubbleTest, { data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(BubbleTest, { width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('draws 1,000 bubbles', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({ a: i, b: i % 37, size: i % 11 }));
		await render(BubbleTest, { data });
		expect(points()).toHaveLength(1000);
	});

	it('has no accessibility violation', async () => {
		await render(BubbleTest, { bubble: labelled });
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/bubble/bubble-test.svelte', BubbleTest);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
	}, 120_000);
});
