import { describe, expect, it } from 'vitest';
import {
	formatNumberValue,
	parseNumberInput,
	roundNumberValueToFormat,
	stepNumberValue
} from './number-utils.js';

describe('roundNumberValueToFormat', () => {
	const formatOptions: Intl.NumberFormatOptions = { maximumFractionDigits: 2 };

	it('rounds ties away from zero for both signs', () => {
		expect(roundNumberValueToFormat(0.025, 'en-US', formatOptions)).toBe(0.03);
		expect(roundNumberValueToFormat(-0.025, 'en-US', formatOptions)).toBe(-0.03);
	});

	it('rounds non-tie values to the nearest digit for both signs', () => {
		expect(roundNumberValueToFormat(0.024, 'en-US', formatOptions)).toBe(0.02);
		expect(roundNumberValueToFormat(-0.024, 'en-US', formatOptions)).toBe(-0.02);
		expect(roundNumberValueToFormat(0.026, 'en-US', formatOptions)).toBe(0.03);
		expect(roundNumberValueToFormat(-0.026, 'en-US', formatOptions)).toBe(-0.03);
	});
});

describe('a number with many digits', () => {
	const ether: Intl.NumberFormatOptions = { maximumFractionDigits: 18 };

	it.each(['0.1234567890123456', '0.0000000000001', '1.005', '12345678901234.56'])(
		'reads all of the digits of %s',
		(text) => {
			expect(parseNumberInput(text, 'en-US', ether)).toEqual({
				kind: 'valid',
				value: Number(text)
			});
		}
	);

	it('steps by a very small step', () => {
		const range = { min: undefined, max: undefined };
		expect(stepNumberValue(1e-13, 1, { ...range, step: 1e-13 })).toBe(2e-13);
		expect(stepNumberValue(0.1, 1, { ...range, step: 0.2 })).toBe(0.3);
	});
});

describe('parseNumberInput with percent style and no fraction digits', () => {
	const formatOptions: Intl.NumberFormatOptions = { style: 'percent', maximumFractionDigits: 0 };

	it('reads sub-1 decimals as the fractional percent shorthand', () => {
		expect(parseNumberInput('0.5', 'en-US', formatOptions)).toEqual({ kind: 'valid', value: 5 });
		expect(parseNumberInput('.5', 'en-US', formatOptions)).toEqual({ kind: 'valid', value: 5 });
		expect(parseNumberInput('-0.5', 'en-US', formatOptions)).toEqual({ kind: 'valid', value: -5 });
	});

	it('rounds decimals with an integer part instead of concatenating digits', () => {
		expect(parseNumberInput('12.5', 'en-US', formatOptions)).toEqual({ kind: 'valid', value: 13 });
		expect(parseNumberInput('12.4', 'en-US', formatOptions)).toEqual({ kind: 'valid', value: 12 });
	});
});

describe('parseNumberInput with the text of the format', () => {
	const euro: Intl.NumberFormatOptions = { style: 'currency', currency: 'EUR' };

	it.each<[string, Intl.NumberFormatOptions, number[]]>([
		// A price in Austria has a point between the thousands, and a plain number has a space.
		['de-AT', euro, [1234, -1234567.5]],
		// The symbol of the currency has points.
		['ar-AE', { style: 'currency', currency: 'AED' }, [1234.5, 7]],
		['ar-EG', { style: 'currency', currency: 'EGP' }, [1234.5]],
		['bg-BG', { style: 'currency', currency: 'USD' }, [1234.5]],
		// The word is a different one for some numbers.
		['en-US', { style: 'unit', unit: 'kilometer', unitDisplay: 'long' }, [1, 2]],
		['pl-PL', { style: 'unit', unit: 'minute', unitDisplay: 'long' }, [1, 2, 5, 1.5]],
		['fr-FR', { ...euro, currencyDisplay: 'name' }, [0, 2, 1000000]]
	])('reads in %s the text of %o', (locale, options, values) => {
		for (const value of values) {
			const text = formatNumberValue(value, locale, options);
			expect(parseNumberInput(text, locale, options), text).toEqual({ kind: 'valid', value });
		}
	});

	it('reads the two decimal signs of a locale that has a different one for a price', () => {
		const francs: Intl.NumberFormatOptions = { style: 'currency', currency: 'CHF' };
		for (const text of ['1234.5', '1234,5']) {
			expect(parseNumberInput(text, 'fr-CH', francs)).toEqual({ kind: 'valid', value: 1234.5 });
		}
	});

	it('reads the digits of the numbering system of the format', () => {
		const options = { numberingSystem: 'arab' };
		const text = `${formatNumberValue(12, 'en-US', options)}3`;
		expect(parseNumberInput(text, 'en-US', options)).toEqual({ kind: 'valid', value: 123 });
	});

	it('does not read a compact number without its letter', () => {
		expect(parseNumberInput('1.3K', 'en-US', { notation: 'compact' }).kind).toBe('invalid');
	});
});

describe('parseNumberInput with signs that a keyboard does not have', () => {
	it.each(['\u22125', '\u20135', '\uff0d5', '\uff0d５'])(
		'reads %s as a negative number',
		(text) => {
			expect(parseNumberInput(text, 'en-US', undefined)).toEqual({ kind: 'valid', value: -5 });
		}
	);

	it('reads a full-width decimal point', () => {
		expect(parseNumberInput('５．５', 'ja-JP', undefined)).toEqual({ kind: 'valid', value: 5.5 });
	});

	it.each(['1٣', '1３', '१3'])('reads the digits of %s, which the locale does not use', (text) => {
		expect(parseNumberInput(text, 'en-US', undefined)).toEqual({ kind: 'valid', value: 13 });
	});

	it('does not join the two numbers of a range', () => {
		expect(parseNumberInput('5\u20137', 'en-US', undefined).kind).toBe('invalid');
	});
});
