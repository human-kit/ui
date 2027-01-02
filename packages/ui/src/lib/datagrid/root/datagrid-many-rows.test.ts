import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { DataGridContext } from './context.svelte.js';
import ManyRowsTest from './datagrid-many-rows-test.svelte';

const row = (id: number) => document.querySelector<HTMLElement>(`[data-testid="row-${id}"]`)!;
const rowIndexes = () =>
	Array.from(document.querySelectorAll('[data-datagrid-body] [role="row"]')).map((element) =>
		Number(element.getAttribute('aria-rowindex'))
	);

const tabStops = () =>
	Array.from(document.querySelectorAll('[role="grid"] [tabindex="0"]')).map((element) =>
		element.textContent?.trim()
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

	it('asks only the cells of two rows for a move of the focus', async () => {
		let context!: DataGridContext;
		await render(ManyRowsTest, { count: 100, onContext: (value) => (context = value) });
		await expect.poll(() => row(100)?.getAttribute('aria-rowindex')).toBe('101');
		await userEvent.click(row(50).children[1]);

		const asked = [vi.spyOn(context, 'isCellFocused'), vi.spyOn(context, 'isCellTabStop')];
		await userEvent.keyboard('{ArrowDown}');
		expect(document.activeElement?.textContent).toBe('city 51');
		await expect.poll(() => row(51).children[1].getAttribute('data-focused')).toBe('true');
		expect(row(50).children[1].getAttribute('data-focused')).toBeNull();
		expect(tabStops()).toEqual(['name', 'city 51']);

		// Two rows of six cells, two questions each. All the 100 rows were asked before.
		const questions = asked.reduce((total, spy) => total + spy.mock.calls.length, 0);
		expect(questions).toBeGreaterThan(0);
		expect(questions).toBeLessThanOrEqual(24);
	});
});
