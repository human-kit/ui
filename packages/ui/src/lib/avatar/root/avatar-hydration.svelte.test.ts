import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import AvatarGroupTest from '../group/avatar-group-test.svelte';
import AvatarTest from './avatar-test.svelte';

const FIXTURE = 'src/lib/avatar/root/avatar-test.svelte';
const GROUP_FIXTURE = 'src/lib/avatar/group/avatar-group-test.svelte';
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

	it('takes the server fallback, and removes it, for an image that loaded before hydration', async () => {
		const loaded = new Image();
		loaded.src = PIXEL;
		await loaded.decode();
		const props = { src: PIXEL };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		expect(page.querySelector('[data-testid="fallback"]')).not.toBeNull();

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AvatarTest, { target: page, props });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		await expect.poll(() => page.querySelector('[data-testid="image"]')).not.toBeNull();
		expect(page.querySelector('[data-testid="fallback"]')).toBeNull();
		expect(page.querySelector('[data-testid="fallback-tag"]')?.textContent).toBe('none');
	});

	it('shows a fallback that the server held back, once hydrated, for a missing image', async () => {
		const props = { src: null, delay: 600 };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		expect(page.querySelector('[data-testid="fallback"]')).toBeNull();

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AvatarTest, { target: page, props });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		const fallback = page.querySelector('[data-testid="fallback"]');
		expect(fallback?.textContent?.trim()).toBe('AL');
		expect(fallback?.parentElement).toBe(page.querySelector('[data-testid="root"]'));
		expect(page.querySelector('[data-testid="fallback-tag"]')?.textContent).toBe('SPAN');
	});

	it('keeps the server elements of the avatars of a group', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(GROUP_FIXTURE);
		document.body.append(target);
		const page = target;
		const roots = () => [...page.querySelectorAll('[data-testid="avatar"]')];
		const server = roots();
		expect(server).toHaveLength(5);

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AvatarGroupTest, { target: page });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		expect(roots()).toHaveLength(5);
		expect(roots().every((root, index) => root === server[index])).toBe(true);
	});
});
