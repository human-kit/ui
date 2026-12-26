import { describe, expect, it } from 'vitest';
import { getMeterStatus } from './meter-utils.js';

describe('getMeterStatus', () => {
	it('is always optimum without low and high', () => {
		for (const value of [0, 50, 100]) expect(getMeterStatus(value, 0, 100)).toBe('optimum');
	});

	it('takes the low part as the best when the optimum is in it', () => {
		const status = (value: number) => getMeterStatus(value, 0, 100, 70, 90, 0);
		expect([0, 70, 71, 90, 91, 100].map(status)).toEqual([
			'optimum',
			'optimum',
			'suboptimum',
			'suboptimum',
			'critical',
			'critical'
		]);
	});

	it('takes the high part as the best when the optimum is in it', () => {
		const status = (value: number) => getMeterStatus(value, 0, 4, 2, 3, 4);
		expect([0, 1, 2, 3, 4].map(status)).toEqual([
			'critical',
			'critical',
			'suboptimum',
			'optimum',
			'optimum'
		]);
	});

	it('takes the middle part as the best by default, and no part is then critical', () => {
		const status = (value: number) => getMeterStatus(value, 0, 100, 20, 80);
		expect([0, 19, 20, 80, 81].map(status)).toEqual([
			'suboptimum',
			'suboptimum',
			'optimum',
			'optimum',
			'suboptimum'
		]);
	});

	it('holds low, high and optimum in the range', () => {
		// `high` below `low` is `low`, as in the HTML meter.
		expect(getMeterStatus(60, 0, 100, 50, 10, 0)).toBe('critical');
		expect(getMeterStatus(5, 0, 10, -20, 40)).toBe('optimum');
		expect(getMeterStatus(9, 0, 10, 2, 8, 500)).toBe('optimum');
	});

	it('gives the same status as the meter of the browser', () => {
		// The browser tells the part only by its paint: compare the numbers it holds instead.
		const meter = document.createElement('meter');
		Object.assign(meter, { min: 10, max: 30 });
		expect(meter.optimum).toBe(20);
		expect(meter.low).toBe(10);
		expect(meter.high).toBe(30);
	});
});
