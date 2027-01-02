import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cdp, commands, userEvent } from 'vitest/browser';
import ComposerTest from '../root/composer-test.svelte';
import type { ComposerContext, ComposerValue } from '../root/context.svelte.js';
import { textDoc } from '../../test-utils/composer.js';
import { LINE_END } from '../../test-utils/keys.js';

const FIXTURE = 'src/lib/composer/root/composer-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

// The first render compiles the composer for the server: seconds, and more on a busy machine.
beforeAll(() => commands.compileForServer(FIXTURE), 120_000);

// Only Chromium lets a test drive an input method.
const chromium = navigator.userAgent.includes('Chrome/');

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

const value = {
	type: 'doc',
	content: [
		{
			type: 'paragraph',
			content: [
				{ type: 'text', text: 'Hello ' },
				{ type: 'text', text: 'world', marks: [{ type: 'bold' }] }
			]
		},
		{
			type: 'blockquote',
			content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Quote' }] }]
		}
	]
};

describe('Composer.Content, hydrated', () => {
	it('mounts the editor on the server element with no change of layout', async () => {
		target = document.createElement('div');
		target.style.width = '320px';
		target.innerHTML = await commands.renderOnServer(FIXTURE, { defaultValue: value });
		document.body.append(target);
		const content = target.querySelector<HTMLElement>('[data-testid="content"]') as HTMLElement;
		const before = content.getBoundingClientRect();
		const htmlBefore = content.innerHTML.replace(/<!--[^>]*-->/g, '');
		expect(content.textContent?.replace(/\s+/g, ' ').trim()).toBe('Hello worldQuote');

		let context: ComposerContext | undefined;
		const warn = vi.spyOn(console, 'warn');
		const error = vi.spyOn(console, 'error');
		try {
			app = hydrate(ComposerTest, {
				target,
				props: { defaultValue: value, onContext: (next: ComposerContext) => (context = next) }
			});
			flushSync();
			expect(warn).not.toHaveBeenCalled();
			expect(error).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
			error.mockRestore();
		}
		await expect.poll(() => context?.view).toBeTruthy();

		// The same element, now editable, with the same markup and the same size.
		expect(target.querySelector('[data-testid="content"]')).toBe(content);
		expect(context?.view?.dom).toBe(content);
		expect(content.getAttribute('contenteditable')).toBe('true');
		expect(content.innerHTML).toBe(htmlBefore);
		const after = content.getBoundingClientRect();
		expect(after.height).toBe(before.height);
		expect(after.width).toBe(before.width);

		await userEvent.click(content);
		context?.insertText('!');
		expect(context?.text.startsWith('!') || context?.text.includes('!')).toBe(true);
	});

	it('mounts on an empty server element with its placeholder', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, { placeholder: 'Write' });
		document.body.append(target);
		const content = target.querySelector<HTMLElement>('[data-testid="content"]') as HTMLElement;
		const htmlBefore = content.innerHTML.replace(/<!--[^>]*-->/g, '');
		let context: ComposerContext | undefined;
		app = hydrate(ComposerTest, {
			target,
			props: { placeholder: 'Write', onContext: (next: ComposerContext) => (context = next) }
		});
		await expect.poll(() => context?.view).toBeTruthy();
		expect(content.innerHTML).toBe(htmlBefore);
		expect(content.getAttribute('data-empty')).toBe('true');
	});

	describe('text typed before the editor mounts', () => {
		async function serverRender(props: Record<string, unknown>) {
			target = document.createElement('div');
			target.style.width = '320px';
			target.innerHTML = await commands.renderOnServer(FIXTURE, props);
			document.body.append(target);
			return target.querySelector<HTMLElement>('[data-testid="content"]') as HTMLElement;
		}

		async function hydrateWith(props: Record<string, unknown>) {
			let context: ComposerContext | undefined;
			const changes: ComposerValue[] = [];
			const warn = vi.spyOn(console, 'warn');
			const error = vi.spyOn(console, 'error');
			try {
				app = hydrate(ComposerTest, {
					target: target as HTMLElement,
					props: {
						...props,
						onValueChange: (next: ComposerValue) => changes.push(next),
						onContext: (next: ComposerContext) => (context = next)
					}
				});
				flushSync();
				expect(warn).not.toHaveBeenCalled();
				expect(error).not.toHaveBeenCalled();
			} finally {
				warn.mockRestore();
				error.mockRestore();
			}
			await expect.poll(() => context?.view).toBeTruthy();
			return { composer: context as ComposerContext, changes };
		}

		it('renders an editable element on the server', async () => {
			const content = await serverRender({ placeholder: 'Write' });
			expect(content.getAttribute('contenteditable')).toBe('true');
			target?.remove();
			const disabled = await serverRender({ disabled: true });
			expect(disabled.hasAttribute('contenteditable')).toBe(false);
		});

		it('keeps the text, the caret at its end and the focus', async () => {
			const content = await serverRender({ placeholder: 'Write' });
			const before = content.getBoundingClientRect();
			await userEvent.click(content);
			await userEvent.keyboard('Hello there');
			expect(document.activeElement).toBe(content);
			expect(content.textContent).toBe('Hello there');

			const { composer, changes } = await hydrateWith({ placeholder: 'Write' });
			expect(composer.view?.dom).toBe(content);
			expect(composer.value).toEqual(textDoc('Hello there'));
			expect(changes.at(-1)).toEqual(textDoc('Hello there'));
			expect(composer.state.selection.head).toBe(composer.state.doc.content.size - 1);
			expect(document.activeElement).toBe(content);
			expect(composer.focused).toBe(true);
			expect(content.getBoundingClientRect().height).toBe(before.height);

			// The typing goes on where it stopped.
			await userEvent.keyboard('!');
			expect(composer.text).toBe('Hello there!');
			// Undo takes the early text back as one change.
			expect(composer.run('undo')).toBe(true);
		});

		it('adds to the server value, and keeps the nodes the user did not change', async () => {
			const start = {
				type: 'doc',
				content: [
					{ type: 'paragraph', content: [{ type: 'text', text: 'One' }] },
					{
						type: 'paragraph',
						content: [{ type: 'text', text: 'Two', marks: [{ type: 'bold' }] }]
					}
				]
			};
			const content = await serverRender({ defaultValue: start });
			await userEvent.click(content);
			const range = document.createRange();
			range.selectNodeContents(content.querySelector('strong') as HTMLElement);
			range.collapse(false);
			getSelection()?.removeAllRanges();
			getSelection()?.addRange(range);
			await userEvent.keyboard(' and three');

			const { composer } = await hydrateWith({ defaultValue: start });
			expect(composer.value).toEqual({
				type: 'doc',
				content: [
					start.content[0],
					{
						type: 'paragraph',
						content: [{ type: 'text', text: 'Two and three', marks: [{ type: 'bold' }] }]
					}
				]
			});
			expect(document.activeElement).toBe(content);
		});

		it('keeps new blocks from Enter', async () => {
			const content = await serverRender({});
			await userEvent.click(content);
			await userEvent.keyboard('One{Enter}Two');
			const { composer } = await hydrateWith({});
			expect(composer.text).toBe('One\nTwo');
			expect(composer.state.doc.childCount).toBe(2);
		});

		it('keeps text typed before a late mount, after the focus left', async () => {
			const content = await serverRender({ defaultValue: textDoc('Hi') });
			await userEvent.click(content);
			await userEvent.keyboard(`${LINE_END} you`);
			(document.activeElement as HTMLElement).blur();
			await new Promise((resolve) => setTimeout(resolve, 50));
			const { composer } = await hydrateWith({ defaultValue: textDoc('Hi') });
			expect(composer.text).toBe('Hi you');
			expect(document.activeElement).not.toBe(content);
		});

		/** One input method composition of `text`, then its commit, as a keyboard of Japanese. */
		async function compose(text: string) {
			const length = text.length;
			await cdp().send('Input.imeSetComposition', {
				text,
				selectionStart: length,
				selectionEnd: length
			});
			await cdp().send('Input.insertText', { text });
			await new Promise((resolve) => setTimeout(resolve, 50));
		}

		it.runIf(chromium)('ends a composition that runs at the mount and keeps its text', async () => {
			const content = await serverRender({});
			await userEvent.click(content);
			await userEvent.keyboard('Hi ');
			await cdp().send('Input.imeSetComposition', {
				text: 'にほ',
				selectionStart: 2,
				selectionEnd: 2
			});
			const ended: string[] = [];
			content.addEventListener('compositionend', (event) => ended.push(event.data));

			const { composer } = await hydrateWith({});
			expect(ended).toEqual(['にほ']);
			expect(composer.text).toBe('Hi にほ');
			expect(composer.view?.composing).toBe(false);
			expect(document.activeElement).toBe(content);

			// The next composition writes its text once.
			await compose('ん');
			expect(composer.text).toBe('Hi にほん');
			await userEvent.keyboard('!');
			expect(composer.text).toBe('Hi にほん!');
		});

		it.runIf(chromium)('takes a composition after a click on the server element', async () => {
			const content = await serverRender({});
			await userEvent.click(content);
			const { composer } = await hydrateWith({});
			await compose('ん');
			expect(composer.text).toBe('ん');
			// Plain keys go on after the composition.
			await userEvent.keyboard('c');
			expect(composer.text).toBe('んc');
		});

		it('changes nothing when the user only focused the element', async () => {
			const value = textDoc('Hi');
			const content = await serverRender({ defaultValue: value });
			await userEvent.click(content);
			const { composer, changes } = await hydrateWith({ defaultValue: value });
			expect(changes).toEqual([]);
			expect(composer.value).toEqual(value);
			expect(document.activeElement).toBe(content);
		});

		/** Selects from one point to another in the text of `root`, as text offsets. */
		function select(root: Node, from: number, to = from) {
			const point = (offset: number): [Node, number] => {
				const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
				while (texts.nextNode()) {
					const { length } = texts.currentNode as Text;
					if (offset <= length) return [texts.currentNode, offset];
					offset -= length;
				}
				throw new Error('No such text');
			};
			getSelection()?.setBaseAndExtent(...point(from), ...point(to));
		}

		it.each([
			['a caret', 3, 3, ''],
			['a range', 2, 8, 'llo wo'],
			['a range that goes back', 8, 2, 'llo wo'],
			['a range over two blocks', 6, 14, 'worldQuo']
		])('keeps %s that the user made before the mount', async (_name, from, to, text) => {
			const content = await serverRender({ defaultValue: value });
			await userEvent.click(content);
			select(content, from, to);
			const { composer, changes } = await hydrateWith({ defaultValue: value });
			const { selection, doc } = composer.state;
			expect(doc.textBetween(selection.from, selection.to)).toBe(text);
			expect(Math.sign(selection.head - selection.anchor)).toBe(Math.sign(to - from));
			expect(doc.textBetween(0, selection.anchor)).toBe('Hello worldQuote'.slice(0, from));
			expect(
				getSelection()
					?.toString()
					.replace(/\s*\n\s*/g, '')
			).toBe(text);
			expect(changes).toEqual([]);
			expect(document.activeElement).toBe(content);
			if (text !== 'worldQuo') {
				await userEvent.keyboard('X');
				const [start, end] = [Math.min(from, to), Math.max(from, to)];
				expect(composer.text).toBe(
					`${'Hello world'.slice(0, start)}X${'Hello world'.slice(end)}\nQuote`
				);
			}
		});

		it('keeps the caret after text that the user typed in the middle', async () => {
			const content = await serverRender({ defaultValue: value });
			await userEvent.click(content);
			select(content, 2);
			await userEvent.keyboard('XY');
			const { composer } = await hydrateWith({ defaultValue: value });
			expect(composer.text).toBe('HeXYllo world\nQuote');
			await userEvent.keyboard('Z');
			expect(composer.text).toBe('HeXYZllo world\nQuote');
		});

		it('keeps the caret in an empty block after Enter', async () => {
			const content = await serverRender({});
			await userEvent.click(content);
			await userEvent.keyboard('One{Enter}{Enter}Two{ArrowUp}');
			const { composer } = await hydrateWith({});
			await userEvent.keyboard('X');
			expect(composer.text).toBe('One\nX\nTwo');
		});

		it.each(['readonly', 'disabled'])('keeps the text to copy of a %s composer', async (state) => {
			const props = { [state]: true, defaultValue: value };
			const content = await serverRender(props);
			select(content, 2, 8);
			await hydrateWith(props);
			expect(getSelection()?.toString()).toBe('llo wo');
			expect(content.contains(getSelection()?.anchorNode as Node)).toBe(true);
		});

		it('keeps a selection that starts before the composer', async () => {
			const content = await serverRender({ readonly: true, defaultValue: value });
			const before = document.createElement('p');
			before.textContent = 'Before';
			document.body.prepend(before);
			const [text] = before.childNodes;
			select(content, 5);
			const { focusNode, focusOffset } = getSelection() as Selection;
			getSelection()?.setBaseAndExtent(text, 3, focusNode as Node, focusOffset);
			try {
				await hydrateWith({ readonly: true, defaultValue: value });
				expect(getSelection()?.anchorNode).toBe(text);
				expect(getSelection()?.toString()).toMatch(/^ore\s[^]*Hello$/);
			} finally {
				before.remove();
			}
		});

		it('ignores the server text of a read-only composer', async () => {
			const content = await serverRender({ readonly: true, defaultValue: textDoc('Hi') });
			// Not editable on the server: a script edit stands for what the user cannot do.
			(content.querySelector('p') as HTMLElement).textContent = 'Changed';
			const { composer, changes } = await hydrateWith({
				readonly: true,
				defaultValue: textDoc('Hi')
			});
			expect(changes).toEqual([]);
			expect(composer.text).toBe('Hi');
		});
	});
});
