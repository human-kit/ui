import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import { isShown, link, trigger, viewport } from '../../test-utils/navigation-menu.js';
import NavigationMenuTest from './navigation-menu-test.svelte';

const FIXTURE = 'src/lib/navigation-menu/root/navigation-menu-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

describe('NavigationMenu, hydrated', () => {
	it('keeps the server elements, and moves the panels into the viewport', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, {});
		document.body.append(target);
		const phones = link('Phones');
		expect(isShown(phones)).toBe(false);

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(NavigationMenuTest, { target, props: {} });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		expect(link('Phones')).toBe(phones);
		await userEvent.click(trigger('Products'));
		await expect.poll(() => isShown(phones)).toBe(true);
		expect(viewport().contains(phones)).toBe(true);
	});
});
