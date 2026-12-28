import { describe, expect, it } from 'vitest';
import { cleanPastedHTML } from './core/clean-html.js';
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

describe('toHTML with text from a person that is not trusted', () => {
	const HOLE = '\u0000hole\u0000';
	const text = '" onmouseover="window.hit = 1" x="';

	it.each([
		['title', { href: 'https://example.com', title: HOLE }],
		['href', { href: `https://example.com/${HOLE}`, title: null }]
	])('keeps the text of a link out of its tag (%s)', (_name, attrs) => {
		const html = toHTML({
			type: 'doc',
			content: [
				{
					type: 'paragraph',
					content: [{ type: 'text', text, marks: [{ type: 'link', attrs }] }]
				}
			]
		});
		const template = document.createElement('template');
		template.innerHTML = html;
		const link = template.content.querySelector('a');
		expect(link?.hasAttribute('onmouseover')).toBe(false);
		expect(link?.textContent).toBe(text);
	});
});

describe('fromHTML with a paste that opens and does not close', () => {
	it.each(['<!--', '<style ', '<!--[if ', '<a:', '<![if ', '<!--[if !supportLists]-->'])(
		'reads many %s in a time that grows with the length',
		(part) => {
			const start = performance.now();
			cleanPastedHTML(part.repeat(200_000 / part.length));
			expect(performance.now() - start).toBeLessThan(1500);
		}
	);

	it('removes the blocks that close and keeps the text around them', () => {
		expect(
			cleanPastedHTML(
				'a<!-- x -->b<style>p{}</style >c<o:p>d</o:p><![if !supportLists]>1.<![endif]>e<!-- f'
			)
		).toBe('abcde<!-- f');
	});
});
