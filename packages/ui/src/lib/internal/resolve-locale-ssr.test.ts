import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import DatePickerLocaleTest from '../datepicker/root/date-picker-locale-test.svelte';
import DateRangePickerLocaleTest from '../daterangepicker/root/date-range-picker-locale-test.svelte';
import TimePickerLocaleTest from '../timepicker/root/time-picker-locale-test.svelte';
import { getSystemLocale, resolveLocale } from './intl-cache.js';

// A server can give the first part of `Accept-Language` to the provider. Many clients that are not a
// browser send `*`, and a client can send any text.
const BAD_TAGS = ['*', 'en;q=0.9', 'en_US', ''];

describe('a locale that is not a valid tag, on the server', () => {
	it.each(BAD_TAGS)('renders the pickers with the locale "%s"', (locale) => {
		for (const component of [DatePickerLocaleTest, DateRangePickerLocaleTest]) {
			expect(render(component, { props: { locale } }).body).toContain('spinbutton');
		}
		expect(render(TimePickerLocaleTest, { props: { locale } }).body).toContain('spinbutton');
	});

	it('gives the locale of the runtime for a bad tag, and keeps a valid one as it is', () => {
		for (const locale of [...BAD_TAGS, undefined]) {
			expect(resolveLocale(locale)).toBe(getSystemLocale());
		}
		for (const locale of ['es-CO', 'ar-SA-u-nu-latn', 'xx'])
			expect(resolveLocale(locale)).toBe(locale);
	});
});
