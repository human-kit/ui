import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { imageFile, setupComposer, textDoc } from '../../test-utils/composer.js';
import type { ComposerRootProps } from '../types.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerValue } from './context.svelte.js';
import { TEXT_END } from '../../test-utils/keys.js';

// The editor reads the name of the browser when it loads.
const WEBKIT = vi.hoisted(() => {
	// Read before the change: WebKit is the engine that runs, whatever the name says.
	const webkit =
		!navigator.userAgent.includes('Chrome') && !navigator.userAgent.includes('Firefox');
	const phone = {
		userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/133.0.0.0 Safari/537.36',
		platform: 'Linux armv81',
		maxTouchPoints: 5
	};
	for (const [name, value] of Object.entries(phone))
		Object.defineProperty(navigator, name, { value, configurable: true });
	return webkit;
});

const fire = (target: HTMLElement, type: string, key: string, code = '', shiftKey = false) =>
	target.dispatchEvent(
		new KeyboardEvent(type, {
			...{ key, code, shiftKey, bubbles: true, cancelable: true },
			keyCode: key === 'Enter' ? 13 : 229
		})
	);
const press = (target: HTMLElement, key = 'Unidentified') => {
	fire(target, 'keydown', key);
	fire(target, 'keyup', key);
};
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const paragraph = (text: string) => ({
	type: 'paragraph',
	content: [{ type: 'text', text }]
});
const list = (text: string): ComposerValue => ({
	type: 'doc',
	content: [
		{ type: 'bulletList', content: [{ type: 'listItem', content: [paragraph(text)] }] }
	] as ComposerValue['content']
});

async function setup(defaultValue: ComposerValue, props: Partial<ComposerRootProps> = {}) {
	const onSubmit = vi.fn();
	const { composer, content } = await setupComposer(ComposerTest, {
		submitOn: 'enter',
		onSubmit,
		defaultValue,
		...props
	});
	await userEvent.click(content);
	await userEvent.keyboard(TEXT_END);
	// A letter of a real keyboard, that the input method took and sent again.
	press(content);
	fire(content, 'keyup', 'i', 'KeyI');
	return { composer, content, onSubmit };
}

/**
 * The Enter of a USB keyboard while Gboard corrects the word, as recorded with Chrome 133 on
 * Android 16: it deletes the word, writes the new one and starts a paragraph, all in 1 ms.
 */
async function enter(
	target: HTMLElement,
	[word, corrected]: [string, string],
	{ shift = false, late = false, moves = true } = {}
) {
	if (shift) fire(target, 'keydown', 'Shift', 'ShiftLeft', true);
	if (!late) fire(target, 'keyup', 'Enter', 'Enter', shift);
	fire(target, 'keydown', 'Unidentified');
	target.dispatchEvent(
		new InputEvent('beforeinput', { inputType: 'deleteContentBackward', bubbles: true })
	);
	for (let i = 0; i < word.length; i++) document.execCommand('delete');
	fire(target, 'keyup', 'Unidentified');
	fire(target, 'keydown', 'Unidentified');
	document.execCommand('insertText', false, corrected);
	fire(target, 'keyup', 'Unidentified');
	press(target);
	fire(target, 'keydown', 'Enter');
	document.execCommand('insertParagraph');
	if (!moves) getSelection()?.collapse(target.firstElementChild, 1);
	fire(target, 'keyup', 'Enter');
	if (late) fire(target, 'keyup', 'Enter', 'Enter', shift);
	if (shift) fire(target, 'keyup', 'Shift', 'ShiftLeft');
	await wait(80);
}

