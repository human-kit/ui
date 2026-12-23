import { describe, expect, it } from 'vitest';
import { arcDistance, arcPath, polar } from './arc.js';

describe('arcPath', () => {
	it('starts a slice at the top and goes clockwise', () => {
		expect(arcPath(0, 10, 0, Math.PI / 2)).toBe('M0,-10A10,10 0 0 1 10,0L0,0Z');
	});

	it('uses the large arc for a slice of more than half of the circle', () => {
		expect(arcPath(0, 10, 0, (3 * Math.PI) / 2)).toBe('M0,-10A10,10 0 1 1 -10,0L0,0Z');
	});

	it('closes a slice of a ring along the inner radius', () => {
		expect(arcPath(5, 10, 0, Math.PI / 2)).toBe('M0,-10A10,10 0 0 1 10,0L5,0A5,5 0 0 0 0,-5Z');
	});

	it('makes a full circle of two half circles', () => {
		expect(arcPath(0, 10, 0, 2 * Math.PI)).toBe('M0,-10A10,10 0 1 1 0,10A10,10 0 1 1 0,-10Z');
	});

	it('makes a full ring with a hole that goes the other way', () => {
		expect(arcPath(5, 10, 0, 2 * Math.PI)).toBe(
			'M0,-10A10,10 0 1 1 0,10A10,10 0 1 1 0,-10ZM0,-5A5,5 0 1 0 0,5A5,5 0 1 0 0,-5Z'
		);
	});

	it('makes a slice with no angle', () => {
		expect(arcPath(0, 10, 1, 1)).toBe(`M${polar(10, 1)}A10,10 0 0 1 ${polar(10, 1)}L0,0Z`);
	});
});

describe('arcDistance', () => {
	const RIGHT = Math.PI / 2;
	/** The distance in pixels that the chart allows around a slice. */
	const inReach = (d: number) => d > 0 && d < 40 * 40;

	it('is zero in the slice', () => {
		expect(arcDistance(0, 100, 0, RIGHT, 50, -50)).toBe(0);
		expect(arcDistance(0, 100, 3 * RIGHT, 4 * RIGHT, -50, -50)).toBe(0);
		expect(arcDistance(50, 100, 0, 4 * RIGHT, -60, 60)).toBe(0);
	});

	it('is more than zero in the slice beside it, and on the line between the two', () => {
		expect(arcDistance(0, 100, RIGHT, 2 * RIGHT, 50, -50)).toBeGreaterThan(0);
		expect(arcDistance(0, 100, 0, RIGHT, 50, 0)).toBeGreaterThan(0);
		expect(arcDistance(0, 100, RIGHT, 2 * RIGHT, 50, 0)).toBe(0);
	});

	it('reaches 12 pixels around a thin ring, and not the rest of the hole', () => {
		const at = (x: number, y = -1) => arcDistance(90, 100, 0, 2 * RIGHT, x, y);
		expect(inReach(at(111))).toBe(true);
		expect(inReach(at(79))).toBe(true);
		expect(inReach(at(113))).toBe(false);
		expect(inReach(at(77))).toBe(false);
		// Beside the start of the slice, across the angle zero.
		expect(inReach(at(-11, -95))).toBe(true);
		expect(inReach(at(-13, -95))).toBe(false);
	});

	it('gives no space to a slice without an angle', () => {
		expect(arcDistance(0, 100, RIGHT, RIGHT, 50, 0)).toBeGreaterThan(0);
	});
});
