import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import { byTestId, frames, measured } from '../../test-utils/scroll-area.js';
import ScrollAreaTest from './scroll-area-test.svelte';

const FIXTURE = 'src/lib/scroll-area/root/scroll-area-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('ScrollArea, hydrated', () => {
	it('keeps the server elements, moves nothing, and keeps the scroll position', async () => {
		const props = { orientation: 'both' as const, width: 500 };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const parts = ['root', 'viewport', 'content', 'bar-y', 'thumb-y', 'bar-x', 'corner'];
		const before = parts.map((id) => byTestId(id));
		// The user can scroll before the page hydrates.
		byTestId('viewport').scrollTop = 60;
		await frames();
		// A browser can round the position to a pixel of the screen.
		const top = byTestId('viewport').scrollTop;
		const rect = JSON.stringify(byTestId('content').getBoundingClientRect());

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(ScrollAreaTest, { target, props });
			flushSync();
			expect(warn.mock.calls.map((call) => String(call[0]))).toEqual([]);
		} finally {
			warn.mockRestore();
		}
		await measured();
		expect(parts.map((id) => byTestId(id))).toEqual(before);
		expect(JSON.stringify(byTestId('content').getBoundingClientRect())).toBe(rect);
		expect(byTestId('viewport').scrollTop).toBe(top);
		expect(byTestId('root').getAttribute('data-overflow-y-start')).toBe('true');
		expect(byTestId('root').style.getPropertyValue('--scroll-area-overflow-y-start')).toBe('60px');
	});
});
