import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { cdp, server, userEvent } from 'vitest/browser';
import { Selection } from '../../internal/editor/state/index.js';
import { setupComposer, textDoc } from '../../test-utils/composer.js';
import type { ComposerContext } from './context.svelte.js';
import ComposerSpreadTest from './composer-spread-test.svelte';

/** Props of the composer that a parent can change while the user types. */
const CHANGES: [string, object, object][] = [
	['an attribute', { 'data-n': 1 }, { 'data-n': 2 }],
	['the placeholder', { placeholder: 'One' }, { placeholder: 'Two' }],
	['the limit', { maxLength: 100 }, { maxLength: 50 }],
	['the send button', { hasSendButton: true }, { hasSendButton: false }],
	['a callback', { onSubmit: () => {} }, { onSubmit: () => {} }]
];

const VALUES: [string, object, string][] = [
	['no value', {}, ''],
	['a value', { value: textDoc('Hello ') }, 'Hello '],
	['a default value', { defaultValue: textDoc('Hello ') }, 'Hello ']
];

const setup = (more: object, counts = false) => setupComposer(ComposerSpreadTest, { more, counts });

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

function caretAtEnd(composer: ComposerContext, content: HTMLElement) {
	content.focus();
	composer.view?.dispatch(composer.state.tr.setSelection(Selection.atEnd(composer.state.doc)));
}

/** A composition made by hand, as an engine makes it: the events and the changes of the text. */
function startComposition(content: HTMLElement) {
	const event = (type: string, data = '') =>
		content.dispatchEvent(new CompositionEvent(type, { data, bubbles: true }));
	event('compositionstart');
	const selection = getSelection()!;
	let node = selection.anchorNode!;
	let offset = selection.anchorOffset;
	if (node.nodeType !== Node.TEXT_NODE) {
		const text = document.createTextNode('');
		node.insertBefore(text, node.childNodes[offset] ?? null);
		node = text;
		offset = 0;
	}
	let length = 0;
	return {
		node: node as Text,
		async update(text: string) {
			event('compositionupdate', text);
			(node as Text).replaceData(offset, length, text);
			length = text.length;
			selection.collapse(node, offset + length);
			content.dispatchEvent(
				new InputEvent('input', { inputType: 'insertCompositionText', data: text, bubbles: true })
			);
			await settle();
		},
		async end(text: string) {
			event('compositionend', text);
			await settle();
		}
	};
}

describe('Composer.Root with a spread that changes', () => {
	describe.each(VALUES)('from %s', (_, value, start) => {
		it.each(CHANGES)('keeps the typed text and the caret when %s changes', async (_, a, b) => {
			const { screen, composer, content } = await setup({ ...value, ...a });
			caretAtEnd(composer, content);
			await userEvent.keyboard('ab');
			await screen.rerender({ more: { ...value, ...b } });
			await settle();
			expect(content.textContent).toBe(`${start}ab`);
			await userEvent.keyboard('cd');
			await expect.poll(() => content.textContent).toBe(`${start}abcd`);
			expect(composer.state.doc.textContent).toBe(`${start}abcd`);
			composer.run('undo');
			expect(composer.state.doc.textContent).toBe(start);
		});

		it.each(CHANGES)('does not disturb a composition when %s changes', async (_, a, b) => {
			const { screen, composer, content } = await setup({ ...value, ...a });
			caretAtEnd(composer, content);
			const input = startComposition(content);
			await input.update('に');
			await screen.rerender({ more: { ...value, ...b } });
			await settle();
			// The input method keeps its text only in the same node, with the caret at its place.
			expect(composer.view?.composing).toBe(true);
			expect(content.contains(input.node)).toBe(true);
			expect(getSelection()?.anchorNode).toBe(input.node);
			expect(getSelection()?.anchorOffset).toBe(input.node.length);
			expect(composer.state.doc.textContent).toBe(`${start}に`);
			await input.update('にほ');
			await screen.rerender({ more: { ...value, ...a } });
			await input.update('日本');
			await input.end('日本');
			expect(content.textContent).toBe(`${start}日本`);
			expect(composer.state.doc.textContent).toBe(`${start}日本`);
			await userEvent.keyboard('x');
			await expect.poll(() => composer.state.doc.textContent).toBe(`${start}日本x`);
		});

		it('keeps the text when the parent changes a prop at each change', async () => {
			const { composer, content } = await setup(value, true);
			caretAtEnd(composer, content);
			await userEvent.keyboard('abc');
			await expect.poll(() => composer.state.doc.textContent).toBe(`${start}abc`);
			const input = startComposition(content);
			for (const text of ['に', 'にほ', '日本']) {
				await input.update(text);
				expect(composer.view?.composing).toBe(true);
				expect(content.contains(input.node)).toBe(true);
			}
			await input.end('日本');
			expect(content.textContent).toBe(`${start}abc日本`);
			expect(composer.state.doc.textContent).toBe(`${start}abc日本`);
			expect(composer.placeholder).not.toBe('0 changes');
		});

		it.each(['disabled', 'readonly'])('keeps the text when it becomes %s', async (prop) => {
			const { screen, composer, content } = await setup({ ...value });
			caretAtEnd(composer, content);
			await userEvent.keyboard('ab');
			const input = startComposition(content);
			await input.update('に');
			await screen.rerender({ more: { ...value, [prop]: true } });
			await settle();
			await input.end('に');
			expect(content.getAttribute('contenteditable')).toBe('false');
			expect(composer.state.doc.textContent).toBe(`${start}abに`);
			await screen.rerender({ more: { ...value, [prop]: false } });
			await settle();
			expect(content.getAttribute('contenteditable')).toBe('true');
			expect(content.textContent).toBe(`${start}abに`);
		});
	});

	it.runIf(server.browser === 'chromium')(
		'does not disturb the real input method of the browser',
		async () => {
			const compose = (text: string) =>
				cdp().send('Input.imeSetComposition', {
					text,
					selectionStart: text.length,
					selectionEnd: text.length
				});
			// The same object each time: a new one is a new value from the parent.
			const value = textDoc('Hi ');
			const { screen, composer, content } = await setup({ value, 'data-n': 0 });
			const ended: string[] = [];
			content.addEventListener('compositionend', (event) => ended.push(event.data));
			caretAtEnd(composer, content);
			for (const [index, text] of ['に', 'にほ', 'にほん'].entries()) {
				await compose(text);
				await screen.rerender({
					more: { value, 'data-n': index + 1, placeholder: text }
				});
				await settle();
				expect(content.textContent).toBe(`Hi ${text}`);
				expect(composer.state.doc.textContent).toBe(`Hi ${text}`);
				expect(composer.view?.composing).toBe(true);
			}
			expect(ended).toEqual([]);
			await cdp().send('Input.insertText', { text: '日本' });
			await expect.poll(() => composer.state.doc.textContent).toBe('Hi 日本');
			expect(content.textContent).toBe('Hi 日本');
		}
	);

	it('follows the parent when it passes a different value', async () => {
		const { screen, composer, content } = await setup({ value: textDoc('One') });
		caretAtEnd(composer, content);
		await userEvent.keyboard('ab');
		await screen.rerender({ more: { value: textDoc('Two') } });
		flushSync();
		expect(content.textContent).toBe('Two');
		await screen.rerender({ more: { value: textDoc('One') } });
		await expect.poll(() => composer.state.doc.textContent).toBe('One');
	});
});