describe('Composer: Enter while the input method corrects the word', () => {
	it.each<[string, string, string]>([
		['the same length', 'hi', 'Hi'],
		['a longer word', 'dont', "don't"],
		['a shorter word', 'hellooo', 'hello'],
		['one letter less', 'thee', 'the'],
		['another word', 'abc', 'xyz'],
		['two words', 'alot', 'a lot']
	])('sends the corrected word: %s', async (_name, word, corrected) => {
		const { composer, content, onSubmit } = await setup(textDoc(`so ${word}`));
		await enter(content, [word, corrected]);
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(onSubmit.mock.calls[0][0].text).toBe(`so ${corrected}`);
		expect(composer.state.doc.childCount).toBe(1);
	});

	it('sends when the release of the real key comes after the paragraph', async () => {
		const { content, onSubmit } = await setup(textDoc('teh'));
		await enter(content, ['teh', 'the'], { late: true });
		expect(onSubmit.mock.calls[0][0].text).toBe('the');
	});

	it('adds a line with Shift+Enter, and the next text goes there', async () => {
		const { composer, content, onSubmit } = await setup(textDoc('teh'));
		await enter(content, ['teh', 'the'], { shift: true });
		expect(composer.text).toBe('the\n');
		expect(composer.state.selection.from).toBe(composer.state.doc.content.size - 1);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it.each([
		['Enter', 'the cat', 1],
		['Shift+Enter', 'the\n cat', 0]
	])('keeps the text after the caret: %s', async (key, text, sends) => {
		const { composer, content, onSubmit } = await setup(textDoc('teh cat'));
		await userEvent.keyboard('{ArrowLeft>4/}');
		await enter(content, ['teh', 'the'], { shift: key !== 'Enter' });
		expect(onSubmit).toHaveBeenCalledTimes(sends);
		expect(composer.text).toBe(text);
	});

	it.each([
		['the', false],
		["don't", false],
		['the', true],
		["don't", true]
	])('waits for a browser that did not move the caret: %s, Shift %s', async (word, shift) => {
		const { composer, content, onSubmit } = await setup(textDoc('teh'));
		await enter(content, ['teh', word], { shift, moves: false });
		expect(onSubmit).toHaveBeenCalledTimes(shift ? 0 : 1);
		expect(composer.text).toBe(shift ? `${word}\n` : word);
		const { doc, selection } = composer.state;
		expect(selection.from).toBe(doc.content.size - 1);
	});

	it('sends from a list', async () => {
		const { content, onSubmit } = await setup(list('teh'));
		await enter(content, ['teh', 'the']);
		expect(onSubmit.mock.calls[0][0].value).toEqual(list('the'));
	});

	it('starts the next item of a list with Shift+Enter', async () => {
		const { composer, content, onSubmit } = await setup(list('teh'));
		await enter(content, ['teh', 'the'], { shift: true });
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.state.doc.childCount).toBe(1);
		expect(composer.state.doc.firstChild?.childCount).toBe(2);
		expect(composer.text).toBe('the\n');
	});

	it('keeps the corrected word and adds no line while a send must wait', async () => {
		const upload = () => new Promise<string>(() => {});
		const { composer, content, onSubmit } = await setup(textDoc('teh'), { upload });
		composer.uploadFiles([imageFile()]);
		await expect.poll(() => composer.uploading).toBe(true);
		await enter(content, ['teh', 'the']);
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.text).toBe('the');
	});

	it.each(['mod+enter', 'none'] as const)("starts a block with '%s'", async (submitOn) => {
		const { composer, content, onSubmit } = await setup(textDoc('teh'), { submitOn });
		await enter(content, ['teh', 'the']);
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.text).toBe('the\n');
	});
});

/** The Enter of Gboard with no correction: the key, then the edit, if nothing prevents it. */
async function screenEnter(target: HTMLElement, command: 'insertParagraph' | 'insertLineBreak') {
	press(target);
	fire(target, 'keydown', 'Enter');
	const init = { inputType: command, bubbles: true, cancelable: true };
	// `execCommand` gives no `beforeinput`, and a keyboard does.
	if (target.dispatchEvent(new InputEvent('beforeinput', init))) document.execCommand(command);
	fire(target, 'keyup', 'Enter');
	await wait(80);
}

// Gboard runs with Chrome and Firefox. The `execCommand` of WebKit gives `beforeinput` too, thus
// this simulation does not hold there. The iPhone run of `composer-blocks` covers WebKit.
describe.skipIf(WEBKIT)('Composer: the way out of a code block with an on-screen keyboard', () => {
	const code: ComposerValue = {
		type: 'doc',
		content: [{ type: 'codeBlock', content: [{ type: 'text', text: 'a' }] }]
	};

	it.each([
		['enter', 'insertParagraph'],
		['none', 'insertParagraph'],
		['enter', 'insertLineBreak']
	] as const)("leaves on the second empty line with '%s' and %s", async (submitOn, command) => {
		const { composer, content, onSubmit } = await setup(code, { submitOn });
		await screenEnter(content, command);
		await screenEnter(content, command);
		expect(composer.text).toBe('a\n\n');
		await screenEnter(content, command);
		document.execCommand('insertText', false, 'b');
		await expect.poll(() => composer.text).toBe('a\nb');
		expect(composer.state.doc.childCount).toBe(2);
		expect(composer.state.doc.lastChild?.type.name).toBe('paragraph');
		expect(onSubmit).not.toHaveBeenCalled();
	});
});
