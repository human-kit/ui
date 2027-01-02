import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuRefusedPressTest from './menu-refused-press-test.svelte';

describe('A menu that refuses to close', () => {
	it('gives the press outside it to the page', async () => {
		const onPagePress = vi.fn();
		const screen = await render(MenuRefusedPressTest, { onPagePress });
		await userEvent.click(screen.getByRole('button', { name: 'File' }));
		await expect.element(screen.getByRole('menu')).toHaveFocus();

		await userEvent.click(screen.getByRole('button', { name: 'Page' }));
		await expect.element(screen.getByRole('menu')).toBeVisible();
		expect(onPagePress).toHaveBeenCalledTimes(1);
	});
});
