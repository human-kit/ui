import { describe, expect, it } from 'vitest';
import { createComposerSchema, mentionNodeSpec } from './core/schema.js';
import { fromHTML, toHTML } from './html.js';

const value = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'Hi ' },
				{
					type: 'text',
					text: 'docs',
					marks: [
						{ type: 'link', attrs: { href: 'https://example.com', title: null } },
						{ type: 'bold' }
					]
				},
				{ type: 'hardBreak' },
				{ type: 'text', text: 'x', marks: [{ type: 'strike' }] },
				{ type: 'text', text: 'y', marks: [{ type: 'code' }] }
			]
		},
		{
			type: 'orderedList',
			attrs: { order: 2 },
			content: [
				{
					type: 'listItem',
					content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }]
				}
			]
		},
		{
			type: 'blockquote',
			content: [
				{
					type: 'paragraph',
					content: [
						{ type: 'image', attrs: { src: 'https://example.com/a.png', alt: null, title: 'T' } }
					]
				}
			]
		},
		{ type: 'codeBlock', attrs: { language: null }, content: [{ type: 'text', text: 'code' }] }
	]
};

describe('toHTML and fromHTML', () => {
	it('writes the HTML of the schema', () => {
		expect(toHTML(value)).toBe(
			'<p>Hi <a href="https://example.com" rel="noopener noreferrer nofollow"><strong>docs</strong></a><br><s>x</s><code>y</code></p>' +
				'<ol start="2"><li><p>a</p></li></ol>' +
				'<blockquote><p><img src="https://example.com/a.png" title="T"></p></blockquote>' +
				'<pre><code>code</code></pre>'
		);
	});

	it('reads its own HTML back', () => {
		expect(fromHTML(toHTML(value))).toEqual(value);
	});

	it('drops unsafe URLs when it writes', () => {
		const html = toHTML({
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [
						{
							type: 'text',
							text: 'x',
							marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]
						},
						{ type: 'image', attrs: { src: 'javascript:alert(1)' } }
					]
				}
			]
		});
		expect(html).toBe('<p><a rel="noopener noreferrer nofollow">x</a><img></p>');
	});

	it('keeps only what the schema knows when it reads', () => {
		const value = fromHTML(
			'<style>p{}</style><p style="color:red" onclick="x()">a<script>alert(1)</script><span class="c">b</span></p>'
		);
		expect(value).toEqual({
			type: 'doc',
			content: [{ type: 'paragraph', content: [{ type: 'text', text: 'ab' }] }]
		});
	});

	it('uses a custom schema and a given document', () => {
		const schema = createComposerSchema({
			nodes: { mention: mentionNodeSpec },
			exclude: ['image']
		});
		const html =
			'<p>Hi <span data-mention-token="" data-id="7" data-label="Ada" data-trigger="@">@Ada</span><img src="https://example.com/a.png"></p>';
		const value = fromHTML(html, {
			schema,
			document: document.implementation.createHTMLDocument('')
		});
		expect(value.content?.[0].content).toEqual([
			{ type: 'text', text: 'Hi ' },
			{ type: 'mention', attrs: { trigger: '@', id: '7', label: 'Ada', data: null } }
		]);
		expect(toHTML(value, { schema })).toBe(
			'<p>Hi <span data-mention-token="" data-trigger="@" data-id="7" data-label="Ada">@Ada</span></p>'
		);
	});

	it('writes and reads a mention chip, with its data', () => {
		const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
		const value = {
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [
						{ type: 'text', text: 'Ask ' },
						{
							type: 'mention',
							attrs: { trigger: '@', id: 'user:42', label: 'Ana "A" <G>', data: { role: 'a&b' } }
						},
						{ type: 'text', text: ' about ', marks: [{ type: 'bold' }] },
						{
							type: 'mention',
							attrs: { trigger: '#', id: 'topic:1', label: 'design', data: null },
							marks: [{ type: 'bold' }]
						}
					]
				}
			]
		};
		const html = toHTML(value, { schema });
		expect(html).toBe(
			'<p>Ask <span data-mention-token="" data-trigger="@" data-id="user:42" data-label="Ana &quot;A&quot; &lt;G&gt;" data-mention-data="{&quot;role&quot;:&quot;a&amp;b&quot;}">@Ana "A" &lt;G&gt;</span>' +
				'<strong> about <span data-mention-token="" data-trigger="#" data-id="topic:1" data-label="design">#design</span></strong></p>'
		);
		expect(fromHTML(html, { schema })).toEqual(value);
	});

	it('reads the label of a chip from its text when it has no label attribute', () => {
		const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });
		const value = fromHTML(
			'<p><span data-mention-token data-trigger="#" data-id="1" data-mention-data="{bad">#ops</span><span data-mention-token>@x</span></p>',
			{ schema }
		);
		expect(value.content?.[0].content).toEqual([
			{ type: 'mention', attrs: { trigger: '#', id: '1', label: 'ops', data: null } },
			{ type: 'text', text: '@x' }
		]);
	});
});
