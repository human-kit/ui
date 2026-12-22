import { describe, expect, it } from 'vitest';
import { projectionEquirectangular } from '../projections/equirectangular.js';
import { projectionMercator } from '../projections/mercator.js';
import { fit, inRegion, project, regionPath, type Geometry } from './geo.js';

const box = (x0: number, y0: number, x1: number, y1: number) => [
	[x0, y0],
	[x1, y0],
	[x1, y1],
	[x0, y1],
	[x0, y0]
];
const polygon = (...rings: number[][][]): Geometry => ({ type: 'Polygon', coordinates: rings });
const plain = projectionEquirectangular;
/** The regions in a plot of 200 by 100 pixels. */
const draw = (...geometries: Geometry[]) =>
	fit(
		geometries.map((geometry) => project(geometry, plain)!),
		[0, 0, 200, 100]
	);

describe('project', () => {
	it('takes the polygons of each type of geometry', () => {
		const one = [box(0, 0, 2, 2)];
		expect(project(polygon(...one), plain)!.rings).toHaveLength(1);
		expect(project({ type: 'MultiPolygon', coordinates: [one, one] }, plain)!.rings).toHaveLength(
			2
		);
		const all = { type: 'GeometryCollection', geometries: [polygon(...one), { type: 'Point' }] };
		expect(project(all, plain)!.rings).toHaveLength(1);
	});

	it('has no region without a surface', () => {
		expect(project(null, plain)).toBeNull();
		expect(project({ type: 'Point', coordinates: [1, 1] }, plain)).toBeNull();
		expect(project({ type: 'LineString', coordinates: box(0, 0, 1, 1) }, plain)).toBeNull();
		expect(project(polygon([[1, 1]]), plain)).toBeNull();
		expect(project({ type: 'GeometryCollection' }, plain)).toBeNull();
	});

	it('puts positions on a long line, because it is a curve on the map', () => {
		const [ring] = project(polygon(box(0, 0, 40, 2)), projectionMercator)!.rings;
		expect(ring.length).toBeGreaterThan(20);
		expect(Math.max(...ring.map(([x]) => x))).toBeCloseTo((40 * Math.PI) / 180, 9);
	});
});

describe('fit', () => {
	it('fills the smaller side of the plot, with the north at the top', () => {
		const [west, east] = draw(polygon(box(0, 0, 1, 1)), polygon(box(1, 1, 2, 2)));
		// Two degrees on 100 pixels, in the middle of 200 pixels.
		expect(west.bounds).toEqual([50, 50, 100, 100]);
		expect(east.bounds).toEqual([100, 0, 150, 50]);
	});

	it('has no broken number for a region without a size, or for no region', () => {
		expect(fit([], [0, 0, 200, 100])).toEqual([]);
		const [flat] = draw(
			polygon([
				[1, 1],
				[1, 1],
				[1, 1]
			])
		);
		expect(regionPath(flat)).toBe('M98.5,50a1.5,1.5 0 1 0 3,0a1.5,1.5 0 1 0 -3,0Z');
	});
});

describe('regionPath and inRegion', () => {
	it('draws the lines, and leaves a hole empty', () => {
		const [region] = draw(polygon(box(0, 0, 4, 4), box(1, 1, 3, 3)));
		expect(regionPath(region)).toBe(
			'M50,100L150,100L150,0L50,0L50,100ZM75,75L125,75L125,25L75,25L75,75Z'
		);
		expect(inRegion(region, 60, 50)).toBe(true);
		expect(inRegion(region, 100, 50)).toBe(false);
		expect(inRegion(region, 20, 50)).toBe(false);
	});

	it('shows a very small region as a circle, with space for the pointer', () => {
		const [, island] = draw(polygon(box(0, 0, 100, 100)), polygon(box(150, 50, 150.1, 50.1)));
		expect(regionPath(island)).toContain('a1.5,1.5');
		const [x, y] = island.bounds;
		expect(inRegion(island, x + 5, y)).toBe(true);
		expect(inRegion(island, x + 9, y)).toBe(false);
	});

	it('leaves out positions that are nearer than half a pixel', () => {
		const line = Array.from({ length: 1000 }, (_, i) => [i / 1000, 0]);
		const [region] = draw(polygon([...line, [1, 0], [1, 1], [0, 1], [0, 0]]));
		expect(regionPath(region).match(/L/g)!.length).toBeLessThan(210);
		expect(regionPath(region)).toMatch(/^M50,100L/);
	});
});
