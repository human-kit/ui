import { describe, expect, it } from 'vitest';
import { localize } from './localized-strings.js';

const table = {
	en: '{item} is now at {time}. It stays.',
	es: '',
	pt: '',
	fr: '',
	de: '',
	it: ''
};

describe('localize', () => {
	it('puts a value as it is written, also with the signs of a replacement', () => {
		expect(localize('en', table, { item: "Win $$$ $& $' now", time: 9 })).toBe(
			"Win $$$ $& $' now is now at 9. It stays."
		);
	});

	it.each(['10:00 p. m.', '9 sept.', 'Wait...'])(
		'adds no period after a value that ends with one (%s)',
		(time) => {
			expect(localize('en', table, { item: 'A', time })).toBe(`A is now at ${time} It stays.`);
		}
	);
});
