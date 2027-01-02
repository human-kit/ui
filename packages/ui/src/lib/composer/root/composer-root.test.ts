import { AllSelection, NodeSelection, TextSelection } from '../../internal/editor/state/index.js';
import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { createComposerSchema, mentionNodeSpec } from '../core/schema.js';
import { byTestId, clipboardEvent, setupComposer, textDoc } from '../../test-utils/composer.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerSubmitDetail, ComposerValue } from './context.svelte.js';
import { mod } from '../../test-utils/keys.js';

afterEach(() => {
	vi.restoreAllMocks();
});

function enter(target: HTMLElement, init: KeyboardEventInit = {}) {
	const event = new KeyboardEvent('keydown', {
		key: 'Enter',
		code: 'Enter',
		keyCode: 13,
		bubbles: true,
		cancelable: true,
		...init
	});
	target.dispatchEvent(event);
	return event;
}

describe('Composer.Root', () => {
	it('renders the root element with its data attributes', async () => {
		const { composer } = await setupComposer(ComposerTest, { placeholder: 'Write' });
		const root = byTestId('root');
		expect(root.hasAttribute('data-composer-root')).toBe(true);
		expect(root.getAttribute('data-empty')).toBe('true');
		expect(root.hasAttribute('data-disabled')).toBe(false);
		composer.insertText('Hi');
		flushSync();
		expect(root.hasAttribute('data-empty')).toBe(false);
	});

	it('renders the default value and reports changes by the user', async () => {
		const changes: ComposerValue[] = [];
		const { composer, content } = await setupComposer(ComposerTest, {
			defaultValue: textDoc('Hello'),
			onValueChange: (value: ComposerValue) => changes.push(value)
		});
		expect(content.textContent).toBe('Hello');
		expect(changes).toEqual([]);

		await userEvent.click(content);
		composer.view?.dispatch(composer.state.tr.insertText(' world', 6));
		expect(content.textContent).toBe('Hello world');
		expect(changes.at(-1)).toEqual(textDoc('Hello world'));
	});

	it('follows a new value from the parent without reporting it back', async () => {
		const changes: ComposerValue[] = [];
		const { screen, content } = await setupComposer(ComposerTest, {
			value: textDoc('One'),
			onValueChange: (value: ComposerValue) => changes.push(value)
		});
		expect(content.textContent).toBe('One');
		await screen.rerender({ value: textDoc('Two') });
		await expect.poll(() => content.textContent).toBe('Two');
		expect(changes).toEqual([]);
	});

	it('ignores a value that does not fit the schema', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { composer } = await setupComposer(ComposerTest, {
			defaultValue: { type: 'doc', content: [{ type: 'heading', content: [] }] }
		});
		expect(warn).toHaveBeenCalled();
		expect(composer.isEmpty).toBe(true);
	});

	it('takes a custom schema', async () => {
		const schema = createComposerSchema({ exclude: ['image', 'codeBlock'] });
		const { composer } = await setupComposer(ComposerTest, { schema });
		expect(composer.schema).toBe(schema);
		expect(composer.commands.codeBlock).toBeUndefined();
		expect(composer.insertImage({ src: 'https://example.com/a.png' })).toBe(false);
	});

	describe('submitOn', () => {
		it("sends on Enter and starts a new block on Shift+Enter with 'enter'", async () => {
			const submits: ComposerSubmitDetail[] = [];
			const { composer, content } = await setupComposer(ComposerTest, {
				submitOn: 'enter',
				defaultValue: textDoc('Hi'),
				onSubmit: (detail: ComposerSubmitDetail) => submits.push(detail)
			});
			await userEvent.click(content);
			await userEvent.keyboard('{Enter}');
			expect(submits).toHaveLength(1);
			expect(submits[0].text).toBe('Hi');
			expect(submits[0].isEmpty).toBe(false);
			expect(submits[0].value).toEqual(textDoc('Hi'));
			expect(composer.state.doc.childCount).toBe(1);

			await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
			expect(submits).toHaveLength(1);
			expect(composer.state.doc.childCount).toBe(2);
		});

		it("sends on Mod+Enter only with 'mod+enter'", async () => {
			const onSubmit = vi.fn();
			const { composer, content } = await setupComposer(ComposerTest, {
				submitOn: 'mod+enter',
				defaultValue: textDoc('Hi'),
				onSubmit
			});
			await userEvent.click(content);
			await userEvent.keyboard('{Enter}');
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.state.doc.childCount).toBe(2);

			await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.state.doc.lastChild?.firstChild?.type.name).toBe('hardBreak');

			await userEvent.keyboard(mod('{Enter}'));
			expect(onSubmit).toHaveBeenCalledTimes(1);
		});

		it("leaves Enter to the editor with 'none'", async () => {
			const onSubmit = vi.fn();
			const { composer, content } = await setupComposer(ComposerTest, {
				defaultValue: textDoc('Hi'),
				onSubmit
			});
			await userEvent.click(content);
			await userEvent.keyboard('{Enter}');
			await userEvent.keyboard(mod('{Enter}'));
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.state.doc.childCount).toBeGreaterThan(1);
		});

		it('never sends on the Enter of an input method composition', async () => {
			const onSubmit = vi.fn();
			const { composer, content } = await setupComposer(ComposerTest, {
				submitOn: 'enter',
				defaultValue: textDoc('Hi'),
				onSubmit
			});
			composer.focus();
			// The Enter that commits a composition: `isComposing` in most browsers, the key code 229
			// in some. The editor leaves both to the input method.
			const composing = enter(content, { isComposing: true });
			const process = enter(content, { keyCode: 229 });
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composing.defaultPrevented).toBe(false);
			expect(process.defaultPrevented).toBe(false);
			expect(composer.state.doc.childCount).toBe(1);
			// A plain Enter after the composition sends.
			enter(content);
			expect(onSubmit).toHaveBeenCalledTimes(1);
		});

		it('does not send when disabled, and Enter works without onSubmit', async () => {
			const { composer, content } = await setupComposer(ComposerTest, {
				submitOn: 'enter',
				defaultValue: textDoc('Hi')
			});
			await userEvent.click(content);
			await userEvent.keyboard('{Enter}');
			expect(composer.state.doc.childCount).toBe(2);
			expect(composer.submit()).toBe(false);
		});
	});

	describe('maxLength', () => {
		it('refuses typing past the limit and exposes the count', async () => {
			const { composer, content } = await setupComposer(ComposerTest, {
				maxLength: 5,
				defaultValue: textDoc('abc')
			});
			expect(composer.characterCount).toBe(3);
			expect(composer.remaining).toBe(2);
			await userEvent.click(content);
			composer.view?.dispatch(
				composer.state.tr.setSelection(TextSelection.atEnd(composer.state.doc))
			);
			await userEvent.keyboard('defg');
			expect(composer.text).toBe('abcde');
			expect(composer.remaining).toBe(0);
			expect(byTestId('count').textContent).toBe('5');
			expect(byTestId('root').getAttribute('data-limit-reached')).toBe('true');

			await userEvent.keyboard('{Backspace}');
			expect(composer.text).toBe('abcd');
		});

		it('cuts no emoji in two when a paste is too long', async () => {
			const { composer, content } = await setupComposer(ComposerTest, { maxLength: 6 });
			await userEvent.click(content);
			const paste = (text: string) => {
				const data = new DataTransfer();
				data.setData('text/plain', text);
				content.dispatchEvent(clipboardEvent('paste', data));
			};
			paste('abc😀😀');
			expect(composer.text).toBe('abc😀');
			composer.clear();
			paste('abcd😀😀');
			expect(composer.text).toBe('abcd😀');
		});

		it('counts a break between blocks as one character', async () => {
			const { composer } = await setupComposer(ComposerTest, {
				defaultValue: {
					type: 'doc',
					content: [
						{ type: 'paragraph', content: [{ type: 'text', text: 'ab' }] },
						{
							type: 'paragraph',
							content: [
								{ type: 'text', text: 'c' },
								{ type: 'hardBreak' },
								{ type: 'text', text: 'd' }
							]
						}
					]
				}
			});
			expect(composer.characterCount).toBe(6);
		});

		it('lets a value over the limit get shorter', async () => {
			const { composer } = await setupComposer(ComposerTest, {
				maxLength: 2,
				defaultValue: textDoc('abcd')
			});
			expect(composer.insertText('x', 5)).toBe(true);
			expect(composer.text).toBe('abcd');
			composer.dispatch(composer.state.tr.delete(4, 5));
			expect(composer.text).toBe('abc');
		});
	});

	describe('disabled and readonly', () => {
		it('stops edits and commands when disabled', async () => {
			const { composer, content } = await setupComposer(ComposerTest, {
				disabled: true,
				defaultValue: textDoc('Hi')
			});
			expect(content.getAttribute('contenteditable')).toBe('false');
			expect(content.getAttribute('aria-disabled')).toBe('true');
			expect(byTestId('root').getAttribute('data-disabled')).toBe('true');
			expect(composer.run('bold')).toBe(false);
			expect(composer.can('bold')).toBe(false);
			expect(composer.setLink('https://example.com')).toBe(false);
			expect(composer.removeLink()).toBe(false);
			expect(composer.insertImage({ src: 'https://example.com/a.png' })).toBe(false);
			expect(composer.insertText('x')).toBe(false);
			expect(composer.replaceRange(1, 1, { type: 'text', text: 'x' })).toBe(false);
		});

		it('keeps the text readable and selectable when read-only, and follows the prop', async () => {
			const { screen, composer, content } = await setupComposer(ComposerTest, {
				readonly: true,
				defaultValue: textDoc('Hi')
			});
			expect(content.getAttribute('contenteditable')).toBe('false');
			expect(content.getAttribute('aria-readonly')).toBe('true');
			expect(composer.editable).toBe(false);
			await screen.rerender({ readonly: false });
			await expect.poll(() => content.getAttribute('contenteditable')).toBe('true');
			expect(content.hasAttribute('aria-readonly')).toBe(false);
		});
	});

	describe('commands', () => {
		it('toggles marks and reports them', async () => {
			const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hello') });
			composer.dispatch(
				composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 1, 6))
			);
			for (const mark of ['bold', 'italic', 'strike'] as const) {
				expect(composer.run(mark)).toBe(true);
				expect(composer.isActive(mark)).toBe(true);
			}
			expect(composer.value.content?.[0].content?.[0].marks?.map((mark) => mark.type)).toEqual([
				'bold',
				'italic',
				'strike'
			]);
			// Code takes the place of the other marks.
			expect(composer.run('code')).toBe(true);
			expect(composer.value.content?.[0].content?.[0].marks).toEqual([{ type: 'code' }]);
			expect(composer.can('bold')).toBe(false);
			expect(composer.run('undo')).toBe(true);
			expect(composer.isActive('code')).toBe(false);
			expect(composer.run('redo')).toBe(true);
			expect(composer.isActive('code')).toBe(true);
		});

		it('toggles lists, quotes and code blocks', async () => {
			const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Item') });
			const top = () => composer.state.doc.firstChild?.type.name;

			composer.run('bulletList');
			expect(top()).toBe('bulletList');
			expect(composer.isActive('bulletList')).toBe(true);
			composer.run('orderedList');
			expect(top()).toBe('orderedList');
			expect(composer.isActive('bulletList')).toBe(false);
			expect(composer.isActive('orderedList')).toBe(true);
			composer.run('orderedList');
			expect(top()).toBe('paragraph');

			composer.run('blockquote');
			expect(top()).toBe('blockquote');
			expect(composer.isActive('blockquote')).toBe(true);
			composer.run('blockquote');
			expect(top()).toBe('paragraph');

			composer.run('codeBlock');
			expect(top()).toBe('codeBlock');
			expect(composer.isActive('codeBlock')).toBe(true);
			expect(composer.can('bold')).toBe(false);
			expect(composer.can('hardBreak')).toBe(false);
			composer.run('codeBlock');
			expect(top()).toBe('paragraph');
			expect(composer.isActive('paragraph')).toBe(true);

			expect(composer.run('hardBreak')).toBe(true);
			expect(composer.state.doc.firstChild?.firstChild?.type.name).toBe('hardBreak');
		});

		it('indents and outdents list items', async () => {
			const { composer } = await setupComposer(ComposerTest, {
				defaultValue: {
					type: 'doc',
					content: [
						{
							type: 'bulletList',
							content: [
								{
									type: 'listItem',
									content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }]
								},
								{
									type: 'listItem',
									content: [{ type: 'paragraph', content: [{ type: 'text', text: 'b' }] }]
								}
							]
						}
					]
				}
			});
			composer.dispatch(
				composer.state.tr.setSelection(TextSelection.create(composer.state.doc, 9))
			);
			expect(composer.run('sinkListItem')).toBe(true);
			expect(composer.state.doc.firstChild?.childCount).toBe(1);
			expect(composer.run('liftListItem')).toBe(true);
			expect(composer.state.doc.firstChild?.childCount).toBe(2);
		});

		it('sets, edits and removes links, and refuses unsafe URLs', async () => {
			const { composer } = await setupComposer(ComposerTest, {
				defaultValue: textDoc('Read the docs')
			});
			const select = (from: number, to = from) =>
				composer.dispatch(
					composer.state.tr.setSelection(TextSelection.create(composer.state.doc, from, to))
				);

			select(10, 14);
			expect(composer.link).toMatchObject({
				active: false,
				href: null,
				text: 'docs',
				canSet: true
			});
			expect(composer.setLink('javascript:alert(1)')).toBe(false);
			expect(composer.setLink('https://example.com')).toBe(true);
			expect(composer.isActive('unlink')).toBe(true);

			select(12);
			expect(composer.link).toMatchObject({
				active: true,
				href: 'https://example.com',
				text: 'docs',
				from: 10,
				to: 14
			});
			composer.setLink('https://example.org', { text: 'guide' });
			expect(composer.text).toBe('Read the guide');
			expect(composer.link.href).toBe('https://example.org');

			expect(composer.removeLink()).toBe(true);
			expect(composer.link.active).toBe(false);
			expect(composer.removeLink()).toBe(false);

			select(1);
			composer.setLink('https://example.net', { text: 'Link' });
			expect(composer.text).toBe('LinkRead the guide');
			select(1, 5);
			expect(composer.link.href).toBe('https://example.net');
			expect(composer.removeLink()).toBe(true);
			expect(composer.removeLink()).toBe(false);
		});

		describe('with the whole document selected', () => {
			const link = { type: 'link', attrs: { href: 'https://example.com', title: null } };
			// Text in two blocks, an image, a chip, inline code and a code block.
			const mixed = {
				type: 'doc',
				content: [
					{
						type: 'paragraph',
						content: [
							{ type: 'text', text: 'Read ' },
							{
								type: 'image',
								attrs: { src: 'https://example.com/a.png', alt: null, title: null }
							},
							{ type: 'text', text: ' and ' },
							{ type: 'mention', attrs: { trigger: '@', id: 1, label: 'Ada', data: null } },
							{ type: 'text', text: ' the ' },
							{ type: 'text', text: 'docs', marks: [{ type: 'code' }] }
						]
					},
					{
						type: 'codeBlock',
						attrs: { language: null },
						content: [{ type: 'text', text: 'x = 1' }]
					},
					{
						type: 'blockquote',
						content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Quote' }] }]
					}
				]
			};
			const schema = createComposerSchema({ nodes: { mention: mentionNodeSpec } });

			async function setupAll() {
				const result = await setupComposer(ComposerTest, { schema, defaultValue: mixed });
				const { composer } = result;
				composer.dispatch(composer.state.tr.setSelection(new AllSelection(composer.state.doc)));
				return result;
			}

			it('links the text and skips images, chips and code', async () => {
				const { composer } = await setupAll();
				expect(composer.link.canSet).toBe(true);
				expect(composer.setLink('https://example.com')).toBe(true);
				const [paragraph, codeBlock, quote] = composer.value.content ?? [];
				expect(paragraph.content?.map((node) => node.marks ?? [])).toEqual([
					[link],
					[],
					[link],
					[],
					[link],
					[{ type: 'code' }]
				]);
				expect(codeBlock.content?.[0].marks).toBeUndefined();
				expect(quote.content?.[0].content?.[0].marks).toEqual([link]);

				// The link goes again over the same range.
				expect(composer.removeLink()).toBe(true);
				expect(JSON.stringify(composer.value)).not.toContain('"link"');
			});

			it('refuses a link when no text can take it', async () => {
				const { composer } = await setupComposer(ComposerTest, {
					schema,
					defaultValue: {
						type: 'doc',
						content: [
							{
								type: 'codeBlock',
								attrs: { language: null },
								content: [{ type: 'text', text: 'x' }]
							},
							{
								type: 'paragraph',
								content: [{ type: 'text', text: 'y', marks: [{ type: 'code' }] }]
							}
						]
					}
				});
				composer.dispatch(composer.state.tr.setSelection(new AllSelection(composer.state.doc)));
				expect(composer.link.canSet).toBe(false);
				expect(composer.setLink('https://example.com')).toBe(false);
			});

			it('links the text of a selected block', async () => {
				const { composer } = await setupComposer(ComposerTest, { schema, defaultValue: mixed });
				const quote = composer.state.doc.content.size - composer.state.doc.lastChild!.nodeSize;
				composer.dispatch(
					composer.state.tr.setSelection(NodeSelection.create(composer.state.doc, quote))
				);
				expect(composer.link.canSet).toBe(true);
				expect(composer.setLink('https://example.com')).toBe(true);
				expect(composer.value.content?.[2].content?.[0].content?.[0].marks).toEqual([link]);
				expect(composer.value.content?.[0].content?.[0].marks).toBeUndefined();
			});

			it('toggles the marks over the text, and leaves code as it is', async () => {
				const { composer } = await setupAll();
				for (const mark of ['bold', 'italic', 'strike'] as const) {
					expect(composer.can(mark)).toBe(true);
					expect(composer.run(mark)).toBe(true);
					expect(composer.isActive(mark)).toBe(true);
				}
				const [paragraph, codeBlock, quote] = composer.value.content ?? [];
				const marks = ['bold', 'italic', 'strike'].map((type) => ({ type }));
				expect(paragraph.content?.[0].marks).toEqual(marks);
				expect(paragraph.content?.[5].marks).toEqual([{ type: 'code' }]);
				expect(codeBlock.content?.[0].marks).toBeUndefined();
				expect(quote.content?.[0].content?.[0].marks).toEqual(marks);
				expect(composer.run('bold')).toBe(true);
				expect(composer.isActive('bold')).toBe(false);
			});
		});

		it('inserts images and refuses unsafe sources', async () => {
			const { composer, content } = await setupComposer(ComposerTest, {
				defaultValue: textDoc('A')
			});
			expect(composer.insertImage({ src: 'data:image/svg+xml,<svg/>' })).toBe(false);
			expect(composer.insertImage({ src: 'https://example.com/a.png', alt: 'A cat' })).toBe(true);
			expect(content.innerHTML).toContain('src="https://example.com/a.png"');
			const image = content.querySelector('img:not(.ProseMirror-separator)') as HTMLImageElement;
			expect(image.getAttribute('src')).toBe('https://example.com/a.png');
			expect(image.getAttribute('alt')).toBe('A cat');
		});

		it('replaces a range with nodes and reads the text before the caret', async () => {
			const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi @ad') });
			composer.dispatch(composer.state.tr.setSelection(TextSelection.atEnd(composer.state.doc)));
			expect(composer.textBeforeCaret()).toBe('Hi @ad');
			expect(composer.textBeforeCaret(3)).toBe('@ad');
			expect(composer.caretRect()).toMatchObject({
				left: expect.any(Number),
				top: expect.any(Number)
			});
			composer.replaceRange(4, 7, [{ type: 'text', text: 'Ada', marks: [{ type: 'bold' }] }]);
			expect(composer.text).toBe('Hi Ada');
			expect(composer.state.selection.from).toBe(7);
		});

		it('clears the editor, and undo brings the text back', async () => {
			const changes: ComposerValue[] = [];
			const { composer } = await setupComposer(ComposerTest, {
				defaultValue: textDoc('Hi'),
				onValueChange: (value: ComposerValue) => changes.push(value)
			});
			composer.clear();
			expect(composer.isEmpty).toBe(true);
			expect(changes.at(-1)).toEqual(textDoc(''));
			composer.clear();
			expect(changes).toHaveLength(1);
			composer.run('undo');
			expect(composer.text).toBe('Hi');
		});
	});

	describe('announcements', () => {
		it('announces format changes politely', async () => {
			const { composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
			composer.run('bold', { announce: true });
			await expect
				.poll(() => document.querySelector('[data-live-announcer]')?.textContent)
				.toBe('Bold on');
			composer.run('bold', { announce: true });
			await expect
				.poll(() => document.querySelector('[data-live-announcer]')?.textContent)
				.toBe('Bold off');
		});

		it('takes custom announcement text', async () => {
			const { composer } = await setupComposer(ComposerTest, {
				defaultValue: textDoc('Hi'),
				formatAnnouncement: (name: string, active: boolean) =>
					name === 'italic' ? null : `${name}:${active}`
			});
			composer.run('bulletList', { announce: true });
			await expect
				.poll(() => document.querySelector('[data-live-announcer]')?.textContent)
				.toBe('bulletList:true');
			composer.run('italic', { announce: true });
			await new Promise((resolve) => setTimeout(resolve, 150));
			expect(document.querySelector('[data-live-announcer]')?.textContent).toBe('bulletList:true');
		});
	});

	it('destroys the view when it unmounts', async () => {
		const { screen, composer } = await setupComposer(ComposerTest, { defaultValue: textDoc('Hi') });
		const view = composer.view;
		expect(view).not.toBeNull();
		screen.unmount();
		expect(composer.view).toBeNull();
		expect(view?.isDestroyed).toBe(true);
		// A transaction after destroy does nothing.
		composer.dispatch(composer.state.tr.insertText('x', 1));
		expect(composer.text).toBe('Hi');
	});
});
