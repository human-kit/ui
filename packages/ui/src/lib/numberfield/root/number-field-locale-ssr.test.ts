import { expect, it } from 'vitest';
import { render } from 'svelte/server';
import NumberFieldTest from '../number-field-test.svelte';

// A server can give the first part of `Accept-Language` to the provider, and `*` is a usual value.
it.each(['*', 'en;q=0.9', 'en_US', ''])('renders a number with the locale "%s"', (locale) => {
	const { body } = render(NumberFieldTest, { props: { locale, defaultValue: 12 } });
	expect(body).toContain('value="12"');
});

it('keeps a locale that is valid', () => {
	const { body } = render(NumberFieldTest, { props: { locale: 'de-DE', defaultValue: 1234.5 } });
	expect(body).toContain('value="1.234,5"');
});
