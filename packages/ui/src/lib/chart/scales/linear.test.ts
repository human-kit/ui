import { describe, expect, it } from 'vitest';
import { nice, scaleLinear, ticks } from './linear.js';

describe('ticks', () => {
	it('gives round values in the span', () => {
		expect(ticks(0, 10, 5)).toEqual([0, 2, 4, 6, 8, 10]);
		expect(ticks(0, 1, 10)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]);
		expect(ticks(-3, 7, 5)).toEqual([-2, 0, 2, 4, 6]);
	});

	it('keeps the order of a reversed span', () => {
		expect(ticks(10, 0, 5)).toEqual([10, 8, 6, 4, 2, 0]);
	});

	it('gives one tick for an empty span and none for an invalid one', () => {
		expect(ticks(3, 3)).toEqual([3]);
		expect(ticks(0, NaN)).toEqual([]);
		expect(ticks(0, 1, 0)).toEqual([]);
	});

	it('gives one tick for two ends that differ only by a rounding error', () => {
		for (const value of [0.3, 100.1, 1e-9, 1e20]) {
			const next = value * (1 + Number.EPSILON);
			expect(next).toBeGreaterThan(value);
			expect(ticks(value, next, 5)).toEqual([value]);
			expect(ticks(-next, -value, 5)).toEqual([-next]);
		}
	});

	it('counts between large whole numbers, and ends where a number has no next one', () => {
		// The time in microseconds.
		const start = 1_700_000_000_000_000;
		expect(ticks(start, start + 4, 4)).toEqual([0, 1, 2, 3, 4].map((i) => start + i));
		expect(ticks(1e16, 1e16 + 64, 50)).toEqual([1e16]);
		expect(ticks(0, 1e300, 5)).toHaveLength(6);
	});
});

describe('nice', () => {
	it('extends the domain to round values', () => {
		expect(nice([0.3, 9.6], 10)).toEqual([0, 10]);
		expect(nice([43, 187], 5)).toEqual([0, 200]);
		expect(nice([187, 43], 5)).toEqual([200, 0]);
	});
});

describe('scaleLinear', () => {
	it('maps the domain to the range and back', () => {
		const scale = scaleLinear([0, 10], [100, 0]);
		expect(scale(0)).toBe(100);
		expect(scale(2.5)).toBe(75);
		expect(scale.invert(75)).toBe(2.5);
		expect(scale.ticks(2)).toEqual([0, 5, 10]);
	});

	it('puts every value in the middle for an empty domain', () => {
		expect(scaleLinear([5, 5], [0, 100])(5)).toBe(50);
	});

	it('does the same for a domain that is only a rounding error', () => {
		const scale = scaleLinear([0.3, 0.1 + 0.2], [0, 100]);
		expect([scale(0.3), scale(0.1 + 0.2)]).toEqual([50, 50]);
		expect(scale.ticks(5).map(scale.tickFormat(5, 'en'))).toEqual(['0.3']);
	});

	it('writes a value with one more decimal than the ticks, and three digits at least', () => {
		const texts = (domain: [number, number], value: number) => {
			const scale = scaleLinear(domain, [0, 100]);
			return [scale.tickFormat(10, 'en')(value), scale.valueFormat([], 'en')(value)];
		};
		expect(texts([0, 100], 12.3456)).toEqual(['12', '12.346']);
		expect(texts([0, 0.1], 0.0123456)).toEqual(['0.01', '0.0123']);
		expect(texts([0, 1000], 0.000123456)).toEqual(['0', '0.000123']);
		expect(texts([-1000, 0], -0.05)).toEqual(['-0', '-0.05']);
		expect(texts([0, 0.04], 0.0123456)).toEqual(['0.012', '0.0123']);
		expect(texts([0, 0.0003], 0.000123456)).toEqual(['0.00012', '0.000123']);
		expect(texts([1000, 1000.0004], 1000.00012345)).toEqual(['1,000.00012', '1,000.000123']);
	});

	it('writes the one value of an empty domain in full', () => {
		for (const [value, text] of [
			[5, '5'],
			[2.5, '2.5'],
			[0.5, '0.5'],
			[-0.00025, '-0.00025'],
			[0, '0']
		] as const) {
			const scale = scaleLinear([value, value], [0, 100]);
			expect(scale.tickFormat(5, 'en')(value)).toBe(text);
			expect(scale.valueFormat([], 'en')(value)).toBe(text);
		}
	});

	it('does not ask Intl for more decimals than it has', () => {
		const scale = scaleLinear([0, 1e-30], [0, 100]);
		expect(scale.tickFormat(10, 'de')(0)).toBe('0,' + '0'.repeat(19));
		// A value on its own is never a false zero: with too many decimals, it has an exponent.
		expect(scale.valueFormat([], 'de')(5e-31)).toBe('5E-31');
		expect(scaleLinear([0, 1], [0, 100]).valueFormat([], 'en')(1.234e-15)).toBe(
			'0.00000000000000123'
		);
	});
});
