import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import type { ComposerContext } from '../root/context.svelte.js';
import ComposerMentionTest from './composer-mention-test.svelte';
import { mentionPluginKey } from './plugin.js';
import { LINE_END } from '../../test-utils/keys.js';

const FIXTURE = 'src/lib/composer/mention/composer-mention-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

// The first render compiles the composer for the server: seconds, and more on a busy machine.
beforeAll(() => commands.compileForServer(FIXTURE), 120_000);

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
				{ type: 'text', text: 'Hi ' },
				{
					type: 'mention',
					attrs: { trigger: '@', id: 'user:1', label: 'Ana', data: { team: 'design' } }
				},
				{ type: 'text', text: ' and ', marks: [{ type: 'bold' }] },
				{ type: 'mention', attrs: { trigger: '#', id: 'topic:1', label: 'design', data: null } }
			]
		}
	]
};

describe('Composer.Mention, hydrated', () => {
	it('mounts the editor on the server chips with no change of markup or layout', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, { defaultValue: value });
		document.body.append(target);
		const content = target.querySelector<HTMLElement>('[data-testid="content"]') as HTMLElement;
		const before = content.getBoundingClientRect();
		const htmlBefore = content.innerHTML.replace(/<!--[^>]*-->/g, '');
		expect(content.querySelectorAll('[data-mention-token]')).toHaveLength(2);

		let context: ComposerContext | undefined;
		const warn = vi.spyOn(console, 'warn');
		const error = vi.spyOn(console, 'error');
		try {
			app = hydrate(ComposerMentionTest, {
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
		await expect.poll(() => context && mentionPluginKey.get(context.state)).toBeTruthy();

		expect(context?.view?.dom).toBe(content);
		// The server writes this helper for the browsers that need it. Firefox does not: the editor
		// takes it away, and the size below stays the same.
		const separator = '<img class="ProseMirror-separator" alt="">';
		expect(content.innerHTML).toBe(
			/Firefox/.test(navigator.userAgent) ? htmlBefore.replace(separator, '') : htmlBefore
		);
		const after = content.getBoundingClientRect();
		expect(after.height).toBe(before.height);
		expect(after.width).toBe(before.width);

		await userEvent.click(content);
		await userEvent.keyboard(`${LINE_END} @`);
		await expect
			.poll(() => document.querySelector('[data-mention-popup][data-state="open"]'))
			.toBeTruthy();
	});
});
