import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	broken,
	focusedName,
	hydration,
	names,
	numbers,
	points,
	random,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import ViolinTest from './violin-test.svelte';

const rows = (...values: (number | null)[]) => values.map((minutes) => ({ team: 'A', minutes }));
/** The corners of the outline and of the line of the median. */
function parts(d: string) {
	const [outline, median] = d.split('Z').map((part) => {
		const flat = numbers(part);
		return flat.flatMap((x, i) => (i % 2 ? [] : [[x, flat[i + 1]]]));
	});
	return { outline, median };
}

describe('Chart.Violin geometry', () => {
	it('goes from the lowest to the highest value, with the two sides equal', async () => {
		await render(ViolinTest);
		// The domain is 0 to 100 on 100 pixels, and the middle of the first band is at 50.
		const { outline, median } = parts(shapes()[0]);
		expect(outline).toHaveLength(96);
		expect(outline[0][1]).toBe(100);
		expect(outline[47][1]).toBe(0);
		for (let i = 0; i < 48; i++) {
			const [left, right] = [outline[i], outline[95 - i]];
			expect(left[0] + right[0]).toBeCloseTo(100, 1);
			expect(left[1]).toBe(right[1]);
		}
		expect(median.map(([, y]) => y)).toEqual([50, 50]);
	});

	it('has the width of the normal curve around one group of values', async () => {
		// The curve is the mean of one normal curve for each value. The widest place of the two
		// violins has the full width of 80 pixels.
		await render(ViolinTest, { data: rows(0, 50, 100), violin: { bandwidth: 10 } });
		const { outline } = parts(shapes()[0]);
		const curve = (v: number) =>
			[0, 50, 100].reduce((sum, at) => sum + Math.exp(-0.5 * ((v - at) / 10) ** 2), 0);
		const values = Array.from({ length: 48 }, (_, i) => (100 * i) / 47);
		const peak = Math.max(...values.map(curve));
		values.forEach((v, i) => {
			expect(100 - outline[i][0]).toBeCloseTo((80 * curve(v)) / peak, 1);
		});
	});

	it('draws horizontal violins for categories on the y axis', async () => {
		await render(ViolinTest, { horizontal: true });
		const { outline, median } = parts(shapes()[0]);
		expect(outline[0][0]).toBe(0);
		expect(outline[47][0]).toBe(200);
		expect(outline[10][1] + outline[85][1]).toBeCloseTo(50, 1);
		expect(median.map(([x]) => x)).toEqual([100, 100]);
	});

	it('gives all of the violins the same area, for all data', async () => {
		const next = random(5);
		for (let run = 0; run < 10; run++) {
			// The tails of each group are inside its range: the first and the last value are far away.
			const data = ['A', 'B'].flatMap((team, t) => {
				const middle = Array.from({ length: 200 }, () => 50 + (next() - 0.5) * (10 + 15 * t));
				return [0, ...middle, 100].map((minutes) => ({ team, minutes }));
			});
			const screen = await render(ViolinTest, { data, height: 400, violin: { bandwidth: 4 } });
			const areas = shapes().map((d) => {
				const { outline } = parts(d);
				return Math.abs(
					outline.reduce((sum, [x, y], i) => {
						const [nx, ny] = outline[(i + 1) % outline.length];
						return sum + (x * ny - nx * y) / 2;
					}, 0)
				);
			});
			expect(areas[1] / areas[0]).toBeCloseTo(1, 1);
			screen.unmount();
		}
	});

	it('stays in its band', async () => {
		await render(ViolinTest, { violin: { size: 1 } });
		const [a, b] = shapes().map((d) => parts(d).outline.map(([x]) => x));
		expect(Math.min(...a)).toBeGreaterThanOrEqual(0);
		expect(Math.max(...a)).toBeLessThanOrEqual(100);
		expect(Math.min(...b)).toBeGreaterThanOrEqual(100);
		expect(Math.max(...b)).toBeLessThanOrEqual(200);
	});
});

