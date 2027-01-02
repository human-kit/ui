import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { mount, unmount } from 'svelte';
import {
	byTestId,
	clipboardEvent,
	pasteHTML,
	setupComposer,
	textDoc
} from '../../test-utils/composer.js';
import { Plugin, TextSelection } from '../../internal/editor/state/index.js';
import type { ComposerRootProps } from '../types.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerContext, ComposerValue } from './context.svelte.js';
import { TEXT_END, mod } from '../../test-utils/keys.js';

type Block = NonNullable<ComposerValue['content']>[number];

const paragraph = (text = ''): Block => textDoc(text).content![0];
const doc = (...content: Block[]): ComposerValue => ({ type: 'doc', content });
const two = doc(paragraph('one'), paragraph('two'));
const codeBlock = (text: string): Block => ({
	type: 'codeBlock',
	attrs: { language: null },
	content: [{ type: 'text', text }]
});

/** The names of the blocks, with their children: `blockquote(paragraph,paragraph)`. */
function shape(composer: ComposerContext) {
	const walk = (node: ComposerValue): string =>
		node.type === 'paragraph' || node.type === 'codeBlock' || !node.content
			? node.type
			: `${node.type}(${node.content.map(walk).join(',')})`;
	return composer.value.content!.map(walk).join(' ');
}

async function setup(defaultValue: ComposerValue, props: Partial<ComposerRootProps> = {}) {
	const result = await setupComposer(ComposerTest, { defaultValue, ...props });
	await userEvent.click(result.content);
	await userEvent.keyboard(TEXT_END);
	return result;
}

const selectAll = () => userEvent.keyboard(mod('a'));
const undo = () => userEvent.keyboard(mod('z'));

