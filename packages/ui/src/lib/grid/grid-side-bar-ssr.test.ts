// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Sided from './grid-side-bar-test.svelte';

describe('Grid side bar and status bar SSR', () => {
	it('renders the tabs, the panel of the application and the number of rows on the server', () => {
		const { body } = render(Sided, { props: { saved: { open: 'notes' } } });
		for (const id of ['columns', 'filters', 'groups', 'pivot', 'chart', 'notes'])
			expect(body).toContain(`data-panel="${id}"`);
		expect(body).toContain('Notes of the application.');
		expect(body).toMatch(/data-stat="rows"[\s\S]*12/);
	});
});
