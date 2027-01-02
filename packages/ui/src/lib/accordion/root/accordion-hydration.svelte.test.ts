import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import AccordionTest from './accordion-test.svelte';
import AccordionValueTest from './accordion-value-test.svelte';

const FIXTURE = 'src/lib/accordion/root/accordion-test.svelte';
const VALUE_FIXTURE = 'src/lib/accordion/root/accordion-value-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

// The first render compiles the component for the server, and that can pass the limit of a test.
beforeAll(async () => {
	await commands.compileForServer(FIXTURE);
	await commands.compileForServer(VALUE_FIXTURE);
}, 60_000);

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

	it.each([
		{ name: '`value`', bound: false },
		{ name: '`bind:value`', bound: true }
	])('keeps the panel that $name opens on the server', async ({ bound }) => {
		const props = { bound, initial: ['billing'] };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(VALUE_FIXTURE, props);
		document.body.append(target);
		const page = target;
		const panel = page.querySelector<HTMLElement>('[data-testid="panel-billing"]')!;
		const content = panel.firstElementChild;
		expect(panel.hasAttribute('hidden')).toBe(false);
		expect(panel.textContent?.trim()).toBe('billing panel');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AccordionValueTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		// The same nodes: the client did not build the panel again.
		expect(panel.firstElementChild).toBe(content);
		expect(panel.hasAttribute('hidden')).toBe(false);

		page.querySelector<HTMLButtonElement>('[data-testid="trigger-overview"]')!.click();
		flushSync();
		await expect.poll(() => panel.hasAttribute('hidden')).toBe(true);
		const values = page.querySelector('[data-testid="open-values"]');
		expect(values?.textContent).toBe(bound ? '["overview"]' : '["billing"]');
	});
});
