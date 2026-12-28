import { describe, expect, it } from 'vitest';
import { localize, type LocalizedTable } from './localized-strings.js';

const MOVED: LocalizedTable = {
	en: '{label} moved to {list}',
	es: '{label} movido a {list}',
	pt: '',
	fr: '',
	de: '',
	it: ''
};

const NOW_AT: LocalizedTable = {
	en: '{item} is now at {time}. It stays.',
	es: '',
	pt: '',
	fr: '',
	de: '',
	it: ''
};

describe('localize', () => {
	it.each(['a$&b', 'US$$', "$'", '$`', '$1', '{list}'])('writes the value %s as it is', (label) => {
		expect(localize('en', MOVED, { label, list: 'Done' })).toBe(`${label} moved to Done`);
	});

	it('leaves a placeholder with no value', () => {
		expect(localize('es-AR', MOVED, { label: 'Ana' })).toBe('Ana movido a {list}');
	});

	it('puts a value as it is written, also with the signs of a replacement', () => {
		expect(localize('en', NOW_AT, { item: "Win $$$ $& $' now", time: 9 })).toBe(
			"Win $$$ $& $' now is now at 9. It stays."
		);
	});

	it.each(['10:00 p. m.', '9 sept.', 'Wait...'])(
		'adds no period after a value that ends with one (%s)',
		(time) => {
			expect(localize('en', NOW_AT, { item: 'A', time })).toBe(`A is now at ${time} It stays.`);
		}
	);
});
