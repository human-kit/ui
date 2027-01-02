import { describe, expect, it } from 'vitest';
import { getDefaultComposerSchema } from './core/schema.js';
import { fromMarkdown, toMarkdown, type MarkdownNode } from './markdown.js';

const p = (...content: MarkdownNode[]): MarkdownNode => ({ type: 'paragraph', content });
const t = (
	text: string,
	...marks: (string | { type: string; attrs?: Record<string, unknown> })[]
) => {
	const node: MarkdownNode = { type: 'text', text };
	if (marks.length)
		node.marks = marks.map((mark) => (typeof mark === 'string' ? { type: mark } : mark));
	return node;
};
const link = { type: 'link', attrs: { href: '/b', title: null } };
const doc = (...content: MarkdownNode[]): MarkdownNode => ({ type: 'doc', content });
const item = (...content: MarkdownNode[]): MarkdownNode => ({ type: 'listItem', content });

/** A value is valid when the schema reads it with no error. */
function valid(value: MarkdownNode) {
	getDefaultComposerSchema().nodeFromJSON(value).check();
	return value;
}

describe('toMarkdown and fromMarkdown', () => {
	const cases: [string, MarkdownNode, string][] = [
		['a paragraph', doc(p(t('Hello'))), 'Hello'],
		['two paragraphs', doc(p(t('One')), p(t('Two'))), 'One\n\nTwo'],
		['bold', doc(p(t('a '), t('b', 'bold'))), 'a **b**'],
		['italic', doc(p(t('i', 'italic'))), '*i*'],
		['bold and italic', doc(p(t('x', 'bold', 'italic'))), '***x***'],
		[
			'nested marks',
			doc(p(t('a ', 'bold'), t('b', 'bold', 'italic'), t(' c', 'bold'))),
			'**a *b* c**'
		],
		['strike', doc(p(t('gone', 'strike'))), '~~gone~~'],
		['inline code', doc(p(t('a', 'code'))), '`a`'],
		['code with a backtick', doc(p(t('a`b', 'code'))), '``a`b``'],
		[
			'a link',
			doc(p(t('docs', { type: 'link', attrs: { href: 'https://example.com', title: null } }))),
			'[docs](https://example.com)'
		],
		[
			'a link with a title and bold text',
			doc(
				p(t('x', { type: 'link', attrs: { href: 'https://example.com/a b', title: 'T' } }, 'bold'))
			),
			'[**x**](<https://example.com/a b> "T")'
		],
		[
			'an image',
			doc(
				p({ type: 'image', attrs: { src: 'https://example.com/a.png', alt: 'A cat', title: null } })
			),
			'![A cat](https://example.com/a.png)'
		],
		['a hard break', doc(p(t('a'), { type: 'hardBreak' }, t('b'))), 'a\\\nb'],
		[
			'a bullet list',
			doc({ type: 'bulletList', content: [item(p(t('a'))), item(p(t('b')))] }),
			'- a\n- b'
		],
		[
			'a numbered list',
			doc({
				type: 'orderedList',
				attrs: { order: 3 },
				content: [item(p(t('a'))), item(p(t('b')))]
			}),
			'3. a\n4. b'
		],
		[
			'a nested list',
			doc({
				type: 'bulletList',
				content: [item(p(t('a')), { type: 'bulletList', content: [item(p(t('b')))] })]
			}),
			'- a\n  - b'
		],
		[
			'an item with two paragraphs',
			doc({ type: 'bulletList', content: [item(p(t('a')), p(t('b')))] }),
			'- a\n\n  b'
		],
		['a quote', doc({ type: 'blockquote', content: [p(t('a')), p(t('b'))] }), '> a\n>\n> b'],
		[
			'a code block',
			doc({ type: 'codeBlock', attrs: { language: 'ts' }, content: [t('const a = 1;\n**no**')] }),
			'```ts\nconst a = 1;\n**no**\n```'
		],
		[
			'a code block with a fence in it',
			doc({ type: 'codeBlock', attrs: { language: null }, content: [t('```')] }),
			'````\n```\n````'
		],
		[
			'text that looks like Markdown',
			doc(p(t('1. not a list *or* [link] # x'))),
			'1\\. not a list \\*or\\* \\[link\\] # x'
		],
		['a line that starts like a quote', doc(p(t('> no'))), '\\> no'],
		['a line that starts with `>` and no space', doc(p(t('>100 people'))), '\\>100 people'],
		['a link right after an exclamation mark', doc(p(t('Look!'), t('a', link))), 'Look\\![a](/b)'],
		['a link right after a trigger', doc(p(t('by @'), t('a', link))), 'by \\@[a](/b)'],
		['a snake_case word', doc(p(t('a snake_case word'))), 'a snake_case word']
	];

	it.each(cases)('writes %s', (_name, value, markdown) => {
		expect(toMarkdown(valid(value))).toBe(markdown);
	});

	it.each(cases)('reads %s back', (_name, value, markdown) => {
		expect(valid(fromMarkdown(markdown))).toEqual(value);
	});

	const line: MarkdownNode = { type: 'hardBreak', marks: [{ type: 'bold' }] };
	it.each([
		['after it', [t('bold ', 'bold'), t('text')], '**bold** text'],
		['before it', [t('a'), t(' b', 'strike')], 'a ~~b~~'],
		['in two marks', [t('a ', 'bold'), t('b ', 'bold', 'italic'), t('c')], '**a *b*** c'],
		['that go on in the next text', [t('a ', 'bold'), t('b', 'bold', 'italic')], '**a *b***'],
		['before one more mark', [t('a ', 'italic'), t('b', 'bold', 'italic')], '*a* ***b***'],
		['and nothing else', [t('a'), t(' ', 'bold'), t('b')], 'a b'],
		['and a line break', [t('a ', 'bold'), line, t('b')], '**a** \\\nb'],
		['in code', [t('a ', 'code'), t('b')], '`a `b']
	] as [string, MarkdownNode[], string][])('keeps marked text with spaces %s', (_, nodes, text) => {
		const value = valid(doc(p(...nodes)));
		expect(toMarkdown(value)).toBe(text);
		const words = (node: MarkdownNode) =>
			node.content![0].content!.map((part) => part.text ?? '\n').join('');
		expect(words(fromMarkdown(text))).toBe(words(value));
	});

	it('reads the Markdown that people type', () => {
		expect(
			fromMarkdown(
				'* one\n* two\n\n1) first\n2) second\n\n__bold__ _it_ <https://example.com>\nnext line  \nbreak'
			)
		).toEqual(
			doc(
				{ type: 'bulletList', content: [item(p(t('one'))), item(p(t('two')))] },
				{
					type: 'orderedList',
					attrs: { order: 1 },
					content: [item(p(t('first'))), item(p(t('second')))]
				},
				p(
					t('bold', 'bold'),
					t(' '),
					t('it', 'italic'),
					t(' '),
					t('https://example.com', {
						type: 'link',
						attrs: { href: 'https://example.com', title: null }
					}),
					t(' next line'),
					{ type: 'hardBreak' },
					t('break')
				)
			)
		);
	});

	it('reads a single line break as a hard break with breaks', () => {
		expect(fromMarkdown('a\nb', { breaks: true })).toEqual(
			doc(p(t('a'), { type: 'hardBreak' }, t('b')))
		);
	});

	it('drops unsafe URLs and keeps the text', () => {
		expect(fromMarkdown('[x](javascript:alert(1)) ![y](data:image/svg+xml,a)')).toEqual(
			doc(p(t('x y')))
		);
	});

	it('keeps text that opens nothing', () => {
		expect(fromMarkdown('a * b ** c _ d ` e [f] g')).toEqual(doc(p(t('a * b ** c _ d ` e [f] g'))));
		expect(fromMarkdown('')).toEqual(doc({ type: 'paragraph' }));
		expect(fromMarkdown('```\nopen fence')).toEqual(
			doc({ type: 'codeBlock', attrs: { language: null }, content: [t('open fence')] })
		);
		expect(fromMarkdown('>')).toEqual(
			doc({ type: 'blockquote', content: [{ type: 'paragraph' }] })
		);
		expect(fromMarkdown('-')).toEqual(
			doc({ type: 'bulletList', content: [item({ type: 'paragraph' })] })
		);
	});

	it('reads a lazy continuation line and a loose list', () => {
		expect(fromMarkdown('- a\nb\n\n- c')).toEqual(
			doc({ type: 'bulletList', content: [item(p(t('a b'))), item(p(t('c')))] })
		);
	});

	it('writes unknown nodes with a writer or as their label', () => {
		const value = doc(
			p(t('Hi '), { type: 'mention', attrs: { id: '1', label: 'Ada', trigger: '@' } }),
			{ type: 'callout', content: [p(t('x'))] }
		);
		expect(toMarkdown(value)).toBe('Hi @[Ada](1)\n\nx');
		expect(toMarkdown(doc(p({ type: 'emoji', attrs: { label: 'smile', trigger: ':' } })))).toBe(
			':smile'
		);
		expect(
			toMarkdown(value, {
				nodes: {
					mention: (node) => `<@${node.attrs?.id}>`,
					callout: () => '!!!'
				}
			})
		).toBe('Hi <@1>\n\n!!!');
		expect(toMarkdown({ type: 'paragraph', content: [t('one node')] })).toBe('one node');
		expect(toMarkdown(doc(p(t('a'), { type: 'hardBreak' })))).toBe('a');
		expect(toMarkdown(doc(p({ type: 'widget' })))).toBe('');
	});
});

