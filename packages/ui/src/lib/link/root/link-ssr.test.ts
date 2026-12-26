// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import LinkTest from './link-test.svelte';

const anchor = (props: Record<string, unknown>) =>
	/<a[^>]*>/.exec(render(LinkTest, { props }).body)?.[0] ?? '';

describe('Link SSR', () => {
	it('renders an anchor that works before hydration', () => {
		const html = anchor({ current: true, 'data-sveltekit-reload': true });
		expect(html).toContain('href="#target"');
		expect(html).toContain('aria-current="page"');
		expect(html).toContain('data-sveltekit-reload="true"');
		expect(html).not.toContain('role=');
	});

	it('renders an external and a disabled link', () => {
		expect(anchor({ external: true })).toContain('target="_blank"');
		const disabled = anchor({ disabled: true });
		expect(disabled).not.toContain('href');
		expect(disabled).toContain('role="link"');
		expect(disabled).toContain('aria-disabled="true"');
	});
});
