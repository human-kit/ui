import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import PopoverStandaloneRefusedTest from './popover-standalone-refused-test.svelte';

describe('A Popover.Content without a root, whose parent ignores a close', () => {
	it('keeps the focus in the panel, and returns it when the parent closes the panel', async () => {
		const screen = await render(PopoverStandaloneRefusedTest);
		await userEvent.click(screen.getByRole('button', { name: 'Open' }));
		const field = screen.getByRole('textbox');
		await userEvent.click(field);

		await userEvent.keyboard('{Escape}');
		// The focus moves one frame after a close.
		await new Promise((resolve) => setTimeout(resolve, 60));
		await expect.element(screen.getByRole('dialog')).toBeVisible();
		await expect.element(field).toHaveFocus();

		(screen as unknown as { component: { close: () => void } }).component.close();
		await expect.element(screen.getByRole('button', { name: 'Open' })).toHaveFocus();
	});
});
