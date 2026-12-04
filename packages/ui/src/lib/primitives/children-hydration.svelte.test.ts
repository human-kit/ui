import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import Parts from './children-hydration-test.svelte';

const FIXTURE = 'src/lib/primitives/children-hydration-test.svelte';
const ROOTS = ['button', 'toggle', 'tab', 'trigger'];

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

function contents(page: HTMLElement, root: string) {
	return [...page.querySelectorAll(`#${root} button [data-content]`)].map(
		(node) => node.textContent
	);
}

describe('the children of a button-like part, hydrated', () => {
	it('keeps the server elements and content, and follows a different snippet', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE);
		document.body.append(target);
		const page = target;
		const servers = ROOTS.map((root) => page.querySelector(`#${root} button`));
		expect(page.querySelector('#button button')?.getAttribute('title')).toBe('Count');
		expect(page.querySelector('#toggle button')?.getAttribute('data-extra')).toBe('yes');

		const props = $state({ second: false });
		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(Parts, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		ROOTS.forEach((root, index) => {
			expect(page.querySelector(`#${root} button`)).toBe(servers[index]);
			expect(contents(page, root)).toEqual(['First']);
		});

		(page.querySelector('#button button') as HTMLButtonElement).click();
		flushSync();
		expect(page.querySelector('[data-testid="clicks"]')?.textContent).toBe('1');

		props.second = true;
		flushSync();
		for (const root of ROOTS) expect(contents(page, root)).toEqual(['Second']);
	});
});
