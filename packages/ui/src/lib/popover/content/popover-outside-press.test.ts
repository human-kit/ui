import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import PopoverOutsidePressTest from './popover-outside-press-test.svelte';

describe('A press outside a modal popover that stays open', () => {
	it.each([
		['does not close on it', false],
		['refuses the close', true]
	])('keeps the focus in a popover that %s', async (_, refuses) => {
		const screen = await render(PopoverOutsidePressTest, { refuses });
		await userEvent.click(screen.getByRole('button', { name: 'Open' }));
		await expect.element(screen.getByRole('textbox')).toHaveFocus();
		// The page is hidden one frame after the focus moved.
		await expect.poll(() => document.querySelector('[inert]')).not.toBeNull();

		await userEvent.click(document.body, { position: { x: 300, y: 300 }, force: true });
		await expect.element(screen.getByRole('textbox')).toHaveFocus();
		await userEvent.keyboard('hi');
		await expect.element(screen.getByRole('textbox')).toHaveValue('hi');
	});
});
