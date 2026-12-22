// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import DatePickerLocaleTest from './date-picker-locale-test.svelte';
import { buildDatePickerSegments } from './date-utils.js';

function segmentTexts(body: string): string[] {
	return Array.from(body.matchAll(/data-type="(?:day|month|year)"[^>]*>\s*([^<]*?)\s*</g)).map(
		(match) => match[1]
	);
}

describe('DatePicker SSR', () => {
	it('writes the localized placeholders in the server markup', () => {
		const { body } = render(DatePickerLocaleTest, { props: { locale: 'es-CO' } });
		expect(segmentTexts(body)).toEqual(['dd', 'mm', 'aaaa']);
	});

	it('gives the same letters on the server and on the client for the same locale', () => {
		for (const locale of ['es-CO', 'fr', 'de', 'ja', 'xx']) {
			const { body } = render(DatePickerLocaleTest, { props: { locale } });
			const expected = buildDatePickerSegments(locale)
				.filter((part) => part.type !== 'literal')
				.map((part) => part.text);
			expect(segmentTexts(body)).toEqual(expected);
		}
	});
});
