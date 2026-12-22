import { describe, expect, it } from 'vitest';
import { scalePoint } from './point.js';
import { scalePower } from './power.js';

describe('scalePower', () => {
	it('puts a value at the place of its power', () => {
		const scale = scalePower(0.5)([0, 100], [0, 200]);
		expect([0, 25, 100].map(scale)).toEqual([0, 100, 200]);
		expect(scale.invert(100)).toBeCloseTo(25, 9);
		expect(scalePower(2)([0, 10], [0, 100])(5)).toBe(25);
	});

	it('keeps the sign of a value below zero', () => {
		const scale = scalePower(0.5)([-100, 100], [0, 200]);
		expect([-100, -25, 0, 25].map(scale)).toEqual([0, 50, 100, 150]);
		expect(scale.invert(50)).toBeCloseTo(-25, 9);
	});

	it('has the ticks and the round ends of a linear scale', () => {
		const scale = scalePower(0.5)([0, 97], [0, 1]);
		expect(scale.nice(5)).toEqual([0, 100]);
		expect(scale.ticks(5)).toEqual([0, 20, 40, 60, 80]);
		expect(scale.tickFormat(5, 'en-US')(20)).toBe('20');
	});

	it('puts each value in the middle for an empty domain', () => {
		expect(scalePower(0.5)([4, 4], [0, 100])(4)).toBe(50);
	});
});

describe('scalePoint', () => {
	const make = (n: number, padding?: number) =>
		scalePoint([0, 1], [10, 110], {
			categories: Array.from({ length: n }, (_, i) => `c${i}`),
			padding
		});

	it('puts the first and the last category at the ends', () => {
		const scale = make(3);
		expect([0, 1, 2].map(scale)).toEqual([10, 60, 110]);
		expect(scale.bandwidth).toBe(0);
		expect(scale.kind).toBe('band');
		expect([10, 34, 36, 500, -9].map(scale.invert)).toEqual([0, 0, 1, 2, 0]);
	});

	it('leaves a space at the ends with padding', () => {
		// Two categories with 0.5 at each end: the distance is 100 / 2.
		expect([0, 1].map(make(2, 0.5))).toEqual([35, 85]);
	});

	it('puts one category in the middle, and accepts no categories', () => {
		expect(make(1)(0)).toBe(60);
		expect(make(1).invert(5)).toBe(0);
		expect(make(0).ticks()).toEqual([]);
	});

	it('has the names of the categories as ticks', () => {
		const scale = make(3);
		expect(scale.ticks().map(scale.tickFormat())).toEqual(['c0', 'c1', 'c2']);
	});
});
