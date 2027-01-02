import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const row = (id: number) => document.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;
const rowIndexes = () =>
	Array.from(document.querySelectorAll('[data-datagrid-body] [role="row"]')).map((element) =>
		Number(element.getAttribute('aria-rowindex'))
	);

describe('DataGrid with many rows', () => {
	// The time grew with the square of the cells.
	it.each([false, true])(
		'mounts hundreds of rows in a short time (rows of the consumer: %s)',
		async (manual) => {
			const start = performance.now();
			await render(ManyRowsTest, { count: 800, manual });
			await expect.poll(() => row(800)?.getAttribute('aria-rowindex')).toBe('801');
			expect(performance.now() - start).toBeLessThan(4000);
		},
		30_000
	);

	it.each([false, true])(
		'keeps the row indexes in order as rows come and go (rows of the consumer: %s)',
		async (manual) => {
			const screen = await render(ManyRowsTest, { manual });
			expect(rowIndexes()).toEqual([2, 3, 4]);

			await userEvent.click(screen.getByText('Add first'));
			await expect.poll(rowIndexes).toEqual([2, 3, 4, 5]);

			await userEvent.click(screen.getByText('Remove first'));
			await userEvent.click(screen.getByText('Remove first'));
			await expect.poll(rowIndexes).toEqual([2, 3]);
		}
	);

	it('has its tab stop in the first row without a header under row navigation', async () => {
		const screen = await render(ManyRowsTest, { header: false, keyboardNavigation: 'row' });
		await expect.poll(() => row(1).tabIndex).toBe(0);

		await userEvent.click(screen.getByText('Remove first'));
		await expect.poll(() => row(2).tabIndex).toBe(0);
		expect(document.querySelectorAll('[role="grid"] [tabindex="0"]')).toHaveLength(1);
	});
});
