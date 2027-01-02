// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { fromMarkdown, toMarkdown } from '../markdown.js';
import { toHTML } from '../html.js';
import ComposerTest from './composer-test.svelte';

function getTag(source: string, marker: string) {
	const markerIndex = source.indexOf(marker);
	if (markerIndex === -1) return '';
	const tagStart = source.lastIndexOf('<', markerIndex);
	const tagEnd = source.indexOf('>', markerIndex);
	return source.slice(tagStart, tagEnd + 1);
}

/** The markup inside the content element, without the comments of the renderer. */
function contentOf(body: string) {
	const tag = getTag(body, 'data-testid="content"');
	const start = body.indexOf(tag) + tag.length;
	const end = body.indexOf('</div>', start);
	return body.slice(start, end).replace(/<!--[^>]*-->/g, '');
}

const value = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'Hi ' },
				{ type: 'text', text: 'there', marks: [{ type: 'bold' }] },
				{ type: 'text', text: ' & <you>', marks: [{ type: 'bold' }, { type: 'italic' }] },
				{ type: 'hardBreak' },
				{ type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'A' } }
			]
		},
		{
			type: 'bulletList',
			content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }]
		},
		{ type: 'codeBlock', attrs: { language: 'js' }, content: [{ type: 'text', text: 'a < b' }] }
	]
};

describe('Composer SSR', () => {
	it('renders a labelled textbox with the document in the markup of the editor', () => {
		const { body } = render(ComposerTest, { props: { defaultValue: value, placeholder: 'Write' } });
		const tag = getTag(body, 'data-testid="content"');
		expect(tag).toContain('role="textbox"');
		expect(tag).toContain('aria-multiline="true"');
		expect(tag).toContain('aria-label="Message"');
		expect(tag).toContain('aria-placeholder="Write"');
		expect(tag).toContain('class="ProseMirror"');
		expect(tag).toContain('translate="no"');
		expect(tag).toContain('white-space: pre-wrap');
		// Editable before the editor mounts: the editor keeps the text typed into it.
		expect(tag).toContain('contenteditable="true"');
		expect(tag).not.toContain('data-empty');

		expect(contentOf(body)).toBe(
			'<p>Hi <strong>there<em> &amp; &lt;you&gt;</em></strong><br>' +
				'<img src="https://example.com/a.png" alt="A" contenteditable="false" draggable="true">' +
				// The separator that the editor puts after a non-editable leaf at the end of a block.
				'<img class="ProseMirror-separator" alt="">' +
				'<br class="ProseMirror-trailingBreak"></p>' +
				'<ul><li><p><br class="ProseMirror-trailingBreak"></p></li></ul>' +
				'<pre><code class="language-js">a &lt; b</code></pre>'
		);
	});

	it('renders the placeholder of an empty document', () => {
		const { body } = render(ComposerTest, { props: { placeholder: 'Write "here"' } });
		expect(getTag(body, 'data-testid="content"')).toContain('data-empty="true"');
		expect(contentOf(body)).toBe(
			'<p data-placeholder="Write &quot;here&quot;"><br class="ProseMirror-trailingBreak"></p>'
		);
		expect(getTag(body, 'data-testid="root"')).toContain('data-empty="true"');
	});

	it('renders the toolbar with one tab stop and the state of the selection', () => {
		const { body } = render(ComposerTest, { props: { defaultValue: value } });
		expect(getTag(body, 'data-testid="toolbar"')).toContain('role="toolbar"');
		expect(getTag(body, 'data-testid="toolbar"')).toContain('aria-label="Formatting"');
		expect(getTag(body, 'data-testid="bold"')).toContain('tabindex="0"');
		expect(getTag(body, 'data-testid="italic"')).toContain('tabindex="-1"');
		expect(getTag(body, 'data-testid="bold"')).toContain('aria-pressed="false"');
		expect(getTag(body, 'data-testid="undo"')).toContain('data-disabled="true"');
	});

	it('renders the disabled and read-only states', () => {
		const disabled = render(ComposerTest, { props: { disabled: true } }).body;
		expect(getTag(disabled, 'data-testid="content"')).toContain('aria-disabled="true"');
		expect(getTag(disabled, 'data-testid="root"')).toContain('data-disabled="true"');
		const readonly = render(ComposerTest, { props: { readonly: true } }).body;
		expect(getTag(readonly, 'data-testid="content"')).toContain('aria-readonly="true"');
	});

	it('converts Markdown and HTML on the server', () => {
		const markdown = toMarkdown(value);
		expect(markdown).toContain('**there *& ');
		expect(fromMarkdown('**a** b').content?.[0].content?.[0]).toEqual({
			type: 'text',
			text: 'a',
			marks: [{ type: 'bold' }]
		});
		expect(toHTML(value)).toContain('<pre><code class="language-js">a &lt; b</code></pre>');
		expect(toHTML(value)).not.toContain('ProseMirror-trailingBreak');
	});
});
