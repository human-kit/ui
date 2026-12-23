import { describe, expect, it } from 'vitest';
import { numberFormat, percentFormat, shareFormat } from './number.js';

/** A small generator of numbers that repeats, thus a failure repeats too. */
function random(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) >>> 0;
		let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
		return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
	};
}

const CASES: [min: number, max: number, percent: boolean][] = [
	[0, 3, false],
	[0, 0, false],
	[1, 1, false],
	[2, 2, false],
	[4, 4, false],
	[0, 1, true],
	[0, 0, true]
];

describe('numberFormat', () => {
	it('writes the same text as Intl.NumberFormat in English', () => {
		const next = random(7);
		const values = [0, 1, -1, 0.5, 1.005, 2.5, 0.125, 0.0625, 999.9995, 1e6, 1234567.891, 9.995];
		values.push(0.045, 0.555, 0.9995, 99.95, 0.1235, 1e21, 1e-7, 123456789012345680000);
		for (let i = 0; i < 4000; i++) {
			const size = 10 ** Math.floor(next() * 12 - 5);
			const value = (next() - 0.3) * size;
			// Raw values, and values with few decimals, as the data of a chart has them.
			values.push(value, Math.round(value * 100) / 100, Math.round(value * 2000) / 2000);
		}
		for (const locale of ['en-US', 'en', 'en-GB']) {
			for (const [min, max, percent] of CASES) {
				const intl = new Intl.NumberFormat(locale, {
					style: percent ? 'percent' : 'decimal',
					minimumFractionDigits: min,
					maximumFractionDigits: max
				});
				const format = percent ? percentFormat(locale, max) : numberFormat(locale, min, max);
				const wrong = values.filter((value) => format(value) !== intl.format(value));
				expect(
					wrong.slice(0, 5).map((value) => [value, format(value), intl.format(value)])
				).toEqual([]);
			}
		}
	});

	it('writes very small numbers as Intl.NumberFormat does, with as many decimals', () => {
		const next = random(11);
		const values = [1e-4, 1.5e-4, 2.5e-5, 1e-6, 1.05e-6, 9.9995e-6, 1e-7, 5e-7, 1.5e-7, 1e-12];
		values.push(1000.0001, 1000.00015, 0.30000000000000004, 0.0001 + 0.0002, 123456.000001);
		for (let i = 0; i < 4000; i++) {
			const value = (next() - 0.3) * 10 ** -Math.floor(next() * 14);
			values.push(value, Number(value.toPrecision(2)), 1000 + value);
		}
		for (let max = 4; max <= 20; max++) {
			for (const min of [0, max]) {
				const intl = new Intl.NumberFormat('en-US', {
					minimumFractionDigits: min,
					maximumFractionDigits: max
				});
				const format = numberFormat('en-US', min, max);
				const wrong = values.filter((value) => format(value) !== intl.format(value));
				expect(
					wrong.slice(0, 5).map((value) => [max, value, format(value), intl.format(value)])
				).toEqual([]);
			}
		}
	});

	it('writes the special numbers as Intl.NumberFormat does', () => {
		const intl = new Intl.NumberFormat('en-US');
		const format = numberFormat('en-US');
		for (const value of [NaN, Infinity, -Infinity, -0, 1e21, -1e-9]) {
			expect(format(value)).toBe(intl.format(value));
		}
	});

	it('uses the format of the locale for a locale that is not English', () => {
		expect(numberFormat('de-DE')(1234.5)).toBe(new Intl.NumberFormat('de-DE').format(1234.5));
		expect(numberFormat('en-IN')(1234567)).toBe(new Intl.NumberFormat('en-IN').format(1234567));
		expect(numberFormat('ar-EG')(12)).toBe(new Intl.NumberFormat('ar-EG').format(12));
	});

	it('uses the default locale of Intl without a locale', () => {
		expect(numberFormat(undefined)(1234.5)).toBe(new Intl.NumberFormat().format(1234.5));
	});

	it('gives a small share the decimals that it needs', () => {
		const share = shareFormat('en-US', 1);
		const texts = [1, 0.12345, 0.0012, 0.0004, 0.0000123, 1e-14, 5e-17, 0].map(share);
		expect(texts).toEqual([
			'100%',
			'12.3%',
			'0.1%',
			'0.04%',
			'0.001%',
			'0.000000000001%',
			'0%',
			'0%'
		]);
		expect(shareFormat('de-DE', 1)(0.0004)).toBe(
			new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 2 }).format(0.0004)
		);
	});
});
