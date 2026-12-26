import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { restCursor } from '../../test-utils/menubar.js';
import MenubarTest from './menubar-test.svelte';

const FIXTURE = 'src/lib/menubar/root/menubar-test.svelte';

restCursor();

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

describe('Menubar, hydrated', () => {
	it('keeps the server elements and then opens a menu', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, {});
		document.body.append(target);
		const page = target;
		const file = page.querySelector<HTMLElement>('[data-menubar-trigger]')!;

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(MenubarTest, { target: page, props: {} });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-menubar-trigger]')).toBe(file);
		expect(page.querySelectorAll('[role="menubar"] [tabindex="0"]').length).toBe(1);
		file.focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('New');
		expect(document.querySelector('[role="menu"]')?.getAttribute('aria-labelledby')).toBe(file.id);
	});
});
