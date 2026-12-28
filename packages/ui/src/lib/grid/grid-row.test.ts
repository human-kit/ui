import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TableTest from './grid-test.svelte';

describe('Grid.Row', () => {
	it('reflects selection state through data attributes', async () => {
		render(TableTest, { initialSelectedKeys: ['danilo'] });
		expect(
			document.querySelector('[data-grid-body] [role="row"]')?.getAttribute('data-selected')
		).toBe('true');
	});
});
