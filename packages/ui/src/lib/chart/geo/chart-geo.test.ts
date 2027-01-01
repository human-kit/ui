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
import GeoTest from './geo-test.svelte';

const box = (x: number, y: number, size = 1) => ({
	type: 'Polygon',
	coordinates: [
		[
			[x, y],
			[x + size, y],
			[x + size, y + size],
			[x, y + size],
			[x, y]
		]
	]
});
const region = (id: string, x: number, y: number, rate?: number | null, size?: number) => ({
	type: 'Feature',
	id,
	properties: { name: id.toUpperCase(), rate },
	geometry: box(x, y, size)
});
/** Four squares of 50 pixels in the middle of a plot of 200 by 100 pixels. */
const features = [
	region('a', 0, 1, 0),
	region('b', 1, 1, 50),
	region('c', 0, 0, 100),
	region('d', 1, 0, null)
];

describe('Chart.Geo', () => {
	it('draws a region for each feature, with the north at the top', async () => {
		await render(GeoTest, { features });
		expect(shapes()).toEqual([
			'M50,50L100,50L100,0L50,0L50,50Z',
			'M100,50L150,50L150,0L100,0L100,50Z',
			'M50,100L100,100L100,50L50,50L50,100Z',
			'M100,100L150,100L150,50L100,50L100,100Z'
		]);
	});

	it('has the name and the value, and says that a region has no data', async () => {
		await render(GeoTest, { features, geo: { valueLabel: 'Rate' } });
		expect(names()).toEqual(['A, Rate 0', 'B, Rate 50', 'C, Rate 100', 'D, Rate No data']);
		expect(table()).toEqual([
			['name', 'Rate'],
			['A', '0'],
			['B', '50'],
			['C', '100'],
			['D', 'No data']
		]);
	});

	it('has the step and the place of each value, and nothing for a region without one', async () => {
		await render(GeoTest, { features, geo: { steps: [40] } });
		expect(points().map((p) => p.getAttribute('data-step'))).toEqual(['0', '1', '1', null]);
		expect(points().map((p) => p.style.getPropertyValue('--value'))).toEqual(['0', '0.5', '1', '']);
		expect(points().map((p) => p.hasAttribute('data-empty'))).toEqual([false, false, false, true]);
	});

	it('writes the word for no data in the language of the chart, or the word of the consumer', async () => {
		const first = await render(GeoTest, { features, root: { locale: 'es-CO' } });
		expect(names()[3]).toBe('D, Sin datos');
		first.unmount();
		await render(GeoTest, {
			features,
			root: { locale: 'es-CO' },
			geo: { emptyLabel: 'Pendiente' }
		});
		expect(names()[3]).toBe('D, Pendiente');
	});

	it('takes a feature collection, and a name and a key from the consumer', async () => {
		await render(GeoTest, {
			features: { type: 'FeatureCollection', features },
			geo: { label: (f: { id?: string | number }) => `Zone ${f.id}` }
		});
		expect(names()[0]).toBe('Zone a, 0');
	});

	it('uses the id or the number as the name, without a name', async () => {
		const [a, b] = features;
		await render(GeoTest, {
			features: [
				{ ...a, properties: null },
				{ ...b, id: undefined, properties: {} }
			]
		});
		expect(names()).toEqual(['a, No data', '2, No data']);
	});

	it('goes to each region in the order of the data', async () => {
		await render(GeoTest, { features });
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		expect(focusedName()).toBe('C, 100');
		await userEvent.keyboard('{End}{ArrowRight}');
		expect(focusedName()).toBe('D, No data');
		await userEvent.keyboard('{Home}');
		expect(focusedName()).toBe('A, 0');
		expect(points().filter((p) => p.tabIndex === 0)).toHaveLength(1);
	});

	it('finds the region under the pointer, and a small one that is in a large one', async () => {
		const all = [region('big', 0, 0, 1, 2), region('small', 0.5, 0.5, 2, 0.4)];
		await render(GeoTest, { features: all });
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 85, y: 65 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['SMALL']);
		await userEvent.hover(svg, { position: { x: 130, y: 20 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['BIG']);
		await userEvent.hover(svg, { position: { x: 10, y: 20 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual([]);
	});

	it('keeps the same elements when the values change', async () => {
		const screen = await render(GeoTest, { features });
		const before = points();
		before[1].focus();
		await screen.rerender({
			features: features.map((f) => ({ ...f, properties: { ...f.properties, rate: 7 } }))
		});
		expect(points()).toEqual(before);
		expect(focusedName()).toBe('B, 7');
	});

	it.each([
		['no features', [], 0],
		['a feature without a geometry', [{ ...features[0], geometry: null }, features[1]], 1],
		['a point', [{ ...features[0], geometry: { type: 'Point', coordinates: [1, 1] } }], 0],
		['two features with one id', [features[0], { ...features[1], id: 'a' }], 2],
		['the poles', [region('p', -180, -90, 1, 180)], 1]
	])('draws %s', async (_name, list, count) => {
		for (const projection of ['mercator', 'equalEarth', 'albers'] as const) {
			const screen = await render(GeoTest, { features: list, projection });
			expect(points()).toHaveLength(count);
			expect(broken()).toEqual([]);
			screen.unmount();
		}
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(GeoTest, { features, width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('draws 1,000 regions', async () => {
		const many = Array.from({ length: 1000 }, (_, i) =>
			region(`r${i}`, i % 40, Math.floor(i / 40), i)
		);
		await render(GeoTest, { features: many, projection: 'albers' });
		expect(points()).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(GeoTest, { features });
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/geo/geo-test.svelte', GeoTest, { features });
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
		expect(result.count).toBe(4);
	}, 120_000);
});
