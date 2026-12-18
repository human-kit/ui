import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import type { ComposerContext } from '../root/context.svelte.js';
import ComposerMentionTest from './composer-mention-test.svelte';
import { mentionPluginKey } from './plugin.js';

const FIXTURE = 'src/lib/composer/mention/composer-mention-test.svelte';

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
		expect(content.innerHTML).toBe(htmlBefore);
		const after = content.getBoundingClientRect();
		expect(after.height).toBe(before.height);
		expect(after.width).toBe(before.width);

		await userEvent.click(content);
		await userEvent.keyboard('{End} @');
		await expect
			.poll(() => document.querySelector('[data-mention-popup][data-state="open"]'))
			.toBeTruthy();
	});
});