describe('mentions in Markdown', () => {
	const mention = (id: string, label: string, trigger = '@') => ({
		type: 'mention',
		attrs: { trigger, id, label, data: null }
	});

	it('writes a chip in the markup of Mention, and reads it back', () => {
		const value = doc(
			p(
				t('Ask '),
				mention('user:42', 'Ana [Gómez]'),
				t(' about '),
				mention('topic:(1)', 'design', '#'),
				t(' now')
			)
		);
		const markdown = toMarkdown(value);
		expect(markdown).toBe('Ask @[Ana \\[Gómez\\]](user:42) about #[design](topic:\\(1\\)) now');
		expect(fromMarkdown(markdown)).toEqual(value);
	});

	it('keeps the marks of a chip, and a label with Markdown delimiters', () => {
		const value = doc(
			p(t('Hi ', 'bold'), { ...mention('1', 'A*B'), marks: [{ type: 'bold' }] }, t('!', 'bold'))
		);
		const markdown = toMarkdown(value);
		expect(markdown).toBe('**Hi @[A*B](1)!**');
		expect(fromMarkdown(markdown)).toEqual(value);
	});

	it('does not read typed text or a link as a mention', () => {
		const value = doc(
			p(t('mail @[x](y) and ['), {
				...t('link'),
				marks: [{ type: 'link', attrs: { href: 'https://a.example', title: null } }]
			})
		);
		expect(toMarkdown(value)).toBe('mail @\\[x\\](y) and \\[[link](https://a.example)');
		expect(fromMarkdown(toMarkdown(value))).toEqual(value);
		expect(fromMarkdown('see [docs](https://a.example)').content?.[0].content?.[1].type).toBe(
			'text'
		);
	});

	it('reads the triggers of mentionTriggers only', () => {
		expect(fromMarkdown('/[shrug](cmd:1)', { mentionTriggers: ['/'] })).toEqual(
			doc(p(mention('cmd:1', 'shrug', '/')))
		);
		const plain = fromMarkdown('@[Ana](1)', { mentionTriggers: [] });
		expect(plain.content?.[0].content?.some((node) => node.type === 'mention')).toBe(false);
		// An image is never a mention.
		expect(fromMarkdown('![a](https://a.example/a.png)').content?.[0].content?.[0].type).toBe(
			'image'
		);
	});
});

describe('fromMarkdown with text that opens and does not close', () => {
	it.each([
		'*',
		'***',
		'**a ',
		'_a ',
		'~~a ',
		'[',
		'![',
		'`a ',
		'[a](',
		'[a](b "',
		'<http:',
		'@[a](',
		'~~~'
	])('reads many %s in a time that grows with the length', (part) => {
		const start = performance.now();
		fromMarkdown(part.repeat(100_000 / part.length));
		// The old time was from 10 seconds to some minutes.
		expect(performance.now() - start).toBeLessThan(2500);
	});

	it.each(['> ', '- ', '['])('reads a deep nest of %s with no error', (part) => {
		const value = valid(fromMarkdown(`${part.repeat(20_000)}end`));
		expect(JSON.stringify(value)).toContain('end');
	});

	it('keeps the text of marks that are too deep', () => {
		const value = fromMarkdown(`${'*_'.repeat(40)}end${'_*'.repeat(40)}`);
		expect(JSON.stringify(value)).toContain('end');
	});
});
