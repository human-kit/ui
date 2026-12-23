// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import MentionTest from './mention-test.svelte';

describe('Mention SSR', () => {
	it('renders the field with the plain text of the value, and no popup', () => {
		const { body } = render(MentionTest, {
			props: {
				defaultValue: 'Hi @[Ana Gómez](user:1) & #[design](topic:1)',
				highlight: true,
				name: 'msg'
			}
		});
		expect(body).toContain('data-mention-field');
		expect(body).toContain('aria-autocomplete="list"');
		expect(body).toContain('Hi @Ana Gómez &amp; #design');
		expect(body).not.toContain('role="combobox"');
		expect(body).not.toContain('data-mention-popup');
		expect(body).not.toContain('role="listbox"');
		// The hidden input holds the value with the markup.
		expect(body).toContain('name="msg"');
		expect(body).toContain('value="Hi @[Ana Gómez](user:1) &amp; #[design](topic:1)"');
		// The highlight layer has the tokens from the first paint.
		expect(body).toContain('<span data-mention-token="" data-trigger="@">@Ana Gómez</span>');
	});

	it('renders an input field', () => {
		const { body } = render(MentionTest, { props: { field: 'input', defaultValue: '@[A](1)' } });
		expect(body).toMatch(/<input[^>]*data-mention-field/);
		expect(body).toContain('value="@A"');
	});

	it('hides the highlight layer until it has the styles of the field', () => {
		const { body } = render(MentionTest, { props: { defaultValue: 'Hi', highlight: true } });
		expect(body).toMatch(/data-mention-highlight=""[^>]*visibility: hidden/);
	});
});
