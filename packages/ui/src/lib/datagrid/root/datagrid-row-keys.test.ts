import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const row = (id: number) => document.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;
const cell = (id: number) => row(id).children[1];
const selected = () =>
	Array.from(
		document.querySelectorAll('[data-datagrid-body] [role="row"][aria-selected="true"]')
	).map((element) => element.getAttribute('data-testid'));

// `0` is a key as good as the others: the ids of many lists are their indexes.
describe.each([false, true])('DataGrid row with the key 0 (rows of the consumer: %s)', (manual) => {
	it('is the anchor of a Shift+click range', async () => {
		await render(ManyRowsTest, { count: 5, firstId: 0, manual });

		await userEvent.click(cell(0));
		await expect.poll(selected).toEqual(['row-0']);

		await userEvent.keyboard('{Shift>}');
		await userEvent.click(cell(3));
		await userEvent.keyboard('{/Shift}');
		await expect.poll(selected).toEqual(['row-0', 'row-1', 'row-2', 'row-3']);
	});

	it('is in the rows that Ctrl+A selects', async () => {
		await render(ManyRowsTest, { count: 3, firstId: 0, manual });

		await userEvent.click(cell(1));
		await userEvent.keyboard('{Control>}a{/Control}');
		await expect.poll(selected).toEqual(['row-0', 'row-1', 'row-2']);
	});
});