describe('Composer: a block toggle after Select all', () => {
	it.each([
		['bulletList', 'bulletList(listItem(paragraph),listItem(paragraph))'],
		['orderedList', 'orderedList(listItem(paragraph),listItem(paragraph))'],
		['blockquote', 'blockquote(paragraph,paragraph)'],
		['codeBlock', 'codeBlock codeBlock']
	])('turns %s on and off with the same button', async (name, applied) => {
		const { composer } = await setup(two);
		const button = byTestId(name);
		const pressed = () =>
			button.getAttribute('aria-pressed') === 'true' || button.hasAttribute('data-active');
		await selectAll();
		await userEvent.click(button);
		expect(shape(composer)).toBe(applied);
		await expect.poll(pressed).toBe(true);
		await userEvent.click(button);
		expect(shape(composer)).toBe('paragraph paragraph');
		expect(composer.text).toBe('one\ntwo');
		await expect.poll(pressed).toBe(false);
		await undo();
		expect(shape(composer)).toBe(applied);
	});

	it('takes the quote off a list, and the list stays', async () => {
		const { composer } = await setup(two);
		await selectAll();
		composer.run('bulletList');
		composer.run('blockquote');
		const list = 'bulletList(listItem(paragraph),listItem(paragraph))';
		expect(shape(composer)).toBe(`blockquote(${list})`);
		expect(composer.isActive('blockquote')).toBe(true);
		expect(composer.isActive('bulletList')).toBe(true);
		composer.run('blockquote');
		expect(shape(composer)).toBe(list);
	});

	it('takes the quote off from a caret in a list in the quote', async () => {
		const { composer } = await setup(textDoc('one'));
		composer.run('bulletList');
		await selectAll();
		composer.run('blockquote');
		await userEvent.keyboard(TEXT_END);
		composer.run('blockquote');
		expect(shape(composer)).toBe('bulletList(listItem(paragraph))');
	});

	it('takes a list off from an item of a nested list to an item of the list around it', async () => {
		const item = (...content: Block[]): Block => ({ type: 'listItem', content });
		const { composer } = await setup(
			doc({
				type: 'orderedList',
				attrs: { order: 1 },
				content: [
					item(paragraph('one'), {
						type: 'bulletList',
						content: [item(paragraph('two')), item(paragraph('more'))]
					}),
					item(paragraph('three'))
				]
			})
		);
		let from = 0;
		let to = 0;
		composer.state.doc.descendants((node, pos) => {
			if (node.text === 'two') from = pos + 1;
			if (node.text === 'three') to = pos + 1;
		});
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, from, to))
		);
		composer.run('bulletList');
		expect(shape(composer)).toBe(
			'paragraph bulletList(listItem(paragraph),listItem(paragraph)) paragraph'
		);
	});

	it.each(['bulletList', 'orderedList'] as const)('makes a %s in a quote', async (name) => {
		const { composer } = await setup(
			doc({ type: 'blockquote', content: [paragraph('one'), paragraph('two')] })
		);
		await selectAll();
		composer.run(name);
		expect(shape(composer)).toBe(`blockquote(${name}(listItem(paragraph),listItem(paragraph)))`);
	});

	const item = (text: string): Block => ({ type: 'listItem', content: [paragraph(text)] });
	const bullets = (...texts: string[]): Block => ({
		type: 'bulletList',
		content: texts.map(item)
	});
	const numbers: Block = { type: 'orderedList', attrs: { order: 1 }, content: [item('two')] };

	it.each([
		['a list and a paragraph', [bullets('one'), paragraph('two')]],
		['two lists', [bullets('one'), numbers]],
		['two lists of one kind', [bullets('one'), bullets('two')]]
	])('makes one list of %s', async (_name, blocks) => {
		const value = doc(...blocks);
		const { composer } = await setup(value);
		await selectAll();
		composer.run('bulletList');
		expect(composer.value).toEqual(doc(bullets('one', 'two')));
		await undo();
		expect(composer.value).toEqual(value);
		composer.run('bulletList');
		composer.run('bulletList');
		expect(composer.value).toEqual(doc(paragraph('one'), paragraph('two')));
	});

	it('makes one quote of a quote and the paragraph after it, in one undo step', async () => {
		const value = doc({ type: 'blockquote', content: [paragraph('one')] }, paragraph('two'));
		const { composer } = await setup(value);
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 3, 9))
		);
		composer.run('blockquote');
		expect(shape(composer)).toBe('blockquote(paragraph,paragraph)');
		expect(composer.text).toBe('one\ntwo');
		expect(composer.state.selection.empty).toBe(false);
		await undo();
		expect(composer.value).toEqual(value);
	});

	it('is not on when only a part of the selection has the block', async () => {
		const { composer } = await setup(
			doc({ type: 'blockquote', content: [paragraph('one')] }, paragraph('two'))
		);
		await selectAll();
		expect(composer.isActive('blockquote')).toBe(false);
		expect(composer.isActive('paragraph')).toBe(true);
		composer.run('blockquote');
		expect(shape(composer)).toBe('blockquote(paragraph,paragraph)');
		expect(composer.isActive('blockquote')).toBe(true);
		composer.run('blockquote');
		expect(shape(composer)).toBe('paragraph paragraph');
	});

	it('changes the kind of a list, and back', async () => {
		const { composer } = await setup(two);
		await selectAll();
		composer.run('bulletList');
		composer.run('orderedList');
		expect(shape(composer)).toBe('orderedList(listItem(paragraph),listItem(paragraph))');
		expect(composer.isActive('orderedList')).toBe(true);
		expect(composer.isActive('bulletList')).toBe(false);
		composer.run('orderedList');
		expect(shape(composer)).toBe('paragraph paragraph');
	});
});

const item = (...content: Block[]): Block => ({ type: 'listItem', content });
const bullets = (...content: Block[]): Block => ({ type: 'bulletList', content });
const numbers = (order: number, ...texts: string[]): Block => ({
	type: 'orderedList',
	attrs: { order },
	content: texts.map((text) => item(paragraph(text)))
});

describe('Composer: a list button next to a list that starts at 5', () => {
	it.each([
		['a paragraph', paragraph('zero')],
		['a bulleted list', bullets(item(paragraph('zero')))]
	])('keeps the number when it joins %s', async (_name, before) => {
		const value = doc(before, numbers(5, 'one'));
		const { composer } = await setup(value);
		await selectAll();
		composer.run('orderedList');
		expect(composer.value).toEqual(doc(numbers(5, 'zero', 'one')));
		await undo();
		expect(composer.value).toEqual(value);
	});

	it('does not join two lists that have their own numbers', async () => {
		const value = doc(numbers(5, 'one'), numbers(9, 'two'));
		const { composer } = await setup(value);
		await selectAll();
		composer.run('orderedList');
		expect(composer.value).toEqual(value);
	});
});

