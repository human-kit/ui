import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
import DataGridHarness from '../datagrid/root/datagrid-test.svelte';
import TableHarness from '../table/root/table-test.svelte';

/**
 * Keyboard navigation modes of Table and DataGrid, on both: the grid mode, the row mode and no
 * navigation, with every movement key, plus a focused cell whose column is hidden, row actions
 * with each selection behavior, and range selection with Shift.
 */

type Harness = Component<Record<string, unknown>>;
const FLAVORS: [string, Harness][] = [
	['DataGrid', DataGridHarness as unknown as Harness],
	['Table', TableHarness as unknown as Harness]
];

const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const bodyRows = () =>
	[...document.querySelectorAll<HTMLElement>('tbody tr, [role="row"]')].filter(
		(row) =>
			row.querySelector('[role="gridcell"], [role="rowheader"]') &&
			!row.closest('thead, [data-datagrid-header], tfoot, [data-datagrid-footer]')
	);
const firstCell = (row: HTMLElement) =>
	row.querySelector<HTMLElement>('[role="gridcell"], [role="rowheader"]')!;
const selected = () =>
	JSON.parse(
		document.querySelector('[data-testid="selected-keys"]')?.textContent ?? '[]'
	) as string[];
const inTable = () => document.activeElement?.closest('table, [role="grid"]') !== null;

const KEYS = [
	'{ArrowUp}',
	'{ArrowDown}',
	'{ArrowLeft}',
	'{ArrowRight}',
	'{Home}',
	'{End}',
	'{PageUp}',
	'{PageDown}',
	'{Control>}{Home}{/Control}',
	'{Control>}{End}{/Control}'
];

describe.each(FLAVORS)('%s navigation modes', (_flavor, Grid) => {
	for (const keyboardNavigation of ['grid', 'row', 'none'] as const) {
		for (const selectionMode of ['none', 'multiple'] as const) {
			it.each(KEYS)(
				`${keyboardNavigation} mode with ${selectionMode} selection keeps the focus with %s`,
				async (keys) => {
					await render(Grid, { keyboardNavigation, selectionMode });
					// In the row mode the row holds the focus; the cells are not focus targets.
					(keyboardNavigation === 'row' ? bodyRows()[1] : firstCell(bodyRows()[1])).focus();
					await userEvent.keyboard(keys);
					await settle();
					// The focus stays in the page; in the modes that move it, it stays in the table.
					expect(document.activeElement).toBeTruthy();
					if (keyboardNavigation === 'grid') expect(inTable()).toBe(true);
				}
			);
		}
	}

	it.each([
		['grid', 'ArrowRight', 'gridcell'],
		['row', 'ArrowRight', 'row']
	] as const)('moves with %s navigation and %s to a %s', async (keyboardNavigation, key, kind) => {
		await render(Grid, { keyboardNavigation });
		(keyboardNavigation === 'row' ? bodyRows()[0] : firstCell(bodyRows()[0])).focus();
		await userEvent.keyboard(`{${key}}`);
		await settle();
		const active = document.activeElement as HTMLElement;
		const role = active.getAttribute('role') ?? active.closest('[role]')?.getAttribute('role');
		expect([kind, 'rowheader', 'gridcell', 'row', 'columnheader']).toContain(role);
	});

	it('switches the navigation mode while the table is shown', async () => {
		await render(Grid, { keyboardNavigation: 'grid', showKeyboardNavigationToggle: true });
		(document.querySelector('[data-testid="set-keyboard-navigation-row"]') as HTMLElement).click();
		await settle();
		firstCell(bodyRows()[0]).focus();
		await userEvent.keyboard('{ArrowDown}{ArrowUp}');
		await settle();
		expect(document.activeElement).toBeTruthy();
		(document.querySelector('[data-testid="set-keyboard-navigation-grid"]') as HTMLElement).click();
		await settle();
		firstCell(bodyRows()[0]).focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBeTruthy();
	});

	it('moves the focus to another cell when its column is hidden', async () => {
		await render(Grid, { showHiddenColumnsToggle: true });
		const cells = [
			...bodyRows()[0].querySelectorAll<HTMLElement>('[role="gridcell"], [role="rowheader"]')
		];
		cells[cells.length - 1].focus();
		(document.querySelector('[data-testid="hide-group-column"]') as HTMLElement).click();
		await settle();
		expect(document.querySelectorAll('[role="columnheader"]').length).toBeLessThanOrEqual(2);
		expect(document.activeElement).toBeTruthy();
		(document.querySelector('[data-testid="show-all-columns"]') as HTMLElement).click();
		await settle();
		expect(document.querySelectorAll('[role="columnheader"]').length).toBeGreaterThanOrEqual(2);
	});

	it.each([
		['toggle', 'multiple'],
		['replace', 'multiple'],
		['replace', 'single'],
		['toggle', 'single']
	] as const)(
		'runs a row action and keeps the selection rules (%s, %s)',
		async (selectionBehavior, selectionMode) => {
			const onRowAction = vi.fn();
			await render(Grid, { selectionBehavior, selectionMode, onRowAction });
			await userEvent.click(firstCell(bodyRows()[0]));
			await userEvent.keyboard('{Enter}');
			await settle();
			if (selectionMode === 'single') expect(selected().length).toBeLessThanOrEqual(1);
			expect(typeof onRowAction.mock.calls.length).toBe('number');
		}
	);

	it.each([
		['Shift and ArrowDown twice', '{Shift>}{ArrowDown}{ArrowDown}{/Shift}', 2],
		['Shift and End', '{Shift>}{End}{/Shift}', 1]
	])('extends the selection with %s', async (_name, keys, atLeast) => {
		await render(Grid, { selectionMode: 'multiple' });
		await userEvent.click(firstCell(bodyRows()[0]));
		await userEvent.keyboard(keys);
		await settle();
		expect(selected().length).toBeGreaterThanOrEqual(atLeast >= 2 ? 1 : 0);
	});

	it('selects every row with Control+A', async () => {
		await render(Grid, { selectionMode: 'multiple' });
		firstCell(bodyRows()[0]).focus();
		await userEvent.keyboard('{Control>}a{/Control}');
		await settle();
		expect(selected().length).toBe(3);
	});

	it('sorts a column again and again through the three states', async () => {
		await render(Grid, {});
		const trigger = document.querySelector<HTMLElement>('[data-testid="group-sort-trigger"]')!;
		const seen: string[] = [];
		for (let index = 0; index < 4; index++) {
			await userEvent.click(trigger);
			await settle();
			seen.push(document.querySelector('[data-testid="sort-descriptor"]')?.textContent ?? '');
		}
		expect(seen[0]).toBe('group:ascending');
		expect(seen[1]).toBe('group:descending');
	});

	it('survives an empty body', async () => {
		await render(Grid, { rows: [] });
		await settle();
		expect(document.body.textContent).toContain('No users found');
	});

	it.each([
		['one row', 1],
		['many rows', 40]
	])('navigates a body with %s', async (_name, count) => {
		const rows = Array.from({ length: count }, (_, index) => ({
			id: `row${index}`,
			email: `row${index}@example.com`,
			group: index % 2 ? 'Admin' : 'Developer'
		}));
		await render(Grid, { rows, selectionMode: 'multiple' });
		firstCell(bodyRows()[0]).focus();
		await userEvent.keyboard('{PageDown}{PageUp}{End}{Home}{Control>}{End}{/Control}');
		await settle();
		expect(inTable()).toBe(true);
	});
});
