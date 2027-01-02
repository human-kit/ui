import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DrawerModalChangeTest from './drawer-modal-change-test.svelte';

describe('The `modal` prop of an open drawer', () => {
	it('changes with the focus in the panel, and the close still gives it back', async () => {
		const screen = await render(DrawerModalChangeTest);
		const trigger = screen.getByRole('button', { name: 'Open' });
		await userEvent.click(trigger);
		await userEvent.click(screen.getByRole('button', { name: 'Pin' }));
		await expect.element(screen.getByRole('button', { name: 'Unpin' })).toBeVisible();
		// A return of the focus can wait for the page.
		await new Promise((resolve) => setTimeout(resolve, 100));
		await expect.element(screen.getByRole('button', { name: 'Unpin' })).toHaveFocus();
		expect(document.querySelector('[inert]')).toBeNull();

		await userEvent.keyboard('{Enter}');
		await expect.poll(() => document.querySelector('[inert]')).not.toBeNull();
		await expect.element(screen.getByRole('button', { name: 'Pin' })).toHaveFocus();

		await userEvent.keyboard('{Escape}');
		await expect.element(trigger).toHaveFocus();
	});
});
