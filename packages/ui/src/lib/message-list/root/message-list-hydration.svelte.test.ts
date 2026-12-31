import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import MessageListTest, { makeMessages } from './message-list-test.svelte';

const FIXTURE = 'src/lib/message-list/root/message-list-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	target = null;
	app = null;
});

const frames = async (count: number) => {
	for (let i = 0; i < count; i++) await new Promise((r) => requestAnimationFrame(r));
};
function distanceToEnd(page: HTMLElement) {
	const viewport = page.querySelector('[data-testid="viewport"]')!.getBoundingClientRect();
	const last = page.querySelector('[data-testid="m299"]')!.getBoundingClientRect();
	return viewport.bottom - last.bottom;
}

describe('MessageList, hydrated', () => {
	it('shows the latest message before the script, and does not move after it', async () => {
		const props = { items: makeMessages(300) };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const last = target.querySelector('[data-testid="m299"]');
		// No script ran: the CSS alone shows the end.
		expect(distanceToEnd(target)).toBeCloseTo(0, 0);

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(MessageListTest, { target, props });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}
		expect(target.querySelector('[data-testid="m299"]')).toBe(last);
		for (let i = 0; i < 6; i++) {
			expect(distanceToEnd(target)).toBeCloseTo(0, 0);
			await frames(1);
		}
	});
});
