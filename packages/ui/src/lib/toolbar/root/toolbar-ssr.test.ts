// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ToolbarTest from './toolbar-test.svelte';

describe('Toolbar SSR', () => {
	it('renders the role, the orientation and the state of each part', () => {
		const { body } = render(ToolbarTest, {
			props: { orientation: 'vertical', groupDisabled: true }
		});
		const tagOf = (marker: string) => {
			const at = body.indexOf(marker);
			return body.slice(body.lastIndexOf('<', at), body.indexOf('>', at) + 1);
		};
		const toolbar = tagOf('data-testid="toolbar"');
		expect(toolbar).toContain('role="toolbar"');
		expect(toolbar).toContain('aria-orientation="vertical"');
		expect(toolbar).toContain('aria-label="Formatting"');
		const group = tagOf('aria-label="History"');
		expect(group).toContain('role="group"');
		expect(group).toContain('aria-disabled="true"');
		const separator = tagOf('data-testid="separator"');
		expect(separator).toContain('role="separator"');
		expect(separator).toContain('data-orientation="horizontal"');
	});
});
