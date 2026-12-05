import { describe, expect, it } from 'vitest';
import { formatPlainPercent } from './progress-utils.js';

const LOCALES = [
	undefined,
	'en',
	'en-US',
	'en-GB',
	'en-IN',
	'en-DE',
	'en-SE',
	'en-150',
	'en-u-nu-arab',
	'en-Latn-US',
	'de',
	'fr',
	'es-CO',
	'tr',
	'eu',
	'sv',
	'ar-EG',
	'fa',
	'ja-JP',
	'zh-Hant-TW',
	'pt-BR',
	'pt-PT',
	'not a locale',
	'en-us',
	'EN-GB',
	'en-US-posix',
	'zh-hans',
	...'en he id it ja ko nl pl pt th vi zh'.split(' ')
];

describe('formatPlainPercent', () => {
	it('gives what the percent formatter of the locale gives, or nothing', () => {
		for (const locale of LOCALES) {
			let formatter: Intl.NumberFormat;
			try {
				formatter = new Intl.NumberFormat(locale, { style: 'percent' });
			} catch {
				expect(formatPlainPercent(31, locale)).toBeUndefined();
				continue;
			}
			for (let percent = 0; percent <= 100; percent++) {
				const plain = formatPlainPercent(percent, locale);
				if (plain !== undefined)
					expect(plain, `${locale} ${percent}`).toBe(formatter.format(percent / 100));
			}
		}
	});

	it('answers the common locales without a formatter', () => {
		expect(formatPlainPercent(31, 'en-US')).toBe('31%');
		expect(formatPlainPercent(100, 'ja')).toBe('100%');
		expect(formatPlainPercent(0, 'pt-BR')).toBe('0%');
	});

	it('leaves the rest to the formatter', () => {
		expect(formatPlainPercent(31.5, 'en-US')).toBeUndefined();
		expect(formatPlainPercent(31, 'de')).toBeUndefined();
		expect(formatPlainPercent(31, 'en-DE')).toBeUndefined();
		expect(formatPlainPercent(31, 'tr')).toBeUndefined();
		expect(formatPlainPercent(31, 'en-u-nu-arab')).toBeUndefined();
		expect(formatPlainPercent(31, 'ar-EG')).toBeUndefined();
		expect(formatPlainPercent(31, 'not a locale')).toBeUndefined();
	});
});
