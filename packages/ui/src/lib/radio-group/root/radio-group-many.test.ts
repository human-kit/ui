import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import RadioGroupManyTest from './radio-group-many-test.svelte';

const COUNT = 200;

function tabStops() {
	return Array.from(document.querySelectorAll('[role="radio"][tabindex="0"]'), (radio) =>
		radio.getAttribute('data-testid')
	);
}

afterEach(() => vi.restoreAllMocks());

// Each radio of a group with no selection asks for the tab stop. When each one put all of the radios
// in order for it, 1,000 radios stopped the page for more than 20 seconds.
it('puts the radios in order one time for all of the radios, with no selection', async () => {
	const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition');
	const screen = await render(RadioGroupManyTest, { count: COUNT });

	expect(tabStops()).toEqual(['v0']);
	expect(compare.mock.calls.length).toBeLessThan(COUNT * 5);

	compare.mockClear();
	await screen.rerender({ count: COUNT, disabledItem: 'v0' });

	expect(tabStops()).toEqual(['v1']);
	expect(compare.mock.calls.length).toBeLessThan(COUNT * 5);

	await userEvent.tab();
	await userEvent.keyboard('{End}');
	expect(document.activeElement?.getAttribute('data-testid')).toBe(`v${COUNT - 1}`);
});
