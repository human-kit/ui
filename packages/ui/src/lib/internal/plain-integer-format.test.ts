import { describe, expect, it } from 'vitest';
import { formatPlainInteger } from './plain-integer-format.js';

const LOCALES = [
	undefined,
	'en-US',
	'es-CO',
	'de',
	'fr-CA',
	'sv',
	'zh-Hans-CN',
	'sr-Cyrl',
	'ar-EG',
	'fa',
	'bn',
	'az-Arab',
	'en-u-nu-arab',
	'hi-IN',
	// Every language that the shortcut accepts.
	...(
		'af bg bs ca cs cy da de el en es et eu fi fil fr ga gl he hr hu hy id is it ja ka kk ko lt lv ' +
		'mk nb nl nn no pl pt ro ru sk sl sq sr sv sw th tr uk vi zh'
	).split(' ')
];

describe('formatPlainInteger', () => {
	it('gives what the formatter of the locale gives, or nothing', () => {
		for (const locale of LOCALES) {
			const formatter = new Intl.NumberFormat(locale);
			for (const value of [0, 1, 7, 50, 100, 999]) {
				const plain = formatPlainInteger(value, locale);
				if (plain !== undefined) expect(plain, `${locale} ${value}`).toBe(formatter.format(value));
			}
		}
	});

	it('answers for whole numbers below 1000 in a locale that writes Latin digits', () => {
		expect(formatPlainInteger(50, 'en-US')).toBe('50');
		expect(formatPlainInteger(0, 'es-CO')).toBe('0');
	});

	it('leaves to the formatter what it cannot tell', () => {
		expect(formatPlainInteger(1000, 'en-US')).toBeUndefined();
		expect(formatPlainInteger(2.5, 'en-US')).toBeUndefined();
		expect(formatPlainInteger(-1, 'sv')).toBeUndefined();
		expect(formatPlainInteger(-0, 'en-US')).toBeUndefined();
		expect(formatPlainInteger(50, 'ar-EG')).toBeUndefined();
		expect(formatPlainInteger(50, 'en-u-nu-arab')).toBeUndefined();
		expect(formatPlainInteger(50, 'az-Arab')).toBeUndefined();
		expect(formatPlainInteger(50, 'not a locale')).toBeUndefined();
	});
});
