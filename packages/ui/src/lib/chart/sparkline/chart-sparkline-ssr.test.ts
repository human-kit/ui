// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Sparkline from './chart-sparkline.svelte';

describe('Sparkline SSR', () => {
	it('makes the paths, the name and the data attributes on the server', () => {
		const { body } = render(Sparkline<number>, {
			props: { values: [1, 5, 2], name: 'Sales', markers: ['max'] }
		});

		expect(body).toContain('aria-label="Sales: First 1, last 2, minimum 1, maximum 5, trend up"');
		expect(body).toContain('data-series="Sales"');
		expect(body).toContain('d="M0,100L50,0L100,75"');
		expect(body).toContain('stroke="currentColor"');
		expect(body).toContain('data-marker="max"');
		expect(body).not.toContain('tabindex');
	});
});
