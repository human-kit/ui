import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DialogRefusedPressTest from './dialog-refused-press-test.svelte';

describe('A press outside a dialog that refuses to close', () => {
	it('keeps the focus in the dialog', async () => {
		const screen = await render(DialogRefusedPressTest);
		await userEvent.click(screen.getByRole('button', { name: 'Open' }));
		await expect.element(screen.getByRole('textbox')).toHaveFocus();

		await userEvent.click(document.body, { position: { x: 5, y: 5 }, force: true });
		await expect.element(screen.getByRole('textbox')).toHaveFocus();
		await userEvent.keyboard('hi');
		await expect.element(screen.getByRole('textbox')).toHaveValue('hi');
	});
});
