// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import Fixture from './tags-input-test.svelte';
import Suggestions from './tags-input-suggestions-test.svelte';

describe('TagsInput on the server', () => {
	it('renders the tags, the name of the field and the values for the form', () => {
		const { body } = render(Fixture, {
			props: { root: { defaultValue: ['a', 'b'], name: 'tags', id: 'topics' } }
		});
		expect(body).toContain('role="list"');
		expect(body.match(/role="listitem"/g)).toHaveLength(2);
		expect(body).toContain('for="topics-input"');
		expect(body).toContain('id="topics-input"');
		expect(body.match(/type="hidden"/g)).toHaveLength(2);
		expect(body).toContain('aria-label="Remove a"');
	});

	it('renders no list while there is no tag', () => {
		const { body } = render(Fixture, { props: { root: { required: true } } });
		expect(body).not.toContain('role="list"');
		expect(body).toMatch(/<input[^>]* required/);
	});

	it('renders the input of a ComboBox in its place', () => {
		const { body } = render(Suggestions, { props: {} });
		expect(body.match(/data-tags-input-input/g)).toHaveLength(1);
		expect(body).toContain('role="combobox"');
	});
});
