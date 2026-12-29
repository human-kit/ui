// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import FluidTest from './fluid-test.svelte';

describe('Chart.Plot SSR', () => {
	it('fills the container before the first measure, and gives CSS the default width', () => {
		const { body } = render(FluidTest);
		// Without a `viewBox`, the text keeps its size in each box.
		expect(body).toMatch(/<svg[^>]* width="100%" height="300" data-fluid="stretch"/);
		expect(body).toContain('--hk-chart-width: 320px');
	});
});