// A list item starts with a paragraph: a quote or a code block cannot be its first block.
describe('Composer: the state of a block toggle after Select all', () => {
	it('does not ask each paragraph of a long text', async () => {
		const blocks = Array.from({ length: 200 }, (_, index) => paragraph(`Line ${index}`));
		const { composer } = await setup(doc(...blocks));
		await selectAll();
		expect(byTestId('codeBlock').getAttribute('aria-pressed')).toBe('false');
		// Each answer reads all the blocks before the one it is about.
		const asked = vi.spyOn(composer.state.doc, 'canReplaceWith');
		expect(composer.isActive('codeBlock')).toBe(false);
		expect(asked).toHaveBeenCalledTimes(1);
	});
});

describe('Composer: a list button after Select all on a quote or a code block', () => {
	const quote = (...content: Block[]): Block => ({ type: 'blockquote', content });
	const item = (text: string): Block => ({ type: 'listItem', content: [paragraph(text)] });
	const list = (type: 'bulletList' | 'orderedList', ...texts: string[]): Block => ({
		type,
		content: texts.map(item)
	});
	const items = (name: string, count: number) =>
		`${name}(${Array(count).fill('listItem(paragraph)').join(',')})`;

	const mixes: [string, Block[], number, string][] = [
		['a quote and a paragraph', [quote(paragraph('one')), paragraph('two')], 2, 'one\ntwo'],
		['two quotes', [quote(paragraph('one')), quote(paragraph('two'))], 2, 'one\ntwo'],
		['a quote in a quote', [quote(quote(paragraph('one'))), paragraph('two')], 2, 'one\ntwo'],
		['a code block', [codeBlock('one\ntwo')], 1, 'one\ntwo'],
		['a code block and a paragraph', [codeBlock('one'), paragraph('two')], 2, 'one\ntwo'],
		['a list and a quote', [list('bulletList', 'one'), quote(paragraph('two'))], 2, 'one\ntwo'],
		['a list and a code block', [list('orderedList', 'one'), codeBlock('two')], 2, 'one\ntwo'],
		['a quote and a list', [quote(paragraph('one')), list('bulletList', 'two')], 2, 'one\ntwo']
	];

	it.each(
		mixes.flatMap(([name, content, count, text]) =>
			(['bulletList', 'orderedList'] as const).map(
				(type) => [type, name, content, count, text] as const
			)
		)
	)('makes a %s of %s, and takes it away', async (type, _name, content, count, text) => {
		const { composer } = await setup(doc(...content));
		const start = composer.value;
		const button = byTestId(type);
		await selectAll();
		await expect.poll(() => button.hasAttribute('data-disabled')).toBe(false);
		await userEvent.click(button);
		expect(shape(composer)).toBe(items(type, count));
		expect(composer.text).toBe(text);
		await expect.poll(() => button.hasAttribute('data-active')).toBe(true);
		await undo();
		expect(composer.value).toEqual(start);
		await selectAll();
		await userEvent.click(button);
		await userEvent.click(button);
		expect(shape(composer)).toBe(Array(count).fill('paragraph').join(' '));
		expect(composer.text).toBe(text);
		await expect.poll(() => button.hasAttribute('data-active')).toBe(false);
	});

	it('takes only the selected blocks out of a quote', async () => {
		const { composer } = await setup(
			doc(quote(paragraph('one'), paragraph('two')), paragraph('three'))
		);
		let from = 0;
		let to = 0;
		composer.state.doc.descendants((node, pos) => {
			if (node.text === 'two') from = pos + 1;
			if (node.text === 'three') to = pos + 1;
		});
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, from, to))
		);
		composer.run('bulletList');
		expect(shape(composer)).toBe(`blockquote(paragraph) ${items('bulletList', 2)}`);
	});

	// Two numbers of their own: they cannot join, thus they stay in the item of the first block.
	it('keeps both numbers of two numbered lists after a quote', async () => {
		const numbers = (order: number): Block => ({
			type: 'orderedList',
			attrs: { order },
			content: [item('one')]
		});
		const { composer } = await setup(doc(quote(paragraph('a')), numbers(5), numbers(9)));
		await selectAll();
		composer.run('orderedList');
		const inner = 'orderedList(listItem(paragraph))';
		expect(shape(composer)).toBe(`orderedList(listItem(paragraph,${inner},${inner}))`);
		expect(composer.isActive('orderedList')).toBe(true);
		composer.run('orderedList');
		expect(composer.value.content!.map((node) => node.attrs?.order)).toEqual([undefined, 5, 9]);
	});
});

