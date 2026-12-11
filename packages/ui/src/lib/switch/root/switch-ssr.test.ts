// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import SwitchTest from './switch-test.svelte';
import SwitchControlledTest from './switch-controlled-test.svelte';

function tagOf(source: string, marker: string) {
	const markerIndex = source.indexOf(marker);
	const tagStart = source.lastIndexOf('<', markerIndex);
	const tagEnd = source.indexOf('>', markerIndex);
	if (markerIndex === -1 || tagStart === -1 || tagEnd === -1) return '';
	return source.slice(tagStart, tagEnd + 1);
}

describe('Switch SSR', () => {
	it('renders the checked state, the hidden input and the thumb before hydration', () => {
		const { body } = render(SwitchTest, {
			props: { id: 'digest', name: 'digest', defaultChecked: true, required: true }
		});
		const root = tagOf(body, 'data-switch-root="true"');
		const input = tagOf(body, 'data-switch-input="true"');
		const thumb = tagOf(body, 'data-switch-thumb="true"');

		expect(root).toContain('role="switch"');
		expect(root).toContain('id="digest-root"');
		expect(root).toContain('aria-checked="true"');
		expect(root).toContain('aria-required="true"');
		expect(root).toContain('tabindex="0"');
		expect(root).toContain('aria-label="Enable notifications"');
		expect(root).toContain('class="inline-flex h-6 w-10 items-center"');
		expect(root).toContain('style="position:relative"');
		expect(root).not.toContain('data-unchecked');
		expect(input).toContain('id="digest"');
		expect(input).toContain('name="digest"');
		expect(input).toContain('value="enabled"');
		expect(input).toContain('checked');
		expect(input).toContain('required');
		expect(input).toContain('tabindex="-1"');
		expect(thumb).toContain('data-checked="true"');
		expect(thumb).toContain('aria-hidden="true"');
	});

	it('renders the unchecked and disabled state', () => {
		const { body } = render(SwitchTest, { props: { disabled: true } });
		const root = tagOf(body, 'data-switch-root="true"');

		expect(root).toContain('aria-checked="false"');
		expect(root).toContain('data-unchecked="true"');
		expect(root).toContain('data-disabled="true"');
		expect(root).not.toContain('tabindex');
	});

	it('renders a checked state that the parent passes', () => {
		const bound = render(SwitchTest, { props: { checked: true } });
		expect(tagOf(bound.body, 'data-switch-root="true"')).toContain('aria-checked="true"');
		const controlled = render(SwitchControlledTest);
		expect(tagOf(controlled.body, 'data-switch-root="true"')).toContain('aria-checked="false"');
	});
});
