// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ContentTest from './date-picker-trigger-content-test.svelte';

describe('Date picker trigger name on the server', () => {
	it('renders no default name, because the server cannot see what the content names', () => {
		for (const content of ['text', 'img', 'icon'] as const) {
			const { body } = render(ContentTest, { props: { content } });
			const tag = body.slice(body.indexOf('<button'), body.indexOf('>', body.indexOf('<button')));
			expect(tag, content).not.toContain('aria-label');
		}
	});
});
