import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TableTest from './grid-test.svelte';

describe('Grid.SortTrigger', () => {
	it('does not let a shift and click on a sortable header select text', async () => {
		render(TableTest);
		const header = document
			.querySelector<HTMLElement>('[data-column="group"] [data-grid-sort-trigger]')!
			.closest<HTMLElement>('[role="columnheader"]')!;
		// Safari has only the name with a prefix.
		const select = () => {
			const style = getComputedStyle(header);
			return style.getPropertyValue('user-select') || style.getPropertyValue('-webkit-user-select');
		};
		await expect.poll(select).toBe('none');
	});

	it('keeps the header cell as the grid tab stop and toggles sort explicitly', async () => {
		render(TableTest);

		const groupHeader = document.querySelectorAll<HTMLElement>(
			'[data-grid-header] [role="columnheader"]'
		)[1]!;
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		groupHeader.focus();

		await expect.poll(() => document.activeElement).toBe(groupHeader);
		// Only the button of the current header cell is in the tab order.
		expect(groupHeader.getAttribute('tabindex')).toBe('0');
		expect(groupSortTrigger.tabIndex).toBe(0);
		expect(groupSortTrigger.getAttribute('data-sort-direction')).toBeNull();

		await userEvent.click(groupSortTrigger);

		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');
		await expect.element(groupHeader).toHaveAttribute('aria-sort', 'ascending');
		await expect.poll(() => groupSortTrigger.getAttribute('data-sorted')).toBe('true');
		await expect.poll(() => groupSortTrigger.getAttribute('data-sort-direction')).toBe('ascending');
	});

	it('keeps the snippet sortDirection in sync for controlled initial, toggle, and clear states', async () => {
		render(TableTest, {
			initialSortDescriptor: { column: 'group', direction: 'ascending' },
			showSortClearButton: true
		});

		const groupHeader = document.querySelectorAll<HTMLElement>(
			'[data-grid-header] [role="columnheader"]'
		)[1]!;
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;
		const clearSortButton = document.querySelector<HTMLElement>('[data-testid="clear-sort"]')!;

		await expect.element(groupHeader).toHaveAttribute('aria-sort', 'ascending');
		await expect.poll(() => groupSortTrigger.getAttribute('data-sort-direction')).toBe('ascending');

		await userEvent.click(groupSortTrigger);

		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:descending');
		await expect.element(groupHeader).toHaveAttribute('aria-sort', 'descending');
		await expect
			.poll(() => groupSortTrigger.getAttribute('data-sort-direction'))
			.toBe('descending');

		await userEvent.click(clearSortButton);

		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('');
		await expect.element(groupHeader).not.toHaveAttribute('aria-sort');
		await expect.poll(() => groupSortTrigger.getAttribute('data-sort-direction')).toBeNull();
		await expect.poll(() => groupSortTrigger.getAttribute('data-sorted')).toBeNull();
	});

	it('allows tabbing from the header cell into the trigger button', async () => {
		render(TableTest);

		const groupHeader = document.querySelectorAll<HTMLElement>(
			'[data-grid-header] [role="columnheader"]'
		)[1]!;
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		groupHeader.focus();
		await userEvent.keyboard('{Tab}');

		await expect.poll(() => document.activeElement).toBe(groupSortTrigger);
	});
});
