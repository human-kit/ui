import { afterEach, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CheckboxGroupItemsTest from './checkbox-group-items-test.svelte';

const COUNT = 200;
const many = Array.from({ length: COUNT }, (_, index) => `v${index}`);

afterEach(() => vi.restoreAllMocks());

// Each box that left put the other boxes in order and reported a change: a filter that left 10 of
// 1,000 selected boxes stopped the page for more than a minute.
it('reports one change for the boxes that leave together', async () => {
	const changes: string[][] = [];
	const screen = await render(CheckboxGroupItemsTest, {
		items: many,
		value: many,
		onChange: (value) => changes.push(value)
	});
	const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition');
	await screen.rerender({ items: ['v1', 'v5'] });

	expect(changes).toEqual([['v1', 'v5']]);
	expect(compare.mock.calls.length).toBeLessThan(COUNT);
});
