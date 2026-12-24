import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import LinkTest from './link-test.svelte';

const FIXTURE = 'src/lib/link/root/link-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Link, hydrated', () => {
	it.each([{ current: true }, { external: true, state: true }, { disabled: true }, { href: null }])(
		'keeps the anchor of the server: %o',
		async (props) => {
			target = document.createElement('div');
			target.innerHTML = await commands.renderOnServer(FIXTURE, props);
			document.body.append(target);
			const anchor = target.querySelector('a')!;
			const html = anchor.outerHTML;
			const warn = vi.spyOn(console, 'warn');
			try {
				app = hydrate(LinkTest, { target, props });
				flushSync();
				expect(warn).not.toHaveBeenCalled();
			} finally {
				warn.mockRestore();
			}
			expect(target.querySelector('a')).toBe(anchor);
			expect(anchor.outerHTML).toBe(html);
		}
	);
});
