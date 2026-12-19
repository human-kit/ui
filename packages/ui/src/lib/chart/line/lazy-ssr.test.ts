// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import LazyTest from './lazy-test.svelte';

describe('Chart: a long line with hidden points, SSR', () => {
	it.each(['line', 'area'] as const)('makes the path and the tab stop of a %s', (mark) => {
		const { body } = render(LazyTest, { props: { mark } });

		expect(body.match(/data-point=""/g)).toHaveLength(1);
		expect(body.match(/tabindex="0"/g)).toHaveLength(1);
		expect(body).toContain('aria-label="0, A, 0"');
		expect(body).toMatch(/<path d="M[\d.,]+L/);
	});
});
