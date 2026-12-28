import { TextSelection } from '../../internal/editor/state/index.js';
import { flushSync } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { clipboardEvent, setupComposer } from '../../test-utils/composer.js';
import type {
	ComposerContext,
	ComposerSubmitDetail,
	ComposerValue
} from '../root/context.svelte.js';
import ComposerMentionTest from './composer-mention-test.svelte';
import { mentionPluginKey } from './plugin.js';

const chip = (id: string, label: string, trigger = '@', data: unknown = null) => ({
	type: 'mention',
	attrs: { trigger, id, label, data }
});

function doc(...inline: ComposerValue[]): ComposerValue {
	return { type: 'doc', content: [{ type: 'paragraph', content: inline }] };
}

function text(value: string): ComposerValue {
	return { type: 'text', text: value };
}

function popupOpen() {
	return document.querySelector('[data-mention-popup][data-state="open"]') !== null;
}

function options(): string[] {
	return Array.from(document.querySelectorAll('[data-mention-popup] [role="option"]')).map(
		(option) => option.textContent?.trim() ?? ''
	);
}

/** The chips of the document, as JSON attributes. */
function chips(composer: ComposerContext) {
	const found: Record<string, unknown>[] = [];
	composer.state.doc.descendants((node) => {
		if (node.type.name === 'mention') found.push({ ...node.attrs });
	});
	return found;
}

function caretAt(composer: ComposerContext, pos: number) {
	const view = composer.view;
	if (!view) throw new Error('No view');
	view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos)));
}

async function setup(props: Record<string, unknown> = {}) {
	const result = await setupComposer(ComposerMentionTest, props);
	await expect.poll(() => mentionPluginKey.get(result.composer.state)).toBeTruthy();
	return result;
}

beforeEach(async () => {
	// The pointer of an earlier test can rest where the popup opens.
	await userEvent.hover(document.body, { position: { x: 0, y: 0 } }).catch(() => {});
});

