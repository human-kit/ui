import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import ComposerTest from '../root/composer-test.svelte';
import type { ComposerContext } from '../root/context.svelte.js';

const FIXTURE = 'src/lib/composer/root/composer-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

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
});
