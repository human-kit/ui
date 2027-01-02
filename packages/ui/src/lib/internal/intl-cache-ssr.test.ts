import { describe, expect, it } from 'vitest';
import { getNumberFormat } from './intl-cache.js';

// A server gets the locale from the request, and the module lives as long as the server.
describe('the shared formatters', () => {
	const PERCENT: Intl.NumberFormatOptions = Object.freeze({ style: 'percent' });

	it('shares one for a locale', () => {
		expect(getNumberFormat('en', PERCENT)).toBe(getNumberFormat('en', PERCENT));
		expect(getNumberFormat('en', PERCENT).format(0.5)).toBe('50%');
	});

	it.each([
		['options of a component', PERCENT],
		['other options', { style: 'percent' } as const]
	])('does not keep one for each locale that came, with %s', (_, options) => {
		const first = getNumberFormat('en-x-first', options);
		for (let index = 0; index < 600; index++) getNumberFormat(`en-x-${index}`, options);
		expect(getNumberFormat('en-x-first', options)).not.toBe(first);
	});
});