describe('Composer.Mention', () => {
	describe('Triggers', () => {
		it('opens the suggestions at a trigger, and filters them by the query', async () => {
			const { content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('Hi @');
			await expect.poll(popupOpen).toBe(true);
			expect(options()).toEqual(['Ana Gómez', 'Bruno Díaz', 'Carla Ruiz']);

			await userEvent.keyboard('br');
			await expect.poll(options).toEqual(['Bruno Díaz']);
			await userEvent.keyboard(' ');
			await expect.poll(popupOpen).toBe(false);
		});

		it('does not open in the middle of a word', async () => {
			const { content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('mail@example');
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
		});

		it('uses the suggestions of each trigger', async () => {
			const { content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('#');
			await expect.poll(options).toEqual(['design', 'release']);
			expect(document.querySelector('[data-mention-popup]')?.getAttribute('data-trigger')).toBe(
				'#'
			);
			await userEvent.keyboard(' /');
			await expect.poll(options).toEqual(['shrug']);
		});

		it('inserts a chip of each trigger', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('#rel');
			await expect.poll(options).toEqual(['release']);
			await userEvent.keyboard('{Enter}/');
			await expect.poll(options).toEqual(['shrug']);
			await userEvent.keyboard('{Tab}');
			expect(chips(composer)).toEqual([
				{ trigger: '#', id: 'topic:2', label: 'release', data: null },
				{ trigger: '/', id: 'cmd:shrug', label: 'shrug', data: null }
			]);
			expect(composer.text).toBe('#release /shrug ');
		});

		it('reads a change that comes with no key, as from a virtual keyboard', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			const view = composer.view;
			view?.dispatch(view.state.tr.insertText('@'));
			await expect.poll(popupOpen).toBe(true);
			view?.dispatch(view.state.tr.insertText('bru'));
			await expect.poll(options).toEqual(['Bruno Díaz']);
		});

		it('opens nothing for a change while the editor has no focus', async () => {
			const { composer } = await setup();
			composer.insertText('@an');
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
		});

		it('opens nothing in code', async () => {
			const { composer, content } = await setup({
				defaultValue: { type: 'doc', content: [{ type: 'codeBlock', content: [text('x ')] }] }
			});
			await userEvent.click(content);
			caretAt(composer, 3);
			composer.view?.dispatch(composer.state.tr.insertText('@'));
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
		});

		it('closes on blur', async () => {
			const { content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('@');
			await expect.poll(popupOpen).toBe(true);
			content.blur();
			await expect.poll(popupOpen).toBe(false);
		});
	});

	describe('Keyboard', () => {
		it('picks with Enter instead of sending, then Enter sends', async () => {
			const onSubmit = vi.fn<(detail: ComposerSubmitDetail) => void>();
			const onSelect = vi.fn();
			const { composer, content } = await setup({ onSubmit, onSelect });
			await userEvent.click(content);
			await userEvent.keyboard('Hi @an');
			await expect.poll(options).toEqual(['Ana Gómez']);
			await userEvent.keyboard('{Enter}');

			expect(onSubmit).not.toHaveBeenCalled();
			expect(onSelect).toHaveBeenCalledWith(
				expect.objectContaining({ trigger: '@', query: 'an', token: expect.any(Object) })
			);
			expect(popupOpen()).toBe(false);
			expect(composer.value).toEqual(doc(text('Hi '), chip('user:1', 'Ana Gómez'), text(' ')));
			// The caret is after the space.
			expect(composer.state.selection.head).toBe(composer.state.doc.content.size - 1);

			await userEvent.keyboard('{Enter}');
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(onSubmit.mock.calls[0][0].text).toBe('Hi @Ana Gómez ');
		});

		it('adds a new line with Shift+Enter, and picks and sends nothing', async () => {
			const onSubmit = vi.fn();
			const { composer, content } = await setup({ onSubmit });
			await userEvent.click(content);
			await userEvent.keyboard('@an');
			await expect.poll(popupOpen).toBe(true);
			await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
			await expect.poll(popupOpen).toBe(false);
			expect(composer.text).toBe('@an\n');
			expect(chips(composer)).toEqual([]);
			expect(onSubmit).not.toHaveBeenCalled();
		});

		it('picks nothing when the Enter of Shift+Enter comes with no Shift, as on iOS', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('@an');
			await expect.poll(popupOpen).toBe(true);
			await userEvent.keyboard('{Shift>}');
			// The key that the editor makes for the handlers: it has no modifier.
			const enter = new KeyboardEvent('keydown', { key: 'Enter' });
			composer.view!.someProp('handleKeyDown', (handle) => handle(composer.view!, enter));
			await userEvent.keyboard('{/Shift}');
			expect(composer.text).toBe('@an\n');
			expect(chips(composer)).toEqual([]);
		});

		it('moves the active option with the arrows and picks it with Tab', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('@');
			await expect.poll(popupOpen).toBe(true);
			await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{ArrowDown}');
			await userEvent.keyboard('{Tab}');
			expect(chips(composer)).toEqual([
				{ trigger: '@', id: 'user:3', label: 'Carla Ruiz', data: null }
			]);
			// The focus stays in the editor.
			expect(document.activeElement).toBe(content);
		});

		it('closes on Escape and keeps the text', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('@an');
			await expect.poll(popupOpen).toBe(true);
			await userEvent.keyboard('{Escape}');
			await expect.poll(popupOpen).toBe(false);
			expect(composer.text).toBe('@an');
			// The same mention stays closed while the user types on.
			await userEvent.keyboard('a');
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
		});

		it('picks an option with a press, and keeps the focus in the editor', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('@');
			await expect.poll(options).toHaveLength(3);
			const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')][1];
			await userEvent.click(option);
			expect(chips(composer)).toEqual([
				{ trigger: '@', id: 'user:2', label: 'Bruno Díaz', data: null }
			]);
			expect(document.activeElement).toBe(content);
		});
	});

	describe('Chips', () => {
		it('renders a chip as a non-editable element with its data attributes and text', async () => {
			const { content } = await setup({
				defaultValue: doc(text('Hi '), chip('user:1', 'Ana', '@', { team: 'design' }))
			});
			const element = content.querySelector<HTMLElement>('[data-mention-token]');
			expect(element?.tagName).toBe('SPAN');
			expect(element?.getAttribute('data-trigger')).toBe('@');
			expect(element?.getAttribute('data-id')).toBe('user:1');
			expect(element?.getAttribute('data-label')).toBe('Ana');
			expect(element?.getAttribute('data-mention-data')).toBe('{"team":"design"}');
			expect(element?.getAttribute('contenteditable')).toBe('false');
			expect(element?.textContent).toBe('@Ana');
		});

		it('deletes a whole chip with one Backspace, and with one Delete', async () => {
			const { composer, content } = await setup({
				defaultValue: doc(text('a'), chip('user:1', 'Ana'), text('b'))
			});
			await userEvent.click(content);
			caretAt(composer, 3);
			await userEvent.keyboard('{Backspace}');
			expect(composer.value).toEqual(doc(text('ab')));

			composer.setValue(doc(text('a'), chip('user:1', 'Ana'), text('b')));
			caretAt(composer, 2);
			await userEvent.keyboard('{Delete}');
			expect(composer.value).toEqual(doc(text('ab')));
		});

		it('moves the caret over a chip in one step', async () => {
			const { composer, content } = await setup({
				defaultValue: doc(text('a'), chip('user:1', 'Ana'), text('b'))
			});
			await userEvent.click(content);
			caretAt(composer, 3);
			await userEvent.keyboard('{ArrowLeft}');
			expect(composer.state.selection.head).toBe(2);
			await userEvent.keyboard('{ArrowRight}');
			expect(composer.state.selection.head).toBe(3);
		});

		it('keeps a chip through a copy and a paste', async () => {
			const { composer, content } = await setup({
				defaultValue: doc(text('Hi '), chip('user:1', 'Ana', '@', { team: 'design' }))
			});
			await userEvent.click(content);
			const view = composer.view;
			if (!view) throw new Error('No view');
			view.dispatch(
				view.state.tr.setSelection(
					TextSelection.create(view.state.doc, 1, view.state.doc.content.size - 1)
				)
			);
			const data = new DataTransfer();
			content.dispatchEvent(clipboardEvent('copy', data));
			expect(data.getData('text/plain')).toBe('Hi @Ana');
			caretAt(composer, view.state.doc.content.size - 1);
			content.dispatchEvent(clipboardEvent('paste', data));
			expect(chips(composer)).toEqual([
				{ trigger: '@', id: 'user:1', label: 'Ana', data: { team: 'design' } },
				{ trigger: '@', id: 'user:1', label: 'Ana', data: { team: 'design' } }
			]);
		});

		it('turns pasted markup into chips, for the triggers of the root only', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			const data = new DataTransfer();
			data.setData('text/plain', 'Ask @[Ana](user:1) about #[design](topic:1) $[x](y)');
			content.dispatchEvent(clipboardEvent('paste', data));
			expect(composer.value).toEqual(
				doc(
					text('Ask '),
					chip('user:1', 'Ana'),
					text(' about '),
					chip('topic:1', 'design', '#'),
					text(' $[x](y)')
				)
			);
		});

		it('pastes markup as text with pasteMarkup off', async () => {
			const { composer, content } = await setup({ pasteMarkup: false });
			await userEvent.click(content);
			const data = new DataTransfer();
			data.setData('text/plain', 'Ask @[Ana](user:1)');
			content.dispatchEvent(clipboardEvent('paste', data));
			expect(composer.value).toEqual(doc(text('Ask @[Ana](user:1)')));
		});

		// Not in WebKit: it writes to the clipboard of the machine, and the WebKit of the tests loses
		// the HTML of a copy on Linux.
		const webkit = /WebKit/.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent);
		describe.skipIf(webkit)('with real keys', () => {
			/** Copies the text from a field, as from another application. */
			async function copyFromField(value: string) {
				const field = document.createElement('textarea');
				field.value = value;
				document.body.append(field);
				field.focus();
				field.select();
				await userEvent.keyboard('{Control>}c{/Control}');
				field.remove();
			}

			it('keeps a chip through a copy, a cut and a paste', async () => {
				const ana = chip('user:1', 'Ana', '@', { team: 'design' });
				const { composer, content } = await setup({ defaultValue: doc(text('Hi '), ana) });
				await userEvent.click(content);
				await userEvent.keyboard('{Control>}a{/Control}{Control>}c{/Control}{ArrowRight}');
				await userEvent.keyboard('{Control>}v{/Control}');
				await expect.poll(() => chips(composer)).toEqual([ana.attrs, ana.attrs]);

				await userEvent.keyboard('{Control>}a{/Control}{Control>}x{/Control}');
				await expect.poll(() => composer.isEmpty).toBe(true);
				await userEvent.keyboard('{Control>}v{/Control}');
				await expect.poll(() => chips(composer)).toEqual([ana.attrs, ana.attrs]);
			});

			it('turns markup into chips, and leaves it as text with pasteMarkup off', async () => {
				for (const pasteMarkup of [true, false]) {
					const { screen, composer, content } = await setup({ pasteMarkup });
					await copyFromField('Ask @[Ana](user:1)');
					await userEvent.click(content);
					await userEvent.keyboard('{Control>}v{/Control}');
					await expect
						.poll(() => composer.value)
						.toEqual(
							pasteMarkup
								? doc(text('Ask '), chip('user:1', 'Ana'))
								: doc(text('Ask @[Ana](user:1)'))
						);
					screen.unmount();
				}
			});
		});

		it('renders the content of a chip from a snippet', async () => {
			const { composer, content } = await setup({
				customChip: true,
				defaultValue: doc(chip('user:1', 'Ana'))
			});
			const element = content.querySelector<HTMLElement>('[data-mention-token]');
			expect(element?.getAttribute('contenteditable')).toBe('false');
			expect(element?.getAttribute('data-trigger')).toBe('@');
			const inner = element?.querySelector('[data-testid="chip-content"]');
			expect(inner?.textContent).toBe('@Ana');
			// The snippet is mounted again for a new chip, and the old one goes.
			composer.setValue(doc(chip('user:2', 'Bruno')));
			flushSync();
			await expect
				.poll(() => content.querySelector('[data-testid="chip-content"]')?.textContent)
				.toBe('@Bruno');
			expect(content.querySelectorAll('[data-testid="chip-content"]')).toHaveLength(1);
		});
	});

	describe('Async', () => {
		it('shows the loading state, then the results or the empty state', async () => {
			let resolve: (items: { id: string; label: string }[]) => void = () => {};
			const items = vi.fn(
				(query: string) =>
					new Promise<{ id: string; label: string }[]>((done) => {
						resolve = (list) => done(list.filter((item) => item.label.includes(query)));
					})
			);
			const { composer, content } = await setup({
				triggers: [{ char: '@', items, debounce: 0 }]
			});
			await userEvent.click(content);
			await userEvent.keyboard('@a');
			await expect.poll(() => document.querySelector('[data-mention-loading]')).toBeTruthy();
			expect(document.querySelector('[data-mention-popup]')?.hasAttribute('data-loading')).toBe(
				true
			);
			resolve([{ id: 'user:9', label: 'ada' }]);
			await expect.poll(options).toEqual(['ada']);
			await userEvent.keyboard('{Enter}');
			expect(chips(composer)).toEqual([{ trigger: '@', id: 'user:9', label: 'ada', data: null }]);

			await userEvent.keyboard('@zz');
			await expect.poll(() => items.mock.calls.at(-1)?.[0]).toBe('zz');
			resolve([{ id: 'user:9', label: 'ada' }]);
			await expect
				.poll(() => document.querySelector('[data-mention-empty]')?.textContent)
				.toBe('No match for zz');
		});
	});

	describe('Loading', () => {
		it('does not send on Enter while the suggestions load', async () => {
			let resolve: (items: { id: string; label: string }[]) => void = () => {};
			const items = vi.fn(
				() =>
					new Promise<{ id: string; label: string }[]>((done) => {
						resolve = done;
					})
			);
			const onSubmit = vi.fn();
			const { composer, content } = await setup({
				triggers: [{ char: '@', items, debounce: 0 }],
				onSubmit
			});
			await userEvent.click(content);
			await userEvent.keyboard('hi @a');
			await expect.poll(() => document.querySelector('[data-mention-loading]')).toBeTruthy();
			await userEvent.keyboard('{Enter}');
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.state.doc.childCount).toBe(1);
			expect(composer.text).toBe('hi @a');

			// Tab stays too: it would leave the composer with `@a` as text.
			await userEvent.keyboard('{Tab}');
			expect(document.activeElement).toBe(content);
			expect(composer.text).toBe('hi @a');

			// With the results in, Enter picks one; after that Enter sends.
			resolve([{ id: 'user:9', label: 'ada' }]);
			await expect.poll(options).toEqual(['ada']);
			await userEvent.keyboard('{Enter}');
			expect(onSubmit).not.toHaveBeenCalled();
			await userEvent.keyboard('{Enter}');
			expect(onSubmit).toHaveBeenCalledTimes(1);
		});
	});

	describe('A failed request, or one with no answer', () => {
		it.each([
			['Enter after a failure', true, '{Enter}'],
			['Escape and Enter when no answer comes', false, '{Escape}{Enter}']
		])('sends with %s', async (_name, fails, keys) => {
			let reject: (error: unknown) => void = () => {};
			const items = vi.fn(() => new Promise<object[]>((_, no) => (reject = no)));
			const onSubmit = vi.fn();
			const { content } = await setup({
				triggers: [{ char: '@', items, debounce: 0 }],
				onSubmit
			});
			await userEvent.click(content);
			await userEvent.keyboard('hi @a');
			await expect.poll(() => items.mock.calls.length).toBeGreaterThan(0);
			if (fails) {
				reject(new Error('offline'));
				await expect
					.poll(() => document.querySelector('[data-mention-popup]')?.hasAttribute('data-error'))
					.toBe(true);
			}
			await userEvent.keyboard(keys);
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(onSubmit.mock.calls[0][0].text).toBe('hi @a');
		});
	});

	describe('Closing', () => {
		it('keeps the options on screen while the popup plays its exit', async () => {
			const style = document.createElement('style');
			style.textContent =
				'@keyframes hk-test-exit { from { opacity: 1 } to { opacity: 0.5 } } [data-mention-popup][data-exiting] { animation: hk-test-exit 600ms linear; }';
			document.head.append(style);
			try {
				const { content } = await setup();
				await userEvent.click(content);
				await userEvent.keyboard('@');
				await expect.poll(options).toEqual(['Ana Gómez', 'Bruno Díaz', 'Carla Ruiz']);
				await userEvent.keyboard('{Enter}');
				await expect
					.poll(() => document.querySelector('[data-mention-popup][data-exiting]'))
					.toBeTruthy();
				expect(options()).toEqual(['Ana Gómez', 'Bruno Díaz', 'Carla Ruiz']);
				await expect.poll(() => document.querySelector('[data-mention-popup]')).toBeNull();
			} finally {
				style.remove();
			}
		});
	});

	describe('IME', () => {
		it('reads no trigger during a composition, and reads it when the composition ends', async () => {
			const { composer, content } = await setup();
			await userEvent.click(content);
			content.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
			const view = composer.view;
			view?.dispatch(view.state.tr.insertText('@an'));
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
			// A key of the composition is not used by the list.
			const enter = new KeyboardEvent('keydown', {
				key: 'Enter',
				keyCode: 229,
				bubbles: true,
				cancelable: true
			});
			content.dispatchEvent(enter);
			expect(chips(composer)).toEqual([]);

			content.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '' }));
			await expect.poll(popupOpen).toBe(true);
			expect(options()).toEqual(['Ana Gómez']);
		});
	});

	describe('Accessibility', () => {
		it('points the textbox to the list and the active option while the list shows', async () => {
			const { content } = await setup();
			expect(content.getAttribute('role')).toBe('textbox');
			expect(content.getAttribute('aria-autocomplete')).toBe('list');
			expect(content.hasAttribute('aria-controls')).toBe(false);
			expect(content.hasAttribute('aria-haspopup')).toBe(false);

			await userEvent.click(content);
			await userEvent.keyboard('@');
			await expect.poll(popupOpen).toBe(true);
			expect(content.getAttribute('role')).toBe('textbox');
			expect(content.getAttribute('aria-haspopup')).toBe('listbox');
			const listbox = document.getElementById(content.getAttribute('aria-controls') ?? '');
			expect(listbox?.getAttribute('role')).toBe('listbox');
			const active = () =>
				document.getElementById(content.getAttribute('aria-activedescendant') ?? '')?.textContent;
			expect(active()).toBe('Ana Gómez');
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(active).toBe('Bruno Díaz');
			expect(content.hasAttribute('data-mention-open')).toBe(true);
			expect(await axeViolations()).toBe('');

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => content.hasAttribute('aria-controls')).toBe(false);
			expect(content.hasAttribute('aria-activedescendant')).toBe(false);
			expect(content.hasAttribute('aria-haspopup')).toBe(false);
			expect(content.getAttribute('aria-autocomplete')).toBe('list');
		});
	});

	describe('Cleanup', () => {
		it('removes its plugin and its attributes when it unmounts', async () => {
			const { composer, content, screen } = await setup();
			await userEvent.click(content);
			await userEvent.keyboard('@');
			await expect.poll(popupOpen).toBe(true);

			await screen.rerender({ mounted: false });
			await expect.poll(() => mentionPluginKey.get(composer.state)).toBeUndefined();
			await expect.poll(popupOpen).toBe(false);
			expect(content.hasAttribute('aria-autocomplete')).toBe(false);
			expect(content.hasAttribute('aria-controls')).toBe(false);

			await userEvent.keyboard(' @b');
			await new Promise((resolve) => setTimeout(resolve, 50));
			expect(popupOpen()).toBe(false);
		});

		it('unmounts with no error', async () => {
			const error = vi.spyOn(console, 'error');
			const { screen, content } = await setup({
				customChip: true,
				defaultValue: doc(chip('1', 'A'))
			});
			await userEvent.click(content);
			screen.unmount();
			expect(error).not.toHaveBeenCalled();
			error.mockRestore();
		});
	});
});
