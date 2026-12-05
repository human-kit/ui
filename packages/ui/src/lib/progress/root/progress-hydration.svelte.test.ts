import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import ProgressTest from './progress-test.svelte';

const FIXTURE = 'src/lib/progress/root/progress-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Progress, hydrated', () => {
	it('keeps the server elements, and follows the value', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE);
		document.body.append(target);
		const page = target;
		const bar = page.querySelector('[data-testid="progress"]');
		const indicator = page.querySelector('[data-testid="indicator"]');
		expect(bar?.getAttribute('aria-valuenow')).toBe('31');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(ProgressTest, { target: page, props: {} });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-testid="progress"]')).toBe(bar);
		expect(page.querySelector('[data-testid="indicator"]')).toBe(indicator);
		const label = page.querySelector('[data-testid="label"]');
		expect(bar?.getAttribute('aria-labelledby')).toBe(label?.id);
		expect(page.querySelector('[data-testid="value"]')?.textContent?.trim()).toBe('31%');

		(page.querySelector('[data-set-value="50"]') as HTMLButtonElement).click();
		flushSync();
		expect(bar?.getAttribute('aria-valuenow')).toBe('50');
		expect((indicator as HTMLElement).style.width).toBe('50%');
		expect(page.querySelector('[data-testid="value"]')?.textContent?.trim()).toBe('50%');
	});
	async function hydrateWith(props: Record<string, unknown>) {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const value = page.querySelector('[data-testid="value"]');
		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(ProgressTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		expect(page.querySelector('[data-testid="value"]')).toBe(value);
		return page;
	}

	it('hydrates an indeterminate bar with an empty value', async () => {
		const page = await hydrateWith({ value: null });
		const bar = page.querySelector('[data-testid="progress"]');
		expect(bar?.hasAttribute('aria-valuenow')).toBe(false);
		expect(page.querySelector('[data-testid="value"]')?.textContent?.trim()).toBe('');

		(page.querySelector('[data-set-value="50"]') as HTMLButtonElement).click();
		flushSync();
		expect(page.querySelector('[data-testid="value"]')?.textContent?.trim()).toBe('50%');
	});

	it('hydrates a value with its own content', async () => {
		const page = await hydrateWith({ customValue: true });
		expect(page.querySelector('[data-testid="value"]')?.textContent?.trim()).toBe('31 of 100');

		(page.querySelector('[data-set-value="50"]') as HTMLButtonElement).click();
		flushSync();
		expect(page.querySelector('[data-testid="value"]')?.textContent?.trim()).toBe('50 of 100');
	});
});
