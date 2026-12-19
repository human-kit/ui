import { flushSync, hydrate, tick, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import LazyTest from './lazy-test.svelte';

const FIXTURE = 'src/lib/chart/line/lazy-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = target = null;
});

describe('Chart: a long line with hidden points, hydrated', () => {
	it('keeps the one point of the server, and makes the next one on a key', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, {});
		document.body.append(target);
		const fromServer = [...target.querySelectorAll('[data-point]')];
		expect(fromServer).toHaveLength(1);
		const line = target.querySelector('[data-line]');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(LazyTest, { target, props: {} });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		expect([...target.querySelectorAll('[data-point]')]).toEqual(fromServer);
		expect(target.querySelector('[data-line]')).toBe(line);

		(fromServer[0] as SVGElement).focus();
		fromServer[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
		// The element of the next point comes with the update, and the focus goes to it after.
		await tick();
		expect(document.activeElement?.getAttribute('aria-label')).toBe('1, A, 7');
	});
});