describe('Composer: the code button with a paragraph that must stay one', () => {
	it.each([
		[
			'paragraphs around a list',
			doc(paragraph('a'), bullets(item(paragraph('b'))), paragraph('c')),
			'codeBlock bulletList(listItem(paragraph)) codeBlock'
		],
		[
			'two paragraphs of one item',
			doc(bullets(item(paragraph('a'), paragraph('b')))),
			'bulletList(listItem(paragraph,codeBlock))'
		]
	])('turns %s on and off', async (_name, value, applied) => {
		const { composer } = await setup(value);
		await selectAll();
		composer.run('codeBlock');
		expect(shape(composer)).toBe(applied);
		expect(composer.isActive('codeBlock')).toBe(true);
		composer.run('codeBlock');
		expect(composer.value).toEqual(value);
		expect(composer.isActive('codeBlock')).toBe(false);
	});
});

describe('Composer: the way out of a code block', () => {
	const code = doc(codeBlock('a'));

	it.each([
		['Shift+Enter, when Enter sends', 'enter', '{Shift>}{Enter}{/Shift}'],
		['Enter, when Mod+Enter sends', 'mod+enter', '{Enter}'],
		['Enter, when no key sends', 'none', '{Enter}']
	] as const)('leaves with %s on the second empty line', async (_name, submitOn, key) => {
		const { composer } = await setup(code, { submitOn });
		// One empty line stays in the code.
		await userEvent.keyboard(key + key);
		expect(composer.value).toEqual(doc(codeBlock('a\n\n')));
		await userEvent.keyboard(key);
		expect(composer.value.content![0]).toEqual(doc(codeBlock('a')).content![0]);
		expect(shape(composer)).toBe('codeBlock paragraph');
		await userEvent.keyboard('b');
		expect(composer.text).toBe('a\nb');
	});

	it('gives the two empty lines back with one undo', async () => {
		const { composer } = await setup(code);
		await userEvent.keyboard('{Enter}{Enter}{Enter}');
		await undo();
		expect(composer.value).toEqual(doc(codeBlock('a\n\n')));
		expect(composer.state.selection.from).toBe(4);
	});

	it('adds a line in the middle of the code', async () => {
		const { composer } = await setup(doc(codeBlock('a\n\nb')));
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 4))
		);
		await userEvent.keyboard('{Enter}');
		expect(composer.value).toEqual(doc(codeBlock('a\n\n\nb')));
	});

	it('leaves with a press below the block', async () => {
		const { composer, content } = await setup(code);
		content.style.minHeight = '200px';
		await userEvent.click(content, { position: { x: 20, y: 180 } });
		await expect.poll(() => shape(composer)).toBe('codeBlock paragraph');
		await userEvent.keyboard('b');
		expect(composer.text).toBe('a\nb');
		// The last block is not code now: a press adds nothing.
		await userEvent.click(content, { position: { x: 20, y: 180 } });
		expect(shape(composer)).toBe('codeBlock paragraph');
		await undo();
		await undo();
		expect(composer.value).toEqual(code);
	});

	it('adds nothing with a press in the block, or below a read-only one', async () => {
		const { composer, content, screen } = await setup(code);
		content.style.minHeight = '200px';
		await userEvent.click(content.querySelector('pre') as HTMLElement);
		expect(composer.value).toEqual(code);
		await screen.rerender({ readonly: true });
		await userEvent.click(content, { position: { x: 20, y: 180 } });
		expect(composer.value).toEqual(code);
	});
});

