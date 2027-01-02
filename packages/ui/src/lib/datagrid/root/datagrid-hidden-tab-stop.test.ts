import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const focusedText = () => document.activeElement?.textContent?.trim();
const headerTabStops = () =>
	Array.from(document.querySelectorAll('[role="columnheader"][tabindex="0"]')).map((element) =>
		element.textContent?.trim()
	);

describe('DataGrid tab stop with the first column hidden', () => {
	it('goes into the grid at the first column that shows', async () => {
		await render(ManyRowsTest, { hiddenColumns: ['name'] });

		await userEvent.keyboard('{Tab}');
		expect(focusedText()).toBe('city');
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedText()).toBe('city 1');
	});

	it('moves when the first column hides, and goes back with it', async () => {
		const screen = await render(ManyRowsTest, { hiddenColumns: [] as string[] });
		await expect.poll(headerTabStops).toEqual(['name']);

		await screen.rerender({ hiddenColumns: ['name', 'city'] });
		await expect.poll(headerTabStops).toEqual(['zip']);

		await screen.rerender({ hiddenColumns: [] });
		await expect.poll(headerTabStops).toEqual(['name']);
	});
});
