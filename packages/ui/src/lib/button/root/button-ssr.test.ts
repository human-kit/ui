// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ButtonTest from './button-test.svelte';
import ButtonBindTest from './button-bind-test.svelte';

function getButtonTag(source: string) {
	const markerIndex = source.indexOf('data-button-root="true"');
	const tagStart = source.lastIndexOf('<', markerIndex);
	const tagEnd = source.indexOf('>', markerIndex);

	if (markerIndex === -1 || tagStart === -1 || tagEnd === -1) return '';
	return source.slice(tagStart, tagEnd + 1);
}

describe('Button SSR', () => {
	it('renders its attributes and the attributes it does not name, and no prop of its own', () => {
		const { body } = render(ButtonTest, { props: { pending: true } });
		const button = getButtonTag(body);

		expect(button).toContain('type="button"');
		expect(button).toContain('aria-label="Save"');
		expect(button).toContain('class="inline-flex items-center"');
		expect(button).toContain('aria-busy="true"');
		expect(button).toContain('data-pending="true"');
		expect(button).not.toContain(' pending=');
		expect(button).not.toContain('children');
		expect(button).not.toContain('$$');
	});

	it('renders a bound button without the binding as an attribute', () => {
		const { body } = render(ButtonBindTest);
		const button = getButtonTag(body);

		expect(button).toContain('aria-label="Bound"');
		expect(button).not.toContain('element');
	});
});
