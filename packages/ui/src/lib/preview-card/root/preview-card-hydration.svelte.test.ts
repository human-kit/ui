import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { restCursor, shownName, trigger } from '../../test-utils/preview-card.js';
import PreviewCardTest from './preview-card-test.svelte';

const FIXTURE = 'src/lib/preview-card/root/preview-card-test.svelte';

restCursor();

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

describe('PreviewCard, hydrated', () => {
	it('keeps the server links, and then opens the card', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, {});
		document.body.append(target);
		const link = trigger('ada');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(PreviewCardTest, { target, props: { delay: 0 } });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		expect(trigger('ada')).toBe(link);
		await userEvent.hover(link);
		await expect.poll(shownName).toBe('Ada');
	});
});
