import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import CollapsibleTest from './collapsible-test.svelte';

const FIXTURE = 'src/lib/collapsible/root/collapsible-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

async function hydrateWith(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const panel = page.querySelector('[data-testid="panel"]');
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(CollapsibleTest, { target: page, props });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	expect(page.querySelector('[data-testid="panel"]')).toBe(panel);
	return page;
}

describe('Collapsible, hydrated', () => {
	it('keeps the open panel and its content from the server, then closes it', async () => {
		const page = await hydrateWith({ defaultOpen: true });
		const trigger = page.querySelector<HTMLButtonElement>('[data-testid="trigger"]');
		const panel = page.querySelector<HTMLElement>('[data-testid="panel"]');
		expect(trigger?.getAttribute('aria-expanded')).toBe('true');
		expect(trigger?.getAttribute('aria-controls')).toBe(panel?.id);
		expect(panel?.hasAttribute('hidden')).toBe(false);
		expect(panel?.textContent?.trim()).toBe('Panel content');

		trigger?.click();
		flushSync();
		await expect.poll(() => panel?.hasAttribute('hidden')).toBe(true);
		expect(trigger?.getAttribute('aria-expanded')).toBe('false');
	});

	it('keeps the closed panel empty and hidden, then opens it', async () => {
		const page = await hydrateWith({});
		const trigger = page.querySelector<HTMLButtonElement>('[data-testid="trigger"]');
		const panel = page.querySelector<HTMLElement>('[data-testid="panel"]');
		expect(trigger?.getAttribute('aria-controls')).toBe(panel?.id);
		expect(panel?.hasAttribute('hidden')).toBe(true);
		expect(panel?.textContent?.trim()).toBe('');

		trigger?.click();
		flushSync();
		await expect.poll(() => panel?.textContent?.trim()).toBe('Panel content');
		expect(panel?.hasAttribute('hidden')).toBe(false);
	});
});
