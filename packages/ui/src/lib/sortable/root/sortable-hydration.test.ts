import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands, userEvent } from 'vitest/browser';
import SortableTest from './sortable-test.svelte';

const FIXTURE = 'src/lib/sortable/root/sortable-test.svelte';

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
	const before = {
		item: page.querySelector('[data-testid="item-a"]'),
		handle: page.querySelector('[data-testid="handle-a"]')
	};
	expect(before.item?.hasAttribute('tabindex')).toBe(false);
	expect(before.handle?.getAttribute('tabindex')).toBe('0');
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(SortableTest, { target: page, props });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	expect(page.querySelector('[data-testid="item-a"]')).toBe(before.item);
	expect(page.querySelector('[data-testid="handle-a"]')).toBe(before.handle);
	return page;
}

describe('Sortable, hydrated', () => {
	it('keeps the handle as the tab stop from the server, then drags with the keyboard', async () => {
		const page = await hydrateWith({ withHandle: true });
		const item = page.querySelector<HTMLElement>('[data-testid="item-a"]');
		const handle = page.querySelector<HTMLElement>('[data-testid="handle-a"]');
		expect(item?.hasAttribute('tabindex')).toBe(false);
		expect(handle?.getAttribute('tabindex')).toBe('0');
		expect(handle?.getAttribute('aria-labelledby')).toBeNull();
		expect(handle?.getAttribute('aria-label')).toBe('Move Apple');

		handle?.focus();
		await userEvent.keyboard('{Enter}{ArrowDown}{Enter}');
		flushSync();
		const order = JSON.parse(page.querySelector('[data-testid="order"]')?.textContent ?? '{}');
		expect(order.first).toEqual(['b', 'a', 'c', 'd']);
	});
});
