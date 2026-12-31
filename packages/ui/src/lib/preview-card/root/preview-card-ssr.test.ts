// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import PreviewCardTest from './preview-card-test.svelte';

describe('PreviewCard SSR', () => {
	it('renders the links, and no card', () => {
		const { body } = render(PreviewCardTest);
		expect(body).toContain('href="#ada"');
		expect(body).toContain('href="#grace"');
		expect(body).toContain('data-state="closed"');
		expect(body).not.toContain('data-preview-card-content');
	});
});