// iOS adds the line of an Enter itself. The test runs with `TEST_DEVICE=iphone`.
describe.runIf(/iPhone/.test(navigator.userAgent))('Composer: Enter that sends, in code', () => {
	it('sends a code block that ends in two empty lines, and adds no line', async () => {
		const value = doc(codeBlock('a\n\n'));
		const onSubmit = vi.fn();
		const { composer } = await setup(value, { submitOn: 'enter', hasSendButton: false, onSubmit });
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
		expect(composer.value).toEqual(value);
	});
});

// Chrome on Android writes the line of a Shift+Enter itself. The test runs with `TEST_DEVICE=android`.
describe.runIf(/Android/.test(navigator.userAgent))('Composer: Shift+Enter on Android', () => {
	const br: Block = { type: 'hardBreak' };
	const text = (value: string): Block => ({ type: 'text', text: value });

	it.each([
		['at the start of a paragraph', [text('ab')], 1, '\nab', '\nxab'],
		['at the start of a line', [text('ab'), br, text('cd')], 4, 'ab\n\ncd', 'ab\n\nxcd']
	])('puts the caret after a line break %s', async (_name, content, at, broken, typed) => {
		const { composer } = await setup(doc({ type: 'paragraph', content }));
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, at))
		);
		await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
		await expect.poll(() => composer.text).toBe(broken);
		await userEvent.keyboard('x');
		await expect.poll(() => composer.text).toBe(typed);
	});

	it('adds one line break at the end of a paragraph', async () => {
		const { composer } = await setup(textDoc('a'));
		await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
		await expect.poll(() => composer.text).toBe('a\n');
		await userEvent.keyboard('b');
		await expect.poll(() => composer.text).toBe('a\nb');
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(composer.text).toBe('a\nb');
	});
});

it('keeps a selection when a press below the code comes, in a shadow root', async () => {
	const host = document.body.appendChild(document.createElement('div'));
	const target = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
	let composer: ComposerContext | undefined;
	const app = mount(ComposerTest, {
		target,
		props: {
			defaultValue: doc(codeBlock('abc')),
			onContext: (context: ComposerContext) => (composer = context)
		}
	});
	await expect.poll(() => composer?.view).toBeTruthy();
	const view = composer!.view!;
	view.focus();
	view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 1, 3)));
	view.dom.style.minHeight = '200px';
	const { bottom } = view.dom.getBoundingClientRect();
	view.dom.dispatchEvent(new MouseEvent('click', { bubbles: true, clientY: bottom - 4 }));
	expect(composer!.value.content).toHaveLength(1);
	expect([view.state.selection.from, view.state.selection.to]).toEqual([1, 3]);
	await unmount(app);
	host.remove();
});

