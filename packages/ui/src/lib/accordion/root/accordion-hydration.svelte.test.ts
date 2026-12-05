import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import AccordionTest from './accordion-test.svelte';

const FIXTURE = 'src/lib/accordion/root/accordion-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Accordion, hydrated', () => {
	it('keeps the server panels, and opens and closes them', async () => {
		const props = { defaultValue: ['overview'] };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const overview = page.querySelector<HTMLElement>('[data-testid="panel-overview"]');
		const billing = page.querySelector<HTMLElement>('[data-testid="panel-billing"]');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AccordionTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-testid="panel-overview"]')).toBe(overview);
		expect(page.querySelector('[data-testid="panel-billing"]')).toBe(billing);
		expect(overview?.hasAttribute('hidden')).toBe(false);
		expect(overview?.textContent?.trim()).toBe('Overview panel');
		expect(billing?.hasAttribute('hidden')).toBe(true);
		expect(billing?.textContent?.trim()).toBe('');

		const trigger = page.querySelector<HTMLButtonElement>('[data-testid="trigger-billing"]');
		expect(trigger?.getAttribute('aria-controls')).toBe(billing?.id);
		trigger?.click();
		flushSync();
		await expect.poll(() => billing?.textContent?.trim()).toBe('Billing panel');
		expect(trigger?.getAttribute('aria-expanded')).toBe('true');
		await expect.poll(() => overview?.hasAttribute('hidden')).toBe(true);
	});
});
