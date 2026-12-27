import { describe, expect, it } from 'vitest';
import { projectionAlbers } from './albers.js';
import { projectionEqualEarth } from './equal-earth.js';
import { projectionEquirectangular } from './equirectangular.js';
import { projectionMercator } from './mercator.js';
import type { Projection } from './types.js';

/** The area on the map of a very small square, for the area of that square on the globe. */
function areaScale(projection: Projection, longitude: number, latitude: number) {
	const e = 1e-4;
	const [x0, y0] = projection(longitude, latitude);
	const [x1, y1] = projection(longitude + e, latitude);
	const [x2, y2] = projection(longitude, latitude + e);
	const area = Math.abs((x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0));
	return area / (((e * Math.PI) / 180) ** 2 * Math.cos((latitude * Math.PI) / 180));
}

describe('projectionMercator', () => {
	it('has the known positions', () => {
		expect(projectionMercator(180, 0)[0]).toBeCloseTo(Math.PI, 12);
		expect(projectionMercator(0, 45)[1]).toBeCloseTo(Math.log(1 + Math.SQRT2), 12);
		// The map is a square, and a pole is at its edge.
		expect(projectionMercator(0, 90)[1]).toBeCloseTo(Math.PI, 9);
		expect(projectionMercator(0, -90)[1]).toBeCloseTo(-Math.PI, 9);
	});
});

describe('projectionEqualEarth', () => {
	it('has the known size of the map', () => {
		// The published width and height of the map for a globe with a radius of 1.
		expect(projectionEqualEarth(180, 0)[0]).toBeCloseTo(2.70663, 4);
		expect(projectionEqualEarth(0, 90)[1]).toBeCloseTo(1.31736, 4);
	});

	it('keeps the areas at each place', () => {
		for (const [longitude, latitude] of [
			[0, 0],
			[120, 35],
			[-70, -55],
			[179, 80]
		]) {
			expect(areaScale(projectionEqualEarth, longitude, latitude)).toBeCloseTo(1, 3);
		}
	});
});

describe('projectionAlbers', () => {
	it('keeps the areas at each place', () => {
		for (const projection of [
			projectionAlbers({ longitude: -96, parallels: [29.5, 45.5] }),
			projectionAlbers({ longitude: 134, parallels: [-18, -36] }),
			projectionAlbers({ parallels: [-10, 10] })
		]) {
			for (const [longitude, latitude] of [
				[-96, 38],
				[-120, 49],
				[130, -20],
				[10, 5]
			]) {
				expect(areaScale(projection, longitude, latitude)).toBeCloseTo(1, 3);
			}
		}
	});

	it('has the center in the middle, and goes up to the north', () => {
		const projection = projectionAlbers({ longitude: -96, parallels: [30, 50] });
		expect(projection(-96, 40)).toEqual([0, expect.closeTo(0, 12)]);
		expect(projection(-96, 50)[1]).toBeGreaterThan(0);
		expect(projection(-90, 40)[0]).toBeGreaterThan(0);
		const south = projectionAlbers({ parallels: [-50, -30] });
		expect(south(0, -30)[1]).toBeGreaterThan(south(0, -50)[1]);
		expect(south(5, -40)[0]).toBeGreaterThan(0);
	});

	it('goes over the 180 degree line', () => {
		const projection = projectionAlbers({ longitude: 175, parallels: [-47, -36] });
		expect(projection(-175, -40)[0]).toBeCloseTo(-projection(165, -40)[0], 9);
	});
});

describe('projectionEquirectangular', () => {
	it('uses the degrees', () => {
		expect(projectionEquirectangular(12, -34)).toEqual([12, -34]);
	});
});
