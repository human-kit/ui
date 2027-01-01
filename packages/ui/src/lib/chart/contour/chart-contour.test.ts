import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	focusedName,
	names,
	numbers,
	points,
	random,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

/** A round cloud of rows around the middle of the plot, and the same one for each run. */
function cloud(n: number, seed = 2, s?: string) {
	const next = random(seed);
	const normal = () => next() + next() + next() + next() - 2;
	return Array.from({ length: n }, () => ({ w: 10 + normal() * 3, h: 5 + normal() * 1.5, s }));
}
const base = {
	mark: 'Contour' as const,
	markProps: { data: cloud(300), x: 'w', y: 'h' },
	root: {
		data: [],
		xLabel: 'Width',
		yLabel: 'Height',
		xScale: { domain: [0, 20] },
		yScale: { domain: [0, 10] }
	}
};
/** The bounds of a path: left, top, right and bottom. */
function bounds(d: string) {
	const all = numbers(d);
	const [xs, ys] = [all.filter((_, i) => i % 2 === 0), all.filter((_, i) => i % 2)];
	return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

describe('Chart.Contour', () => {
	it('draws a region for each share, from the largest one to the smallest one', async () => {
		await render(MarkTest, base);
		expect(names().map((name) => name!.split(',')[0])).toEqual(['95%', '75%', '50%', '25%']);
		const all = shapes().map(bounds);
		for (let i = 1; i < 4; i++) {
			expect(all[i][0]).toBeGreaterThan(all[i - 1][0]);
			expect(all[i][1]).toBeGreaterThan(all[i - 1][1]);
			expect(all[i][2]).toBeLessThan(all[i - 1][2]);
			expect(all[i][3]).toBeLessThan(all[i - 1][3]);
		}
	});

	it('says the bounds of the region in the units of the axes', async () => {
		await render(MarkTest, base);
		const [left, top, right, bottom] = bounds(shapes()[2]);
		const [, w0, w1, h0, h1] = names()[2]!
			.match(/^50%, Width ([\d.]+) – ([\d.]+), Height ([\d.]+) – ([\d.]+)$/)!
			.map(Number);
		// A unit is 10 pixels, and the text is not more exact than a pixel.
		expect(Math.abs(w0 * 10 - left)).toBeLessThan(1);
		expect(Math.abs(w1 * 10 - right)).toBeLessThan(1);
		expect(Math.abs(100 - h1 * 10 - top)).toBeLessThan(1);
		expect(Math.abs(100 - h0 * 10 - bottom)).toBeLessThan(1);
		expect(table()[0]).toEqual(['%', 'Width', 'Height']);
		expect(table()).toHaveLength(5);
	});

	it('has a region with the share of the rows in it', async () => {
		await render(MarkTest, { ...base, markProps: { ...base.markProps, levels: [0.5] } });
		const path = points()[0] as SVGGeometryElement;
		const svg = document.querySelector('svg')!;
		const inside = base.markProps.data.filter(({ w, h }) =>
			path.isPointInFill(Object.assign(svg.createSVGPoint(), { x: w * 10, y: 100 - h * 10 }))
		);
		expect(inside.length / 300).toBeGreaterThan(0.46);
		expect(inside.length / 300).toBeLessThan(0.54);
	});

	it('makes two parts of a region for two clouds, and one path', async () => {
		const data = [0, 1].flatMap((side) =>
			cloud(200, 5).map(({ w, h }) => ({ w: side * 12 + 4 + (w - 10) / 3, h }))
		);
		await render(MarkTest, { ...base, markProps: { ...base.markProps, data, levels: [0.5] } });
		expect(shapes()[0].match(/M/g)).toHaveLength(2);
		expect(points()).toHaveLength(1);
	});

	it('is smoother with a larger bandwidth', async () => {
		const first = await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, levels: [0.95], bandwidth: 6 }
		});
		const rough = bounds(shapes()[0]);
		first.unmount();
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, levels: [0.95], bandwidth: 30 }
		});
		const smooth = bounds(shapes()[0]);
		expect(smooth[2] - smooth[0]).not.toBe(rough[2] - rough[0]);
		expect(shapes()[0].match(/M/g)).toHaveLength(1);
	});

	it('ignores levels that are not a share, and equal levels', async () => {
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, levels: [0, -1, 2, NaN, 0.5, 0.5, 1] }
		});
		expect(names().map((name) => name!.split(',')[0])).toEqual(['100%', '50%']);
	});

	it('does not read 0% for a small share', async () => {
		await render(MarkTest, { ...base, markProps: { ...base.markProps, levels: [0.5, 0.0004] } });
		expect(names().map((name) => name!.split(',')[0])).toEqual(['50%', '0.04%']);
	});

	it('has regions for each series, and the vertical arrows change the series', async () => {
		const data = [...cloud(100, 1, 'one'), ...cloud(100, 9, 'two')];
		await render(MarkTest, { ...base, markProps: { ...base.markProps, data, series: 's' } });
		expect(points()).toHaveLength(8);
		expect(texts('[data-legend] li')).toEqual(['one', 'two']);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toMatch(/^75%, one, Width/);
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toContain('two');
	});

	it('finds the smallest region under the pointer', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 100, y: 50 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['25%']);
		const [left] = bounds(shapes()[0]);
		await userEvent.hover(svg, { position: { x: left + 3, y: 50 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['95%']);
	});

	markChecks(base, {
		edges: [
			['no rows', [], 0],
			['one row', [{ w: 5, h: 5 }], 4],
			['equal rows', [1, 2, 3].map(() => ({ w: 5, h: 5 })), 4],
			['rows on the corners', [0, 20].flatMap((w) => [0, 10].map((h) => ({ w, h }))), 4],
			['rows on a line', [1, 2, 3, 4, 5].map((w) => ({ w, h: 5 })), 4],
			['rows out of the domain', [{ w: 50, h: 5 }], 0],
			['rows without a position', [{ w: null, h: 1 }, { w: NaN, h: 1 }, { h: 1 }], 0]
		],
		many: [cloud(20_000), 4]
	});
});
