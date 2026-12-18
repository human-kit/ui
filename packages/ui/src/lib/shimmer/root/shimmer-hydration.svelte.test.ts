import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import ShimmerTest from './shimmer-test.svelte';

const FIXTURE = 'src/lib/shimmer/root/shimmer-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Shimmer, hydrated', () => {
	it('keeps the server elements, and starts to cycle and count', async () => {
		const props = { labels: ['Searching', 'Reading'], interval: 100, elapsed: true };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const root = page.querySelector('[data-testid="root"]');
		const status = page.querySelector('[data-testid="status"]');
		expect(status?.textContent).toBe('Searching');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(ShimmerTest, { target: page, props });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-testid="root"]')).toBe(root);
		expect(page.querySelector('[data-testid="status"]')).toBe(status);
		expect(root?.getAttribute('role')).toBe('status');
		expect(page.querySelector('[data-testid="elapsed"]')?.getAttribute('aria-hidden')).toBe('true');
		await expect.poll(() => status?.textContent).toBe('Reading');
		await expect
			.poll(() => page.querySelector('[data-testid="text"]')?.getAttribute('data-text'))
			.toBe('Thinking');
	});
});
