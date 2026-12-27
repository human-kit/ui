// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import ComposerMentionTest from './composer-mention-test.svelte';

const value = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'Hi ' },
				{
					type: 'mention',
					attrs: { trigger: '@', id: 'user:1', label: 'Ana <Gómez>', data: { team: 'a&b' } }
				},
				{ type: 'text', text: ' see ' },
				{ type: 'mention', attrs: { trigger: '#', id: 'topic:1', label: 'design', data: null } }
			]
		}
	]
};

function contentTag(body: string) {
	const at = body.indexOf('data-testid="content"');
	return body.slice(body.lastIndexOf('<', at), body.indexOf('>', at) + 1);
}

describe('Composer.Mention SSR', () => {
	it('writes each chip in the markup of the editor', () => {
		const { body } = render(ComposerMentionTest, { props: { defaultValue: value } });
		expect(body).toContain(
			'<span data-mention-token="" data-trigger="@" data-id="user:1" data-label="Ana &lt;Gómez&gt;" data-mention-data="{&quot;team&quot;:&quot;a&amp;b&quot;}" contenteditable="false">@Ana &lt;Gómez&gt;</span>'
		);
		expect(body).toContain(
			'<span data-mention-token="" data-trigger="#" data-id="topic:1" data-label="design" contenteditable="false">#design</span>'
		);
	});

	it('writes a closed textbox that completes from a list', () => {
		const { body } = render(ComposerMentionTest, { props: { defaultValue: value } });
		const tag = contentTag(body);
		expect(tag).toContain('role="textbox"');
		expect(tag).toContain('aria-autocomplete="list"');
		expect(tag).not.toContain('aria-controls');
		expect(tag).not.toContain('aria-activedescendant');
		expect(tag).not.toContain('aria-haspopup');
		expect(body).not.toContain('data-mention-popup');
	});

	it('writes the same text for a custom chip', () => {
		const { body } = render(ComposerMentionTest, {
			props: { defaultValue: value, customChip: true }
		});
		expect(body).toContain('contenteditable="false">#design</span>');
	});
});
