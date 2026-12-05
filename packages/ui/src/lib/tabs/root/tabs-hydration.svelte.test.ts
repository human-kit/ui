import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import TabsTest from './tabs-test.svelte';

const FIXTURE = 'src/lib/tabs/root/tabs-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Tabs, hydrated', () => {
	it('keeps the server tabs and panels, and switches between them', async () => {
		const props = { defaultValue: 'overview', securityForceMount: true };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const overviewTab = page.querySelector<HTMLButtonElement>('[data-testid="tab-overview"]');
		const billingTab = page.querySelector<HTMLButtonElement>('[data-testid="tab-billing"]');
		const overview = page.querySelector<HTMLElement>('[data-testid="panel-overview"]');
		const billing = page.querySelector<HTMLElement>('[data-testid="panel-billing"]');
		const security = page.querySelector<HTMLElement>('[data-testid="panel-security"]');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(TabsTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-testid="tab-overview"]')).toBe(overviewTab);
		expect(page.querySelector('[data-testid="panel-overview"]')).toBe(overview);
		expect(page.querySelector('[data-testid="panel-billing"]')).toBe(billing);
		expect(overview?.textContent?.trim()).toBe('Overview panel');
		expect(billing?.hasAttribute('hidden')).toBe(true);
		expect(billing?.textContent?.trim()).toBe('');
		// A panel that is always mounted keeps its server content.
		expect(security?.textContent?.trim()).toBe('Security panel');
		expect(billingTab?.getAttribute('aria-controls')).toBe(billing?.id);
		const securityText = Array.from(security?.childNodes ?? []).find((node) =>
			node.textContent?.trim()
		);

		billingTab?.click();
		flushSync();
		expect(billingTab?.getAttribute('aria-selected')).toBe('true');
		expect(overviewTab?.getAttribute('aria-selected')).toBe('false');
		expect(billing?.textContent?.trim()).toBe('Billing panel');
		expect(billing?.hasAttribute('hidden')).toBe(false);
		expect(overview?.hasAttribute('hidden')).toBe(true);
		expect(overview?.textContent?.trim()).toBe('');
		// ...and the selection that changes does not render it again.
		expect(securityText && security?.contains(securityText)).toBe(true);
	});
});
