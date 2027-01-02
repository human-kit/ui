import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataGridTest from '../root/datagrid-test.svelte';
import DataGridBodyItemsTest from './datagrid-body-items-test.svelte';
import DataGridBodyRecycleTest from './datagrid-body-recycle-test.svelte';

describe('DataGrid.Body', () => {
	it('marks the body as empty when there are no rows', async () => {
		await render(DataGridTest, { rows: [] });
		expect(document.querySelector('[data-datagrid-body][data-empty]')).toBeTruthy();
	});

	it('supports item-driven virtualization with typed items and a fixed default overscan', async () => {
		await render(DataGridBodyItemsTest);

		await expect
			.poll(() => document.querySelector('[role="grid"]')?.getAttribute('aria-rowcount'))
			.toBe('121');
		// 240px viewport / 32px rows = 8 visible, + 18 overscan = index 25, snapped
		// up to the next multiple of the 5-row block = index 29 (row-030).
		await expect
			.poll(() => document.querySelectorAll('[data-datagrid-body] [role="row"]').length)
			.toBeLessThan(35);
		expect(document.querySelector('[data-datagrid-body] [data-item-id="row-001"]')).toBeTruthy();
		await expect
			.poll(() => Boolean(document.querySelector('[data-datagrid-body] [data-item-id="row-030"]')))
			.toBe(true);
		await expect
			.poll(() => Boolean(document.querySelector('[data-datagrid-body] [data-item-id="row-031"]')))
			.toBe(false);
	});

	it('keeps aria-rowindex aligned with the logical row index while virtualizing', async () => {
		await render(DataGridBodyItemsTest);

		// Header rows are numbered first (1-based), body rows continue after them.
		await expect
			.poll(() =>
				document.querySelector('[data-datagrid-header] [role="row"]')?.getAttribute('aria-rowindex')
			)
			.toBe('1');
		await expect
			.poll(() =>
				document
					.querySelector('[data-datagrid-body] [data-item-id="row-001"]')
					?.getAttribute('aria-rowindex')
			)
			.toBe('2');

		const scroller = document.querySelector('[role="grid"]')?.parentElement;
		expect(scroller).toBeTruthy();
		scroller!.scrollTop = 40 * 32;
		scroller!.dispatchEvent(new Event('scroll'));

		// rowHeight 32, scrollTop 1280 → start index 40, minus the default overscan
		// of 18 = 22, snapped down to the 5-row block boundary = logical index 20
		// (row-021) → aria-rowindex 1 (header) + 20 + 1 = 22.
		await expect
			.poll(() =>
				document
					.querySelector('[data-datagrid-body] [role="row"][data-item-id]')
					?.getAttribute('data-item-id')
			)
			.toBe('row-021');
		expect(
			document
				.querySelector('[data-datagrid-body] [role="row"][data-item-id]')
				?.getAttribute('aria-rowindex')
		).toBe('22');
	});

	describe('virtualizer.recycle', () => {
		function scrollTo(row: number) {
			const scroller = document.querySelector('[role="grid"]')!.parentElement!;
			scroller.scrollTop = row * 32;
			scroller.dispatchEvent(new Event('scroll'));
		}

		function itemIds() {
			return [...document.querySelectorAll('[data-datagrid-body] [role="row"][data-item-id]')].map(
				(row) => row.getAttribute('data-item-id')
			);
		}

		it('gives the row of an item that left to an item that enters', async () => {
			await render(DataGridBodyRecycleTest);
			await expect.poll(() => itemIds().includes('row-001')).toBe(true);

			const firstRow = document.querySelector(
				'[data-datagrid-body] [role="row"][data-item-id="row-001"]'
			);

			scrollTo(100);
			await expect.poll(() => itemIds().includes('row-101')).toBe(true);

			expect(itemIds().includes('row-001')).toBe(false);
			// The element is the same one, now for another item.
			expect(firstRow?.isConnected).toBe(true);
			expect(firstRow?.getAttribute('data-item-id')).not.toBe('row-001');
		});

		it('keeps the content and the row index of each row in line with its item', async () => {
			await render(DataGridBodyRecycleTest);
			await expect.poll(() => itemIds().includes('row-001')).toBe(true);

			scrollTo(100);
			await expect.poll(() => itemIds().includes('row-101')).toBe(true);

			const row = document.querySelector(
				'[data-datagrid-body] [role="row"][data-item-id="row-101"]'
			)!;
			expect(row.textContent).toContain('Label 101');
			// One header row, then the body rows: the 101st item is row 102.
			expect(row.getAttribute('aria-rowindex')).toBe('102');
		});

		it('builds no new row while it scrolls by small steps', async () => {
			await render(DataGridBodyRecycleTest);
			await expect.poll(() => itemIds().includes('row-001')).toBe(true);

			const rows = new Set(
				document.querySelectorAll('[data-datagrid-body] [role="row"][data-item-id]')
			);
			const count = rows.size;

			// Both edges of the window move in the same step, so no step grows the window.
			for (let row = 3; row <= 60; row += 3) {
				scrollTo(row);
				await expect
					.poll(() => itemIds().includes(`row-${String(row + 1).padStart(3, '0')}`))
					.toBe(true);
				expect(
					document.querySelectorAll('[data-datagrid-body] [role="row"][data-item-id]')
				).toHaveLength(count);
				for (const row of document.querySelectorAll(
					'[data-datagrid-body] [role="row"][data-item-id]'
				)) {
					expect(rows.has(row)).toBe(true);
				}
			}
		});

		it('builds a new row for every item that enters when recycle is off', async () => {
			await render(DataGridBodyRecycleTest, { recycle: false });
			await expect.poll(() => itemIds().includes('row-001')).toBe(true);

			const firstRow = document.querySelector(
				'[data-datagrid-body] [role="row"][data-item-id="row-001"]'
			);
			scrollTo(100);
			await expect.poll(() => itemIds().includes('row-101')).toBe(true);

			expect(firstRow?.isConnected).toBe(false);
		});
	});
});
