import { describe, expect, it, vi } from 'vitest';
import { cdp, server, userEvent } from 'vitest/browser';
import { setupComposer, textDoc } from '../../test-utils/composer.js';
import type { ComposerRootProps } from '../types.js';
import ComposerTest from './composer-test.svelte';
import type { ComposerValue } from './context.svelte.js';
import { TEXT_END } from '../../test-utils/keys.js';

// A hardware keyboard on a phone or a tablet with Chrome for Android. The editor reads the name of
// the browser when it loads.
vi.hoisted(() => {
	const phone = {
		userAgent: 'Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/133.0.0.0 Safari/537.36',
		platform: 'Linux armv81',
		// Without it, the editor takes the WebKit of the test run for Safari.
		vendor: 'Google Inc.',
		maxTouchPoints: 5
	};
	for (const [name, value] of Object.entries(phone))
		Object.defineProperty(navigator, name, { value, configurable: true });
});

const paragraph = textDoc('Hi').content![0];
const list: ComposerValue = {
	type: 'doc',
	content: [{ type: 'bulletList', content: [{ type: 'listItem', content: [paragraph] }] }]
};
const code: ComposerValue = {
	type: 'doc',
	content: [{ type: 'codeBlock', content: [{ type: 'text', text: 'Hi' }] }]
};
const documents = [
	['a paragraph', textDoc('Hi')],
	['a list', list],
	['a code block', code]
] as const;

const CTRL_ENTER = '{Control>}{Enter}{/Control}';
const META_ENTER = '{Meta>}{Enter}{/Meta}';
const SHIFT_ENTER = '{Shift>}{Enter}{/Shift}';
const ALT_ENTER = '{Alt>}{Enter}{/Alt}';
const wait = () => new Promise((resolve) => setTimeout(resolve, 100));

async function setup(
	props: Partial<ComposerRootProps> = {},
	// A letter shows that the keyboard is a real one.
	{ typed = 'a' } = {}
) {
	const onSubmit = vi.fn();
	const { composer, content } = await setupComposer(ComposerTest, {
		submitOn: 'enter',
		onSubmit,
		defaultValue: textDoc('Hi'),
		...props
	});
	await userEvent.click(content);
	await userEvent.keyboard(`${TEXT_END}${typed}`);
	// The keys that the editor keeps from the browser.
	const kept: string[] = [];
	content.addEventListener('keydown', (event) => {
		if (event.key === 'Enter') queueMicrotask(() => kept.push(String(event.defaultPrevented)));
	});
	return { composer, content, onSubmit, kept, before: composer.value };
}

describe('Composer: Ctrl+Enter and Meta+Enter on Chrome for Android', () => {
	describe.each(['enter', 'mod+enter'] as const)("with submitOn '%s'", (submitOn) => {
		it.each(documents)('sends from %s with Ctrl+Enter and adds no line', async (_name, value) => {
			const { composer, onSubmit, before } = await setup({ submitOn, defaultValue: value });
			await userEvent.keyboard(CTRL_ENTER);
			await wait();
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(composer.value).toEqual(before);
		});

		it('sends with Ctrl+Enter before a letter of the keyboard came', async () => {
			const { onSubmit } = await setup({ submitOn }, { typed: '' });
			await userEvent.keyboard(CTRL_ENTER);
			await wait();
			expect(onSubmit).toHaveBeenCalledTimes(1);
		});
	});

	// Mod is Ctrl on Android, as on Windows and Linux: Meta+Enter is an Enter with no Mod.
	it.each([
		['enter', 1],
		['mod+enter', 0]
	] as const)("treats Meta+Enter with submitOn '%s' as on Linux", async (submitOn, sends) => {
		const { composer, onSubmit, before } = await setup({ submitOn });
		await userEvent.keyboard(META_ENTER);
		await wait();
		expect(onSubmit).toHaveBeenCalledTimes(sends);
		expect(composer.value).toEqual(before);
	});

	it("goes out of a code block with Ctrl+Enter, with submitOn 'none'", async () => {
		const { composer, onSubmit } = await setup({ submitOn: 'none', defaultValue: code });
		await userEvent.keyboard(`${CTRL_ENTER}b`);
		await expect.poll(() => composer.text).toBe('Hia\nb');
		expect(composer.state.doc.lastChild?.type.name).toBe('paragraph');
		expect(onSubmit).not.toHaveBeenCalled();
	});
});

