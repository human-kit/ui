import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DrawerHandleTest from '../root/drawer-handle-test.svelte';

describe('Triggers that share one drawer with a handle', () => {
	it('shows only the trigger that opened the drawer as open', async () => {
		const screen = await render(DrawerHandleTest);
		// The open drawer hides the page, thus the triggers are found before.
		const [ada, grace] = ['Open Ada', 'Open Grace'].map((name) =>
			screen.getByRole('button', { name }).element()
		);
		const expanded = () => [ada, grace].map((trigger) => trigger.getAttribute('aria-expanded'));
		const pressed = () => [ada, grace].map((trigger) => trigger.hasAttribute('data-pressed'));
		expect(expanded()).toEqual(['false', 'false']);

		await userEvent.click(grace);
		await expect.element(screen.getByRole('dialog')).toBeVisible();
		await expect.poll(expanded).toEqual(['false', 'true']);
		await expect.poll(pressed).toEqual([false, true]);

		await userEvent.keyboard('{Escape}');
		await expect.poll(expanded).toEqual(['false', 'false']);
		await expect.poll(() => document.activeElement).toBe(grace);

		await userEvent.click(ada);
		await expect.poll(expanded).toEqual(['true', 'false']);
	});
});
