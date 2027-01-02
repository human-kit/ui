import { expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import RadioGroupItemsTest from './radio-group-items-test.svelte';

const focused = () => document.activeElement?.getAttribute('data-testid');

it('keeps a tab stop when a radio comes before the first one, with no selection', async () => {
	const screen = await render(RadioGroupItemsTest, { items: ['b', 'c'] });
	await screen.rerender({ items: ['a', 'b', 'c'] });

	await userEvent.tab();
	expect(focused()).toBe('a');
	await userEvent.tab();
	expect(focused()).not.toBe('b');
});
