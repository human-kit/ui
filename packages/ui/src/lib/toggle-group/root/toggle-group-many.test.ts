import { afterEach, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ToggleGroupManyTest from './toggle-group-many-test.svelte';

const COUNT = 200;

function tabStops() {
	return Array.from(document.querySelectorAll('[data-toggle-root][tabindex="0"]'), (toggle) =>
		toggle.getAttribute('data-testid')
	);
}

afterEach(() => vi.restoreAllMocks());

// Each toggle of a group with no selection asks for the tab stop. When each one put all of the toggles
// in order for it, 1,000 toggles stopped the page for 18 seconds.
it('puts the toggles in order one time for all of the toggles, with no selection', async () => {
	const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition');
	const screen = await render(ToggleGroupManyTest, { count: COUNT });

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
