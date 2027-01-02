import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { isShown, openNames, restCursor, trigger, wait } from '../../test-utils/navigation-menu.js';
import NavigationMenuOverlayTest, { type Overlay } from './navigation-menu-overlay-test.svelte';

restCursor();

const OVERLAYS: Overlay[] = ['menu', 'popover', 'non-modal popover', 'dialog', 'select'];

const opener = () =>
	[...document.querySelectorAll<HTMLElement>('[data-navigation-menu-content] button')].find(
		(button) => button.textContent?.includes('Open')
	)!;
const overlay = () => document.querySelector<HTMLElement>('[aria-label="Overlay"]');

/** Longer than the close delay and a frame of a focus return. */
const SETTLED_MS = 150;

describe('An overlay that opens from a panel of a navigation menu', () => {
	describe.each([
		['under the trigger', false],
		['in a viewport', true]
	])('%s', (_, viewport) => {
		it.each(OVERLAYS)('leaves the panel open: %s', async (kind) => {
			await render(NavigationMenuOverlayTest, { overlay: kind, viewport });
			await userEvent.click(trigger('Products'));
			await userEvent.click(opener());
			await expect.poll(overlay).not.toBeNull();
			await wait(SETTLED_MS);
			expect(openNames()).toEqual(['Products']);
			expect(isShown(opener())).toBe(true);

			// One Escape closes one thing, and the focus goes back one step.
			await userEvent.keyboard('{Escape}');
			await expect.poll(overlay).toBeNull();
			await expect.poll(() => document.activeElement).toBe(opener());
			expect(openNames()).toEqual(['Products']);

			await userEvent.keyboard('{Escape}');
			await expect.poll(openNames).toEqual([]);
			await expect.poll(() => document.activeElement).toBe(trigger('Products'));
		});
	});

	it('keeps a panel that the pointer opened, while the pointer is in the overlay', async () => {
		const screen = await render(NavigationMenuOverlayTest, { overlay: 'non-modal popover' });
		await userEvent.hover(trigger('Products'));
		await expect.poll(openNames).toEqual(['Products']);
		await userEvent.click(opener());
		await userEvent.hover(screen.getByRole('button', { name: 'Save' }));
		await wait(SETTLED_MS);
		expect(openNames()).toEqual(['Products']);

		// A press on the page closes the overlay, and the next one the panel.
		await userEvent.click(screen.getByRole('button', { name: 'Page' }));
		await expect.poll(overlay).toBeNull();
		await userEvent.click(screen.getByRole('button', { name: 'Page' }));
		await expect.poll(openNames).toEqual([]);
	});

	it('closes when the focus goes from the overlay to the page', async () => {
		const screen = await render(NavigationMenuOverlayTest, { overlay: 'menu' });
		await userEvent.click(trigger('Products'));
		await userEvent.click(opener());
		await expect.poll(overlay).not.toBeNull();
		(screen.getByRole('button', { name: 'Page' }).element() as HTMLElement).focus();
		await expect.poll(openNames).toEqual([]);
	});
});
