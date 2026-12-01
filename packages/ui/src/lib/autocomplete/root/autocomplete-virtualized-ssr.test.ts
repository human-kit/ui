// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import AutocompleteVirtualizedTest from './autocomplete-virtualized-test.svelte';

describe('Autocomplete (virtualized) SSR', () => {
	it('renders only a first window of the options on the server', () => {
		const { body } = render(AutocompleteVirtualizedTest);
		const options = body.match(/role="option"/g) ?? [];

		expect(options.length).toBeGreaterThan(0);
		expect(options.length).toBeLessThanOrEqual(20);
		expect(body).toContain('Embryo 0001');
		expect(body).not.toContain('Embryo 2000');
		// The spacer holds the height of the whole list from the first paint.
		expect(body).toContain('data-listbox-spacer');
	});
});
