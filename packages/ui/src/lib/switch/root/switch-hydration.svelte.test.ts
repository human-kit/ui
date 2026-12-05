import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import SwitchTest from './switch-test.svelte';

const FIXTURE = 'src/lib/switch/root/switch-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Switch, hydrated', () => {
	it('keeps the server elements and toggles', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, { defaultChecked: true });
		document.body.append(target);
		const page = target;
		const root = page.querySelector('[data-switch-root="true"]');
		const input = page.querySelector('[data-switch-input="true"]');
		const thumb = page.querySelector('[data-switch-thumb="true"]');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(SwitchTest, { target: page, props: { defaultChecked: true } });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-switch-root="true"]')).toBe(root);
		expect(page.querySelector('[data-switch-input="true"]')).toBe(input);
		expect(page.querySelector('[data-switch-thumb="true"]')).toBe(thumb);
		expect(page.querySelector('[data-switch-thumb-content]')?.textContent).toBe('thumb');
		expect(root?.getAttribute('aria-checked')).toBe('true');

		(root as HTMLElement).click();
		flushSync();
		expect(root?.getAttribute('aria-checked')).toBe('false');
		expect(root?.hasAttribute('data-checked')).toBe(false);
		expect(root?.getAttribute('data-unchecked')).toBe('true');
		expect(thumb?.getAttribute('data-unchecked')).toBe('true');
		expect((input as HTMLInputElement).checked).toBe(false);
		expect(page.querySelector('[data-checked-state]')?.textContent).toBe('false');
	});
});
