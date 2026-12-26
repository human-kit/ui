// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import AutocompleteTest from './autocomplete-test.svelte';

describe('Autocomplete SSR', () => {
	it('highlights the first enabled item', () => {
		const { body } = render(AutocompleteTest, { props: { disabledKeys: ['apple'] } });
		const focused = body.match(/<[^>]*data-focused="true"[^>]*>/g) ?? [];
		expect(focused).toHaveLength(1);
		expect(focused[0]).toContain('data-item-id="banana"');
	});

	it('highlights nothing without autoHighlight', () => {
		const { body } = render(AutocompleteTest, { props: { autoHighlight: false } });
		expect(body).not.toContain('data-focused="true"');
	});

	it('does not announce an empty list before the items render', () => {
		const { body } = render(AutocompleteTest);
		expect(body).not.toContain('No results');
	});
});
