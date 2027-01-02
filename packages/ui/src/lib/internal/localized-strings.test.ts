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

describe('localize', () => {
	it.each(['a$&b', 'US$$', "$'", '$`', '$1', '{list}'])('writes the value %s as it is', (label) => {
		expect(localize('en', MOVED, { label, list: 'Done' })).toBe(`${label} moved to Done`);
	});

	it.each(['10:00 p. m.', '9 sept.', 'Wait...'])(
		'adds no period after a value that ends with one (%s)',
		(time) => {
			const table: LocalizedTable = { ...MOVED, en: 'It is now at {time}. It stays.' };
			expect(localize('en', table, { time })).toBe(`It is now at ${time} It stays.`);
			expect(localize('en', table, { time: '9:00' })).toBe('It is now at 9:00. It stays.');
		}
	);

	it('leaves a placeholder with no value', () => {
		expect(localize('es-AR', MOVED, { label: 'Ana' })).toBe('Ana movido a {list}');
	});
});