describe('Composer: paste of a URL over a selection', () => {
	const url = 'https://example.com/docs';

	function paste(target: HTMLElement, text: string) {
		const data = new DataTransfer();
		data.setData('text/plain', text);
		target.dispatchEvent(clipboardEvent('paste', data));
	}

	async function select(value: ComposerValue, from: number, to: number) {
		const result = await setup(value);
		const { composer } = result;
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, from, to))
		);
		return result;
	}

	const links = (composer: ComposerContext) => {
		const found: [string, string][] = [];
		composer.state.doc.descendants((node) => {
			const link = node.marks.find((mark) => mark.type.name === 'link');
			if (link) found.push([node.text ?? '', link.attrs.href]);
		});
		return found;
	};

	it.each([
		['a URL', url, url],
		['a URL with space around it', ` ${url}\n`, url],
		['a domain', 'www.example.com', 'https://www.example.com'],
		['a mail address', 'mailto:ada@example.com', 'mailto:ada@example.com']
	])('links the selected text with %s', async (_name, text, href) => {
		const { composer, content } = await select(textDoc('see here now'), 5, 9);
		paste(content, text);
		expect(composer.text).toBe('see here now');
		expect(links(composer)).toEqual([['here', href]]);
		await undo();
		expect(composer.value).toEqual(textDoc('see here now'));
		expect([composer.state.selection.from, composer.state.selection.to]).toEqual([5, 9]);
	});

	/** A paste of HTML, with the text and the files that a browser puts next to it. */
	function pasteWith(target: HTMLElement, html: string, text: string, files: File[] = []) {
		const data = new DataTransfer();
		for (const file of files) data.items.add(file);
		if (html) data.setData('text/html', html);
		data.setData('text/plain', text);
		target.dispatchEvent(clipboardEvent('paste', data));
	}

	it('replaces the selection with a copied hyperlink', async () => {
		const { composer, content } = await select(textDoc('see here now'), 5, 9);
		pasteWith(content, `<meta charset="utf-8"><a href="${url}">The docs</a>`, 'The docs');
		expect(composer.text).toBe('see The docs now');
		expect(links(composer)).toEqual([['The docs', url]]);
	});

	// "see oldword now": the link is on "oldword", from 5 to 12.
	const old = 'https://old.com';
	const oldLink = (text: string) => ({
		type: 'text',
		text,
		marks: [{ type: 'link', attrs: { href: old, title: null } }]
	});
	const plain = (text: string) => ({ type: 'text', text });
	const linked: ComposerValue = doc({
		type: 'paragraph',
		content: [plain('see '), oldLink('oldword'), plain(' now')]
	});

	it.each([
		['a part of a link', 6, 9, 'hello', 'see ohelloord now', [['ohelloord', old]]],
		['a part and past a link', 8, 14, 'hello', 'see oldhelloow', [['oldhello', old]]],
		[
			'a part of a link with two lines',
			6,
			9,
			'one\ntwo',
			'see oone\ntwoord now',
			[
				['oone', old],
				['twoord', old]
			]
		]
	])('replaces %s with plain text', async (_name, from, to, text, result, marked) => {
		const { composer, content } = await select(linked, from, to);
		paste(content, text);
		expect(composer.text).toBe(result);
		expect(links(composer)).toEqual(marked);
	});

	it('links a part of a link with a new URL', async () => {
		const { composer, content } = await select(linked, 6, 9);
		paste(content, url);
		expect(composer.text).toBe('see oldword now');
		expect(links(composer)).toEqual([
			['o', old],
			['ldw', url],
			['ord', old]
		]);
	});

	it('pastes HTML with more than a link as it is', async () => {
		const { composer, content } = await select(textDoc('see here now'), 5, 9);
		pasteWith(content, `<p><a href="${url}">The docs</a> and more</p>`, 'The docs and more');
		expect(composer.text).toBe('see The docs and more now');
	});

	it('links no space at the ends of the selection, and keeps the selection', async () => {
		const { composer, content } = await select(textDoc('see here now'), 4, 10);
		paste(content, url);
		expect(links(composer)).toEqual([['here', url]]);
		expect([composer.state.selection.from, composer.state.selection.to]).toEqual([4, 10]);
	});

	it('pastes as usual when the clipboard has a file too', async () => {
		const { composer, content } = await select(textDoc('see here now'), 5, 9);
		pasteWith(content, '', url, [new File(['x'], 'a.png', { type: 'image/png' })]);
		expect(composer.text).toBe(`see ${url} now`);
		expect(links(composer)).toEqual([]);
	});

	it('gives the paste to a plugin of the application first', async () => {
		const handlePaste = vi.fn(() => true);
		const plugin = new Plugin({ props: { handlePaste } });
		const { composer, content } = await setup(textDoc('see here now'), { plugins: [plugin] });
		composer.view!.dispatch(
			composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 5, 9))
		);
		paste(content, url);
		expect(handlePaste).toHaveBeenCalledTimes(1);
		expect(links(composer)).toEqual([]);
	});

	it.each([
		['text with a URL in it', `${url} and more`],
		['two URLs', `${url} ${url}`],
		['a word', 'there'],
		['a file name', 'readme.md'],
		['a name that is also a domain', 'socket.io'],
		['a product name', 'ASP.NET'],
		['a domain that only setLink takes', 'clinica.ar'],
		['an email address', 'ana@example.com'],
		['a script URL', 'javascript:alert(1)']
	])('replaces the selection with %s', async (_name, text) => {
		const { composer, content } = await select(textDoc('see here now'), 5, 9);
		paste(content, text);
		expect(composer.text).toBe(`see ${text} now`);
		expect(links(composer)).toEqual([]);
	});

	it('replaces a selected URL, and replaces text in code', async () => {
		const other = 'https://other.dev';
		const first = await select(textDoc(url), 1, url.length + 1);
		paste(first.content, other);
		expect(first.composer.text).toBe(other);
		first.screen.unmount();

		const second = await select(doc(codeBlock('see here')), 5, 9);
		paste(second.content, url);
		expect(second.composer.text).toBe(`see ${url}`);
		expect(links(second.composer)).toEqual([]);
	});

	it('replaces a selection over two blocks', async () => {
		const { composer, content } = await setup(two);
		await selectAll();
		paste(content, url);
		expect(composer.text).toBe(url);
		expect(links(composer)).toEqual([]);
	});
});

