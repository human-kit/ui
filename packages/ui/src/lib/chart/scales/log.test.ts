import { describe, expect, it, vi } from 'vitest';
import { random } from '../../test-utils/chart.js';
import { scaleLog } from './log.js';

describe('scaleLog', () => {
	it('gives the same distance to each power of ten', () => {
		const scale = scaleLog([1, 1000], [0, 300]);
		expect([1, 10, 100, 1000].map((v) => Math.round(scale(v)))).toEqual([0, 100, 200, 300]);
		expect(scale(Math.sqrt(10))).toBeCloseTo(50, 9);
		expect(scale.invert(200)).toBeCloseTo(100, 9);
	});

	it('does not read 0 for a small value', () => {
		const format = scaleLog([0.0001, 1000], [0, 300]).valueFormat([], 'en-US');
		expect([0.0004, 1000, 2.5].map(format)).toEqual(['0.0004', '1,000', '2.5']);
	});

	it('works with a reversed domain and a reversed range', () => {
		expect(scaleLog([1000, 1], [0, 300])(10)).toBeCloseTo(200, 9);
		expect(scaleLog([1, 1000], [300, 0])(10)).toBeCloseTo(200, 9);
		expect(scaleLog([1000, 1], [0, 300]).ticks(4)).toEqual([1000, 100, 10, 1]);
		expect(scaleLog([700, 3], [0, 1]).nice()).toEqual([1000, 1]);
	});

	it('has round ticks for each size of the domain', () => {
		expect(scaleLog([1, 100], [0, 1]).ticks(7)).toEqual([1, 2, 5, 10, 20, 50, 100]);
		expect(scaleLog([1, 100], [0, 1]).ticks(5)).toEqual([1, 3, 10, 30, 100]);
		expect(scaleLog([0.001, 1], [0, 1]).ticks(4)).toEqual([0.001, 0.01, 0.1, 1]);
		expect(scaleLog([1, 1e9], [0, 1]).ticks(4)).toEqual([1, 1e3, 1e6, 1e9]);
		expect(scaleLog([20, 60], [0, 1]).ticks(4)).toEqual([20, 30, 40, 50, 60]);
		expect(scaleLog([5, 5], [0, 1]).ticks(4)).toEqual([5]);
	});

	it('extends the domain to powers of ten, and keeps a power of ten', () => {
		expect(scaleLog([3, 700], [0, 1]).nice()).toEqual([1, 1000]);
		for (let power = -12; power <= 12; power++) {
			const [a, b] = [Number(`1e${power}`), Number(`1e${power + 2}`)];
			expect(scaleLog([a, b], [0, 1]).nice()).toEqual([a, b]);
		}
	});

	it('writes each tick with its own digits', () => {
		const format = scaleLog([0.001, 1e6], [0, 1]).tickFormat(4, 'en-US');
		expect([0.001, 0.5, 20, 1e6].map(format)).toEqual(['0.001', '0.5', '20', '1,000,000']);
	});

	it('warns about a domain that is not above zero, and has a finite position for each value', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		for (const domain of [
			[0, 100],
			[-5, 100],
			[-5, -1],
			[0, 0]
		] as const) {
			const scale = scaleLog(domain, [0, 300]);
			for (const v of [-10, 0, 1, 100]) expect(Number.isFinite(scale(v))).toBe(true);
			expect(scale.ticks(5).every(Number.isFinite)).toBe(true);
		}
		expect(warn).toHaveBeenCalledTimes(4);
		warn.mockRestore();
	});

	it('is monotone, and gives each value back, for all domains', () => {
		const next = random(21);
		for (let run = 0; run < 200; run++) {
			const lo = 10 ** (next() * 20 - 10);
			const hi = lo * 10 ** (next() * 12 + 0.01);
			const scale = scaleLog([lo, hi], [0, 500]);
			const values = Array.from({ length: 10 }, () => lo * (hi / lo) ** next()).sort(
				(a, b) => a - b
			);
			values.forEach((v, i) => {
				if (i) expect(scale(v)).toBeGreaterThanOrEqual(scale(values[i - 1]));
				expect(scale.invert(scale(v)) / v).toBeCloseTo(1, 6);
			});
			const ticks = scale.ticks(6);
			expect(ticks.length).toBeGreaterThan(0);
			expect(ticks).toEqual([...new Set(ticks)].sort((a, b) => a - b));
			for (const tick of ticks) {
				expect(tick / lo).toBeGreaterThan(1 - 1e-6);
				expect(tick / hi).toBeLessThan(1 + 1e-6);
			}
		}
	});

	it('has no ticks without a domain', () => {
		const scale = scaleLog([NaN, NaN], [0, 100]);
		expect(scale.ticks()).toEqual([]);
		expect(scaleLog(scale.nice(), [0, 100]).ticks()).toEqual([]);
		expect(scale.valueFormat([], 'en-US')(2)).toBe('2');
	});
});
