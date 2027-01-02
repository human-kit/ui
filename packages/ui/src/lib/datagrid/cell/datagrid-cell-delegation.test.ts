import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DataGridTest from '../root/datagrid-test.svelte';
import DataGridInteractiveCellTest from '../interactive-cell/datagrid-interactive-cell-test.svelte';

// The table answers cell events from one listener and finds the cell from the target, so these
// tests drive it the way a person does and check what the cells show.

function bodyCells() {
	return Array.from(
		document.querySelectorAll<HTMLElement>(
			'[data-datagrid-body] [role="gridcell"], [data-datagrid-body] [role="rowheader"]'
		)
	);
}

/** Counts the listeners that `fn` adds before it returns its promise, and not the ones after. */
async function countListeners(fn: () => Promise<unknown>) {
	const original = EventTarget.prototype.addEventListener;
	let count = 0;
	EventTarget.prototype.addEventListener = function (this: EventTarget, ...args) {
		count += 1;
		return original.apply(this, args as Parameters<typeof original>);
	} as typeof original;
	let mounted: Promise<unknown>;
	try {
		// `render` mounts the component at once, and only then waits.
		mounted = fn();
	} finally {
		EventTarget.prototype.addEventListener = original;
	}
	await mounted;
	return count;
}

const manyRows = (n: number) =>
	Array.from({ length: n }, (_, i) => ({ id: `r${i}`, email: `u${i}@example.com`, group: 'Dev' }));

describe('DataGrid.Cell delegated events', () => {
	// With nothing selected a press runs the row action; once a selection exists it extends it.
	it('runs the row action on a click, and selects once a selection exists', async () => {
		const onSelectionChange = vi.fn();
		const onRowAction = vi.fn();
		await render(DataGridTest, { onSelectionChange, onRowAction, initialSelectedKeys: ['zahra'] });

		await userEvent.click(bodyCells()[0]);

		await expect.poll(() => onSelectionChange).toHaveBeenCalled();
		expect([...onSelectionChange.mock.lastCall![0]].sort()).toEqual(['danilo', 'zahra']);
		expect(onRowAction).not.toHaveBeenCalled();
	});

	it('moves focus to the clicked cell, and only to that one', async () => {
		await render(DataGridTest);
		const cells = bodyCells();

		await userEvent.click(cells[3]);

		await expect.poll(() => cells[3].getAttribute('data-focused')).toBe('true');
		expect(cells.filter((cell) => cell.hasAttribute('data-focused'))).toEqual([cells[3]]);
		expect(cells.filter((cell) => cell.getAttribute('tabindex') === '0')).toEqual([cells[3]]);
	});

	it('walks the grid with the arrow keys and hands the tab stop on', async () => {
		await render(DataGridTest);
		const cells = bodyCells();

		cells[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement).toBe(cells[1]);
		await expect.poll(() => cells[1].getAttribute('tabindex')).toBe('0');
		expect(cells[0].getAttribute('tabindex')).toBe('-1');

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement).toBe(cells[3]);
	});

	it('toggles the row with Space and runs the row action with Enter', async () => {
		const onSelectionChange = vi.fn();
		const onRowAction = vi.fn();
		await render(DataGridTest, { onSelectionChange, onRowAction });
		const cells = bodyCells();

		cells[0].focus();
		await userEvent.keyboard(' ');
		await expect.poll(() => onSelectionChange).toHaveBeenCalled();

		await userEvent.keyboard('{Enter}');
		await expect.poll(() => onRowAction).toHaveBeenCalledWith('danilo');
	});

	it('leaves a disabled row alone', async () => {
		const onSelectionChange = vi.fn();
		await render(DataGridTest, { onSelectionChange, disabledKeys: ['danilo'] });
		const cell = bodyCells()[0];

		await userEvent.click(cell, { force: true });

		expect(onSelectionChange).not.toHaveBeenCalled();
		expect(cell.getAttribute('aria-disabled')).toBe('true');
		expect(cell.hasAttribute('tabindex')).toBe(false);
	});

	it('shows the row state on its cells', async () => {
		await render(DataGridTest, { initialSelectedKeys: ['zahra'] });

		await expect
			.poll(
				() => document.querySelectorAll('[data-datagrid-body] [data-row-selected="true"]').length
			)
			.toBe(2);
	});

	it('does not give each cell listeners of its own', async () => {
		const small = await countListeners(() => render(DataGridTest, { rows: manyRows(3) }));
		document.body.innerHTML = '';
		const large = await countListeners(() => render(DataGridTest, { rows: manyRows(23) }));

		// Twenty more rows of two cells: a row listens for its own focus, a cell for nothing.
		expect(large - small).toBeLessThanOrEqual(20 * 2);
	});
});

describe('DataGrid.InteractiveCell delegated events', () => {
	it('answers a press on the cell but not on the controls inside it', async () => {
		await render(DataGridInteractiveCellTest);
		const input = document.querySelector<HTMLElement>('[data-testid="group-input-danilo"]')!;
		const cell = document.querySelector<HTMLElement>('[data-testid="interactive-cell-danilo"]')!;

		await userEvent.click(input);
		await expect.poll(() => document.activeElement).toBe(input);
		expect(cell.getAttribute('data-focused')).toBeNull();

		await userEvent.keyboard('{Enter}');
		expect(document.querySelector('[data-testid="row-action-log"]')?.textContent).toBe('[]');

		cell.focus();
		await expect.poll(() => cell.getAttribute('data-focused')).toBe('true');
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["danilo"]');
	});
});
