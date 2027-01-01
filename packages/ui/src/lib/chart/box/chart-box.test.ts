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
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import { boxes } from '../transforms/quartiles.js';
import BoxTest from './box-test.svelte';

const one = { team: 'A', low: 1, q1: 2, median: 3, q3: 4, high: 5 };

describe('Chart.Box geometry', () => {
	it('draws the box, the median, the whiskers and the outliers', async () => {
		// The domain is 0 to 100 on 100 pixels, and a band is 100 pixels.
		await render(BoxTest, { box: { size: 0.4 } });
		expect(shapes()[0]).toBe(
			'M30,60L70,60L70,30L30,30Z' +
				'M30,50L70,50' +
				'M50,60L50,80M40,80L60,80' +
				'M50,30L50,20M40,20L60,20' +
				'M47,100a3,3 0 1 0 6,0a3,3 0 1 0 -6,0Z' +
				'M47,0a3,3 0 1 0 6,0a3,3 0 1 0 -6,0Z'
		);
		expect(shapes()[1]).not.toContain('a3');
	});

	it('draws horizontal boxes for categories on the y axis', async () => {
		await render(BoxTest, { horizontal: true, box: { size: 0.4 } });
		expect(shapes()[0]).toBe(
			'M80,15L80,35L140,35L140,15Z' +
				'M100,15L100,35' +
				'M80,25L40,25M40,20L40,30' +
				'M140,25L160,25M160,20L160,30' +
				'M-3,25a3,3 0 1 0 6,0a3,3 0 1 0 -6,0Z' +
				'M197,25a3,3 0 1 0 6,0a3,3 0 1 0 -6,0Z'
		);
	});

	it('puts the boxes of two series side by side, without an overlap', async () => {
		const data = ['x', 'y'].map((kind) => ({ ...one, kind }));
		await render(BoxTest, { data, box: { series: 'kind', size: 1 } });
		const [a, b] = shapes().map((d) =>
			d
				.match(/^M([\d.]+),[\d.]+L([\d.]+)/)!
				.slice(1)
				.map(Number)
		);
		expect(a[1]).toBeLessThan(b[0]);
		// The two are at the same distance from the middle of the band.
		expect(a[0] + b[1]).toBeCloseTo(200, 1);
	});

	it('stays in a domain from the consumer, and leaves out the outliers out of it', async () => {
		await render(BoxTest, { root: { yScale: { domain: [30, 60] } } });
		expect(shapes()[0]).not.toContain('a3');
		for (const [, y] of shapes()[0].matchAll(/,([-\d.]+)/g)) {
			expect(+y).toBeGreaterThanOrEqual(0);
			expect(+y).toBeLessThanOrEqual(100);
		}
	});
});

describe('Chart.Box data', () => {
	it.each([
		['no rows', [], 0],
		['one row', [one], 1],
		[
			'a row without a number',
			[
				{ ...one, q1: NaN },
				{ ...one, team: 'B' }
			],
			1
		],
		['an outlier that is not a number', [{ ...one, outliers: [NaN, 9] }], 1],
		['zeros', [{ team: 'A', low: 0, q1: 0, median: 0, q3: 0, high: 0 }], 1],
		['huge values', [{ ...one, low: -1e300, high: 1e300 }], 1],
		['duplicates', [one, one], 2]
	])('draws %s', async (_name, data, count) => {
		await render(BoxTest, { data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(BoxTest, { width: size, height: size, root: { margin: undefined } });
		expect(broken()).toEqual([]);
	});

	it('draws the boxes of 1,000 groups', async () => {
		const rows = Array.from({ length: 5000 }, (_, i) => ({ g: `${i % 1000}`, v: (i * 7) % 113 }));
		const data = boxes(rows, { by: 'g', value: 'v' }).map((box) => ({ ...box, team: box.group }));
		await render(BoxTest, { data });
		expect(points()).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('updates with the data', async () => {
		const screen = await render(BoxTest);
		await screen.rerender({ data: [one] });
		expect(names()).toEqual(['A, Median 3, Quartiles 2 – 4, Range 1 – 5']);
	});
});

describe('Chart.Box with the keyboard and the other parts', () => {
	it('has the numbers in the name, with the number of outliers', async () => {
		const screen = await render(BoxTest);
		points()[0].focus();
		expect(focusedName()).toBe('A, Median 50, Quartiles 40 – 70, Range 20 – 80, Outliers 2');
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('B, Median 20, Quartiles 20 – 30, Range 10 – 90');
		screen.unmount();
		await render(BoxTest, { horizontal: true });
		points()[0].focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toContain('B, Median 20');
	});

	it('has the values of the outliers in the table', async () => {
		await render(BoxTest, {
			box: { valueLabels: { median: 'Mediana' } },
			root: { xLabel: 'Team' }
		});
		expect(table()).toEqual([
			['Team', 'Mediana', 'Quartiles', 'Range', 'Outliers'],
			['A', '50', '40 – 70', '20 – 80', '0, 100'],
			['B', '20', '20 – 30', '10 – 90', '']
		]);
	});

	it('shows the numbers in the tooltip', async () => {
		await render(BoxTest);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 150, y: 75 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['B']);
		expect(texts('[data-tooltip-value]')).toEqual([
			'Median 20',
			'Quartiles 20 – 30',
			'Range 10 – 90'
		]);
	});

	it('has no accessibility violation', async () => {
		await render(BoxTest);
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/box/box-test.svelte', BoxTest);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
	}, 120_000);
});