describe('Composer: the other Enters on Chrome for Android', () => {
	it('leaves a plain Enter to the browser, which starts a line', async () => {
		const { composer, onSubmit, kept } = await setup({ submitOn: 'mod+enter' });
		await userEvent.keyboard('{Enter}b');
		await expect.poll(() => composer.text).toBe('Hia\nb');
		expect(composer.state.doc.childCount).toBe(2);
		expect(kept).toEqual(['false']);
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it("leaves a plain Enter to the browser, and then sends it, with submitOn 'enter'", async () => {
		const { composer, onSubmit, kept, before } = await setup();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
		expect(kept).toEqual(['false']);
		expect(composer.value).toEqual(before);
	});

	it.each(['enter', 'mod+enter', 'none'] as const)(
		"adds one line with Shift+Enter, with submitOn '%s'",
		async (submitOn) => {
			const { composer, onSubmit, kept } = await setup({ submitOn });
			await userEvent.keyboard(`${SHIFT_ENTER}b`);
			await expect.poll(() => composer.text).toBe('Hia\nb');
			expect(kept).toEqual(['false']);
			expect(onSubmit).not.toHaveBeenCalled();
		}
	);

	it.each(['enter', 'mod+enter'] as const)(
		"does nothing with Alt+Enter, with submitOn '%s'",
		async (submitOn) => {
			const { composer, onSubmit, before } = await setup({ submitOn });
			await userEvent.keyboard(ALT_ENTER);
			await wait();
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.value).toEqual(before);
		}
	);
});

describe('Composer: Enter in a composition on Chrome for Android', () => {
	const enter = (target: HTMLElement, init: KeyboardEventInit & { keyCode?: number }) =>
		target.dispatchEvent(
			new KeyboardEvent('keydown', {
				...{ key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true },
				...init
			})
		);

	it.each(['enter', 'mod+enter'] as const)(
		"does not send an Enter of the input method, with submitOn '%s'",
		async (submitOn) => {
			const { composer, content, onSubmit, before } = await setup({ submitOn });
			enter(content, { ctrlKey: true, isComposing: true });
			enter(content, { metaKey: true, isComposing: true });
			enter(content, { ctrlKey: true, keyCode: 229 });
			await wait();
			expect(onSubmit).not.toHaveBeenCalled();
			expect(composer.value).toEqual(before);
		}
	);

	// The key says that no composition runs, thus the editor ends the one that it still knows.
	it.each(['enter', 'mod+enter'] as const)(
		"sends once when the end of a composition did not come, with submitOn '%s'",
		async (submitOn) => {
			const { composer, content, onSubmit, before } = await setup({ submitOn });
			content.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
			await userEvent.keyboard(CTRL_ENTER);
			await wait();
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(composer.value).toEqual(before);
		}
	);

	// `Input.imeSetComposition` is a command of Chromium.
	it.runIf(server.browser === 'chromium').each(['enter', 'mod+enter'] as const)(
		"keeps the text of a composition through Ctrl+Enter, with submitOn '%s'",
		async (submitOn) => {
			const session = cdp() as unknown as {
				send(method: string, params: unknown): Promise<unknown>;
			};
			const { composer, onSubmit } = await setup({ submitOn });
			await session.send('Input.imeSetComposition', {
				text: 'にほん',
				selectionStart: 3,
				selectionEnd: 3
			});
			await userEvent.keyboard(CTRL_ENTER);
			await wait();
			expect(onSubmit).not.toHaveBeenCalled();
			await session.send('Input.insertText', { text: '日本' });
			await expect.poll(() => composer.text).toBe('Hia日本');
			await wait();
			expect(composer.text).toBe('Hia日本');
			await userEvent.keyboard(CTRL_ENTER);
			await wait();
			expect(onSubmit).toHaveBeenCalledTimes(1);
			expect(onSubmit.mock.calls[0][0].text).toBe('Hia日本');
		}
	);
});
