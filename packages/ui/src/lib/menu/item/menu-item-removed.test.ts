import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuItemRemovedTest from './menu-item-removed-test.svelte';

const first = () =>
	[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
		(element) => element.textContent?.trim() === 'First'
	);

describe('Menu item that leaves the page while a key is down on it', () => {
	const errors: string[] = [];
	const onError = (event: ErrorEvent) => {
		errors.push(event.message);
		event.preventDefault();
	};

	beforeEach(() => {
		errors.length = 0;
		window.addEventListener('error', onError);
		// Svelte warns, and does not throw, for a read of what is gone.
		vi.spyOn(console, 'warn').mockImplementation((...args) => {
			if (String(args[0]).includes('derived_inert')) errors.push('derived_inert');
		});
	});
	afterEach(() => {
		window.removeEventListener('error', onError);
		vi.restoreAllMocks();
	});

	it.each([
		['Enter', '{Enter>}', '{/Enter}'],
		['Space', '{ >}', '{/ }']
	])('throws nothing with %s down', async (_, down, up) => {
		const screen = await render(MenuItemRemovedTest);
		await userEvent.click(document.querySelector('button')!);
		await expect.poll(first).toBeDefined();
		first()!.focus();
		await userEvent.keyboard(down);
		await expect.poll(() => first()?.getAttribute('data-pressed')).toBe('true');

		await screen.rerender({ gone: true });
		await userEvent.keyboard(up);

		await expect.poll(first).toBeUndefined();
		expect(errors).toEqual([]);
	});
});
