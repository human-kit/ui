// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import MentionTest from './mention-test.svelte';
import LayerTest from '../highlight/mention-highlight-server-test.svelte';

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

	const layerOf = (body: string) => body.match(/<div[^>]*data-mention-highlight=""[^>]*>/)![0];

	it.each([
		['input', 'pre;'],
		['textarea', 'pre-wrap;']
	] as const)('shows a layer that matches its %s', (field, whiteSpace) => {
		const { body } = render(LayerTest, { props: { field, matchesField: true } });
		const tag = layerOf(body);
		expect(tag).not.toContain('visibility');
		// What the copy writes with no measure of the field.
		expect(tag).toContain(`white-space: ${whiteSpace}`);
		expect(tag).toContain('overflow: hidden;');
		expect(tag).toContain('border-color: transparent;');

		// With no word from the app, the layer waits for the copy.
		const plain = render(LayerTest, { props: { field, styled: false } }).body;
		expect(layerOf(plain)).toContain('visibility: hidden');
		expect(layerOf(plain)).not.toContain('white-space');
	});

	it.each(['input', 'textarea'] as const)(
		'has the tokens of a layer that comes before its %s',
		(field) => {
			for (const shows of [{ matchesField: true }, { syncStyles: false }]) {
				const { body } = render(LayerTest, { props: { field, order: 'before', ...shows } });
				expect(body.match(/data-mention-token=""/g)).toHaveLength(3);
				// One of each part: the first render is dropped whole.
				expect(body.match(/data-mention-highlight=""/g)).toHaveLength(1);
				expect(body.match(/data-mention-field=""/g)).toHaveLength(1);
			}
		}
	);
});
