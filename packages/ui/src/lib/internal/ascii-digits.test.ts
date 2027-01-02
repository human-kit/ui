import { describe, expect, it } from 'vitest';
import { toAsciiDigits } from './ascii-digits.js';

describe('toAsciiDigits', () => {
	it('reads the ten digits of each numbering system of the browser', () => {
		for (const numberingSystem of Intl.supportedValuesOf('numberingSystem')) {
			const text = new Intl.NumberFormat('en', { numberingSystem, useGrouping: false }).format(
				1234567890
			);
			// The digits of `hanidec` are letters.
			if (!/^\p{Nd}+$/u.test(text)) continue;
			expect(toAsciiDigits(text), numberingSystem).toBe('1234567890');
		}
	});

	it('keeps each other character', () => {
		expect(toAsciiDigits('a-９ Ⅷ²一')).toBe('a-9 Ⅷ²一');
	});
});