describe('Chart.Violin data', () => {
	it.each([
		['no rows', [], 0],
		['one value', rows(5), 1],
		['equal values', rows(5, 5, 5), 1],
		['zeros', rows(0, 0), 1],
		['values that are missing', rows(1, null, NaN, Infinity, 3), 1],
		['only missing values', rows(null, NaN), 0],
		['negative values', rows(-5, -3, -1), 1],
		['huge values', rows(1e300, 2e300, 3e300), 1],
		['tiny values', rows(1e-300, 2e-300), 1],
		['a row without a category', [{ minutes: 4 }], 0]
	])('draws %s', async (_name, data, count) => {
		await render(ViolinTest, { data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(ViolinTest, { width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('follows an update of the data, and keeps the focus on a category', async () => {
		const screen = await render(ViolinTest);
		await userEvent.keyboard('{Tab}{ArrowRight}');
		expect(focusedName()).toContain('B, Median 30');
		await screen.rerender({ data: [{ team: 'B', minutes: 10 }, ...rows(1, 2)] });
		expect(focusedName()).toBe('B, Median 10, Quartiles 10 – 10, Range 10 – 10, Values 1');
		expect(points()).toHaveLength(2);
	});

	it('draws 10,000 values in 20 groups', async () => {
		const next = random(3);
		const data = Array.from({ length: 10_000 }, (_, i) => ({
			team: `t${i % 20}`,
			minutes: next() * 100
		}));
		await render(ViolinTest, { data, width: 800 });
		expect(points()).toHaveLength(20);
		expect(broken()).toEqual([]);
	});
});

describe('Chart.Violin access', () => {
	it('has the numbers in the names and in the table', async () => {
		await render(ViolinTest);
		expect(names()).toEqual([
			'A, Median 50, Quartiles 40 – 60, Range 0 – 100, Values 5',
			'B, Median 30, Quartiles 25 – 35, Range 20 – 40, Values 3'
		]);
		expect(table()).toEqual([
			['team', 'Median', 'Quartiles', 'Range', 'Values'],
			['A', '50', '40 – 60', '0 – 100', '5'],
			['B', '30', '25 – 35', '20 – 40', '3']
		]);
	});

	it('translates the names of the numbers', async () => {
		await render(ViolinTest, { violin: { valueLabels: { median: 'Mediana', count: 'Valores' } } });
		expect(names()[0]).toBe('A, Mediana 50, Quartiles 40 – 60, Range 0 – 100, Valores 5');
	});

	it('moves with the arrow keys and shows the numbers in the tooltip', async () => {
		await render(ViolinTest);
		await userEvent.keyboard('{Tab}{ArrowRight}');
		expect(focusedName()).toContain('B, ');
		expect(texts('[data-tooltip-value]')).toEqual([
			'Median 30',
			'Quartiles 25 – 35',
			'Range 20 – 40',
			'Values 3'
		]);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 40, y: 70 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['A']);
	});

	it('has no accessibility violation', async () => {
		await render(ViolinTest);
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/violin/violin-test.svelte', ViolinTest);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.server).toContain('A, Median 50');
		expect(result.difference).toBe('');
	}, 120_000);
});

describe('Chart.Violin with one side', () => {
	/** The numbers of a path across the band, and the ones along the values. */
	const across = (d: string) => numbers(d.split('Z')[0]).filter((_, i) => i % 2);

	it('draws the curve from the other edge of the band', async () => {
		// Two bands of 50 pixels. The widest place of the two violins has the full size.
		await render(ViolinTest, { horizontal: true, violin: { side: 'start', size: 1 } });
		const [a, b] = shapes().map(across);
		expect(Math.max(...a)).toBe(50);
		expect(Math.max(...b)).toBe(100);
		expect(Math.min(...a, ...b.map((y) => y - 50))).toBeCloseTo(0, 1);
		// The line of the median goes from the edge to the curve.
		expect(parts(shapes()[0]).median[0]).toEqual([100, 50]);
	});

	it('goes to the other side with end', async () => {
		await render(ViolinTest, { horizontal: true, violin: { side: 'end', size: 1 } });
		const [a, b] = shapes().map(across);
		expect(Math.min(...a)).toBe(0);
		expect(Math.min(...b)).toBe(50);
		expect(Math.max(...a.map((y) => y + 50), ...b)).toBeCloseTo(100, 1);
	});

	it('has the curve of one half of a violin with two sides', async () => {
		const first = await render(ViolinTest, { violin: { size: 1 } });
		const both = parts(shapes()[0]).outline.slice(0, 48);
		first.unmount();
		await render(ViolinTest, { violin: { side: 'start', size: 0.5 } });
		const one = parts(shapes()[0]).outline.slice(0, 48);
		// The line of zero is in the middle of the band, and at three quarters of it.
		both.forEach(([x, y], i) => {
			expect(one[i][1]).toBe(y);
			expect(75 - one[i][0]).toBeCloseTo(50 - x, 1);
		});
	});

	it('goes over the violin before with a size above 1, and the pointer finds the one in front', async () => {
		const data = ['A', 'B'].flatMap((team) =>
			[0, 50, 50, 50, 100].map((minutes) => ({ team, minutes }))
		);
		await render(ViolinTest, { data, horizontal: true, violin: { side: 'start', size: 2 } });
		expect(Math.min(...across(shapes()[1]))).toBeCloseTo(0, 1);
		const svg = document.querySelector('svg')!;
		// Above its own band, in the curve of B.
		await userEvent.hover(svg, { position: { x: 100, y: 40 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['B']);
		// The curve of B is low here, thus the violin behind it is under the pointer.
		await userEvent.hover(svg, { position: { x: 20, y: 48 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['A']);
	});

	it.each([
		['start', false],
		['start', true],
		['end', false],
		['end', true]
	] as const)('has no broken geometry with side=%s, horizontal=%s', async (side, horizontal) => {
		for (const data of [[], rows(5), rows(5, 5, 5), rows(-1e300, 1e300), rows(null, NaN, 3)]) {
			const screen = await render(ViolinTest, { data, horizontal, violin: { side, size: 3 } });
			expect(broken()).toEqual([]);
			screen.unmount();
		}
	});
});
