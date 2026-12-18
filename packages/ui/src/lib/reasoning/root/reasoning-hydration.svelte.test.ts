import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import ReasoningTest from './reasoning-test.svelte';

const FIXTURE = 'src/lib/reasoning/root/reasoning-test.svelte';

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
	const nodes = ['root', 'trigger', 'content', 'step-a'].map((id) =>
		page.querySelector(`[data-testid="${id}"]`)
	);
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(ReasoningTest, { target: page, props });
		flushSync();
		expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
	} finally {
		warn.mockRestore();
	}
	['root', 'trigger', 'content', 'step-a'].forEach((id, index) => {
		expect(page.querySelector(`[data-testid="${id}"]`)).toBe(nodes[index]);
	});
	return page;
}

describe('Reasoning, hydrated', () => {
	it('keeps the open run from the server, and starts to count and follow', async () => {
		const page = await hydrateWith({
			streaming: true,
			autoOpen: true,
			text: 'Some reasoning',
			steps: [{ id: 'a', kind: 'search', status: 'running', label: 'Searching' }]
		});
		const trigger = page.querySelector<HTMLButtonElement>('[data-testid="trigger"]')!;
		const content = page.querySelector<HTMLElement>('[data-testid="content"]')!;
		expect(trigger.getAttribute('aria-expanded')).toBe('true');
		expect(trigger.getAttribute('aria-controls')).toBe(content.id);
		expect(content.hidden).toBe(false);
		expect(content.textContent).toContain('Some reasoning');
		// The running step reaches the status line once the client runs.
		await expect
			.poll(() => page.querySelector('[data-testid="status-text"]')?.textContent)
			.toBe('Searching');

		trigger.click();
		flushSync();
		expect(trigger.getAttribute('aria-expanded')).toBe('false');
	});

	it('keeps the closed reasoning from the server, then opens it', async () => {
		const page = await hydrateWith({
			text: 'Done reasoning',
			steps: [{ id: 'a', status: 'done', label: 'Searched', detail: 'Results' }]
		});
		const trigger = page.querySelector<HTMLButtonElement>('[data-testid="trigger"]')!;
		const content = page.querySelector<HTMLElement>('[data-testid="content"]')!;
		expect(content.hidden).toBe(true);
		trigger.click();
		flushSync();
		await expect.poll(() => content.hidden).toBe(false);
		expect(content.textContent).toContain('Done reasoning');
	});
});