describe('Composer: paste of HTML that keeps its newlines', () => {
	const br: Block = { type: 'hardBreak' };
	const lines = (...parts: string[]): Block => ({
		type: 'paragraph',
		content: parts.flatMap((part, i) => [
			...(i ? [br] : []),
			...(part ? [{ type: 'text', text: part }] : [])
		])
	});
	const pre = 'style="white-space: pre-wrap"';

	it.each([
		['a newline at the end', `<span ${pre}>one\ntwo\n</span>`, [lines('one', 'two')]],
		['newlines at both ends of a block', `<p ${pre}>\n  one\n</p>`, [lines('  one')]],
		['a blank line at the start', `<div ${pre}>\n\na</div>`, [lines('', 'a')]],
		['a blank line at the end', `<div ${pre}>a\n\n</div>`, [lines('a', '')]],
		[
			'a blank line before the next block',
			`<div ${pre}>a\n\n</div><div>b</div>`,
			[lines('a', ''), lines('b')]
		],
		['two blank lines at the end', `<div ${pre}>a\n\n\n</div>`, [lines('a', '', '')]],
		['a blank line in its own tag', `<div ${pre}><b>a</b><i>\n\n</i></div>`, null],
		['indented lines', `<div ${pre}>\n  a\n  b\n</div>`, [lines('  a', '  b')]],
		['indentation around a tag', `<div ${pre}>\n  <span>a</span>\n</div>`, [lines('a')]],
		[
			'indented table cells',
			`<table ${pre}>\n <tbody>\n  <tr>\n   <td>a\nb</td>\n   <td>\n   c\n   </td>\n  </tr>\n </tbody>\n</table>`,
			[lines('a', 'b |    c')]
		],
		['a newline between two words in tags', `<p ${pre}><b>a</b>\n<b>b</b></p>`, null]
	])('takes %s', async (_name, html, content) => {
		const { composer, content: target } = await setup(textDoc(''));
		pasteHTML(target, html);
		if (content) expect(composer.value).toEqual(doc(...content));
		else expect(composer.text).toBe(html.includes('<i>') ? 'a\n' : 'a\nb');
	});
});

describe('Composer: the lines of a paragraph in a code block', () => {
	const lines = doc({
		type: 'paragraph',
		content: [{ type: 'text', text: 'a' }, { type: 'hardBreak' }, { type: 'text', text: 'b' }]
	});

	it('keeps them, and gives them back', async () => {
		const { composer } = await setup(lines);
		composer.run('codeBlock');
		expect(composer.value).toEqual(doc(codeBlock('a\nb')));
		composer.run('codeBlock');
		expect(composer.value).toEqual(lines);
		await undo();
		expect(composer.value).toEqual(doc(codeBlock('a\nb')));
		await undo();
		expect(composer.value).toEqual(lines);
	});
});

describe('Composer: an empty code block at the start', () => {
	it('goes back to a paragraph with Backspace', async () => {
		const { composer } = await setup(textDoc(''));
		composer.run('codeBlock');
		await userEvent.keyboard('{Backspace}');
		expect(shape(composer)).toBe('paragraph');
		await undo();
		expect(shape(composer)).toBe('codeBlock');
	});
});
