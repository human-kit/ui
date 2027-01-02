import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ColumnIndexTest from '../cell/datagrid-cell-column-index-test.svelte';
import InteractiveCellTest from './datagrid-interactive-cell-test.svelte';

describe('DataGrid.InteractiveCell', () => {
	it('keeps grid keyboard navigation when focus is on the cell', async () => {
		await render(InteractiveCellTest);
		const firstCell = document.querySelector<HTMLElement>(
			'[data-testid="interactive-cell-danilo"]'
		)!;

		firstCell.focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect
			.poll(() => document.activeElement?.getAttribute('data-testid'))
			.toBe('interactive-cell-zahra');
	});

	it('lets nested controls own keyboard events', async () => {
		await render(InteractiveCellTest);
		const input = document.querySelector<HTMLInputElement>('[data-testid="group-input-danilo"]')!;

		input.focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect.poll(() => document.activeElement).toBe(input);
	});

	it('does not trigger row actions from nested control clicks', async () => {
		await render(InteractiveCellTest);
		const button = document.querySelector<HTMLButtonElement>(
			'[data-testid="group-button-danilo"]'
		)!;

		await userEvent.click(button);

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('[]');
	});

	it('uses columnIndex, and not its place in the row, to find its column', async () => {
		await render(ColumnIndexTest);
		const cell = document.querySelector<HTMLElement>('[data-testid="last-interactive"]')!;

		await expect.poll(() => cell.getAttribute('data-column-index')).toBe('3');
		expect(cell.getAttribute('aria-colindex')).toBe('4');
		expect(cell.hasAttribute('columnindex')).toBe(false);

		// The arrow goes up and down in column D.
		cell.focus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(() => document.activeElement?.textContent).toBe('last');
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent).toBe('d');
	});
});
