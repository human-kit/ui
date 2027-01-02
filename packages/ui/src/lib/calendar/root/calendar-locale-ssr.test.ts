import { expect, it } from 'vitest';
import { render } from 'svelte/server';
import CalendarRootTest from './calendar-root-test.svelte';
import LocaleProviderTest from '../../locale-provider/locale-provider-test.svelte';

// A server can give the first part of `Accept-Language` to the provider, and `*` is a usual value.
it.each(['*', 'en;q=0.9', 'en_US', ''])('renders a calendar with the locale "%s"', (locale) => {
	const { body } = render(CalendarRootTest, { props: { locale, defaultValue: '2026-02-10' } });
	expect(body).toContain('2026-02-28');
});

it('keeps a locale that is valid', () => {
	expect(render(LocaleProviderTest, { props: { locale: 'es-ES' } }).body).toContain('febrero');
});
