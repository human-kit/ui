import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { setupComposer, textDoc } from '../../test-utils/composer.js';
import type { ComposerRootProps } from '../types.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerValue } from './context.svelte.js';
import { TEXT_END } from '../../test-utils/keys.js';

type Key = KeyboardEventInit & { keyCode?: number };

function fire(target: HTMLElement, type: 'keydown' | 'keyup', init: Key) {
	const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init });
	target.dispatchEvent(event);
	return event;
}

// What Chrome on Android sends, as recorded on a phone with Gboard.

/** A letter of the on-screen keyboard. */
function screenLetter(target: HTMLElement) {
	fire(target, 'keydown', { key: 'Unidentified', keyCode: 229 });
	fire(target, 'keyup', { key: 'Unidentified', keyCode: 229 });
}

/** Enter of the on-screen keyboard: an event for the word that ends, then the key. */
function screenEnter(target: HTMLElement, init: Key = {}) {
	screenLetter(target);
	fire(target, 'keydown', { key: 'Enter', keyCode: 13, ...init });
	fire(target, 'keyup', { key: 'Enter', keyCode: 13, ...init });
}

const enter = { key: 'Enter', code: 'Enter', keyCode: 13 };

const list: ComposerValue = {
	type: 'doc',
	content: [
		{
			type: 'bulletList',
			content: [
				{
					type: 'listItem',
					content: [{ type: 'paragraph', content: textDoc('a').content![0].content }]
				}
			]
		}
	]
};
const code: ComposerValue = {
	type: 'doc',
	content: [{ type: 'codeBlock', content: [{ type: 'text', text: 'a' }] }]
};
const quote: ComposerValue = {
	type: 'doc',
	content: [{ type: 'blockquote', content: textDoc('a').content }]
};

async function setup(props: Partial<ComposerRootProps> = {}) {
	const onSubmit = vi.fn();
	const { composer, content } = await setupComposer(ComposerTest, {
		submitOn: 'enter',
		onSubmit,
		defaultValue: textDoc('Hi'),
		...props
	});
	await userEvent.click(content);
	await userEvent.keyboard(TEXT_END);
	// The keys of the tests come from a real keyboard. The user of a phone starts without one.
	for (let i = 0; i < 3; i++) screenLetter(content);
	return { composer, content, onSubmit };
}

describe('Composer: Enter of an on-screen keyboard', () => {
	beforeEach(() => {
		vi.spyOn(navigator, 'maxTouchPoints', 'get').mockReturnValue(5);
		vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Linux armv81');
		vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Android 16');
	});
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("starts a new block with 'enter', and the button sends", async () => {
		const { composer, content, onSubmit } = await setup();
		expect(content.getAttribute('enterkeyhint')).toBe('enter');
		screenEnter(content);
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.state.doc.childCount).toBe(2);
		// The Shift that the keyboard turns on for a new sentence changes nothing.
		screenEnter(content, { shiftKey: true });
		expect(composer.state.doc.childCount).toBe(3);
		expect(composer.submit()).toBe(true);
		expect(onSubmit).toHaveBeenCalledTimes(1);
	});

	it.each([
		['a list', list],
		['a quote', quote],
		['code', code]
	])('continues %s', async (_name, defaultValue) => {
		const { composer, content, onSubmit } = await setup({ defaultValue });
		screenEnter(content);
		expect(composer.text).toBe('a\n');
		expect(composer.state.doc.childCount).toBe(1);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('sends when the application has no send button', async () => {
		const { composer, content, onSubmit } = await setup({ hasSendButton: false });
		expect(content.getAttribute('enterkeyhint')).toBe('send');
		screenEnter(content);
		screenEnter(content, { shiftKey: true });
		expect(onSubmit).toHaveBeenCalledTimes(2);
		expect(composer.state.doc.childCount).toBe(1);
	});

	it('adds no line for an empty message when the application has no send button', async () => {
		const props = { hasSendButton: false, defaultValue: textDoc(' ') };
		const { composer, content, onSubmit } = await setup(props);
		screenEnter(content);
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.state.doc.childCount).toBe(1);
	});

	it('still sends from a real keyboard on a phone or a tablet', async () => {
		const { composer, content, onSubmit } = await setup();
		await userEvent.keyboard('a');
		fire(content, 'keydown', enter);
		fire(content, 'keyup', enter);
		expect(onSubmit).toHaveBeenCalledTimes(1);
		fire(content, 'keydown', { ...enter, shiftKey: true });
		fire(content, 'keyup', enter);
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(composer.state.doc.childCount).toBe(2);
	});

	it('adds a line when the on-screen keyboard gives a code to its Enter', async () => {
		const { composer, content, onSubmit } = await setup();
		for (let lines = 2; lines < 5; lines++) {
			screenLetter(content);
			fire(content, 'keydown', enter);
			fire(content, 'keyup', enter);
			expect(composer.state.doc.childCount).toBe(lines);
		}
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('tells Shift+Enter from Enter when a slow phone gives both after their release', async () => {
		const { composer, content, onSubmit } = await setup();
		await userEvent.keyboard('a');
		const shift = { key: 'Shift', code: 'ShiftLeft', keyCode: 16 };
		fire(content, 'keydown', { ...shift, shiftKey: true });
		fire(content, 'keyup', { ...enter, shiftKey: true });
		fire(content, 'keyup', shift);
		fire(content, 'keyup', enter);
		screenEnter(content);
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.state.doc.childCount).toBe(2);
		screenEnter(content);
		expect(onSubmit).toHaveBeenCalledTimes(1);
		expect(composer.state.doc.childCount).toBe(2);
	});

	it.each(['mod+enter', 'none'] as const)('changes nothing with %s', async (submitOn) => {
		const { composer, content, onSubmit } = await setup({ submitOn, hasSendButton: false });
		expect(content.hasAttribute('enterkeyhint')).toBe(false);
		screenEnter(content);
		expect(onSubmit).not.toHaveBeenCalled();
		expect(composer.state.doc.childCount).toBe(2);
	});
});

it('Composer: a computer with no touch screen sends on an Enter with no code', async () => {
	const { content, onSubmit } = await setup();
	vi.spyOn(navigator, 'maxTouchPoints', 'get').mockReturnValue(0);
	screenEnter(content);
	expect(onSubmit).toHaveBeenCalledTimes(1);
});
