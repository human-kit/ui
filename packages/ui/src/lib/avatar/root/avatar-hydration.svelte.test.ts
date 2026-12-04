import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import AvatarTest from './avatar-test.svelte';

const FIXTURE = 'src/lib/avatar/root/avatar-test.svelte';
// A 1 by 1 PNG. The browser loads it at once, from memory.
const PIXEL =
	'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Avatar, hydrated', () => {
	it('keeps the server elements, then shows the image once it loads', async () => {
		const props = { src: PIXEL };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const root = page.querySelector('[data-testid="root"]');
		expect(page.querySelector('[data-testid="fallback"]')).not.toBeNull();

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AvatarTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-testid="root"]')).toBe(root);
		await expect.poll(() => root?.getAttribute('data-status')).toBe('loaded');
		expect(page.querySelector('[data-testid="image"]')?.getAttribute('src')).toBe(PIXEL);
		expect(page.querySelector('[data-testid="fallback"]')).toBeNull();
	});
});
