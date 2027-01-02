import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TooltipRefusedEscapeTest from './tooltip-refused-escape-test.svelte';

describe('A tooltip that refuses to close', () => {
	it.each([
		['with `controlledOpen`', true],
		['with `details.cancel()`', false]
	])('leaves the Escape key to the dialog around it, %s', async (_, controlled) => {
		const screen = await render(TooltipRefusedEscapeTest, { controlled });
		await userEvent.click(screen.getByRole('button', { name: 'Open' }));
		await expect.element(screen.getByRole('tooltip')).toBeVisible();

		await userEvent.keyboard('{Escape}');
		await expect.element(screen.getByRole('dialog')).not.toBeInTheDocument();
	});
});
