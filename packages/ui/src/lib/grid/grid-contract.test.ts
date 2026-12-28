import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
import CheckboxHarness from './grid-checkbox-test.svelte';
import GridHarness from './grid-test.svelte';

/**
 * The keyboard and selection contract of Table and DataGrid. Both have the same parts, so each
 * case runs on both through one table of keys and the cell the focus lands on.
 */

type Harness = Component<Record<string, unknown>>;
const FLAVORS: [string, Harness, Harness][] = [
	['Grid', GridHarness as unknown as Harness, CheckboxHarness as unknown as Harness]
];

/** `col` is the aria-colindex of the focused cell and `kind` its role. */
function where(): string {
	const element = document.activeElement as HTMLElement | null;
	const cell = element?.closest<HTMLElement>(
		'[role="columnheader"], [role="gridcell"], [role="rowheader"]'
	);
	const row = element?.closest<HTMLElement>('[role="row"], [role="row"]');
	const rowIndex = row ? [...(row.parentElement?.children ?? [])].indexOf(row) : -1;
	const section = row?.closest('[data-grid-header], [data-grid-header]') ? 'head' : 'body';
	return `${cell?.getAttribute('role')}/col${cell?.getAttribute('aria-colindex')}/${section}${section === 'body' ? rowIndex : ''}`;
}
const byId = (id: string) => {
	const checkbox = '[data-grid-checkbox]';
	if (id === 'header-checkbox')
		return document.querySelector<HTMLElement>(`[data-grid-header] ${checkbox}`)!;
	if (id.startsWith('row-checkbox-'))
		return document.querySelector<HTMLElement>(
			`[data-testid="${id.replace('row-checkbox', 'selection-cell')}"] ${checkbox}`
		)!;
	if (id === 'group-sort-trigger')
		return document.querySelector<HTMLElement>('[data-column="group"] [data-grid-sort-trigger]')!;
	return document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
};
const settle = () => new Promise((resolve) => setTimeout(resolve, 100));

describe.each(FLAVORS)('%s sort trigger keyboard', (_name, Grid) => {
	it.each([
		['ArrowUp stays on the header row', '{ArrowUp}', 'columnheader/col2/head'],
		['ArrowDown goes to the first body cell', '{ArrowDown}', 'gridcell/col2/body0'],
		['ArrowLeft goes to the previous header', '{ArrowLeft}', 'columnheader/col1/head'],
		['ArrowRight stays at the last column', '{ArrowRight}', 'columnheader/col2/head'],
		['Home goes to the first header of the row', '{Home}', 'columnheader/col1/head'],
		['End goes to the last header of the row', '{End}', 'columnheader/col2/head'],
		[
			'Control+Home goes to the first cell of the grid',
			'{Control>}{Home}{/Control}',
			'columnheader/col1/head'
		],
		[
			'Control+End goes to the last cell of the grid',
			'{Control>}{End}{/Control}',
			'gridcell/col2/body2'
		]
	])('%s', async (_label, keys, expected) => {
		render(Grid, {});
		byId('group-sort-trigger').focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(where()).toBe(expected);
	});

	it.each([
		['Enter', '{Enter}'],
		['Space', ' ']
	])('sorts with %s and keeps the focus on the trigger', async (_label, keys) => {
		render(Grid, {});
		const trigger = byId('group-sort-trigger');
		trigger.focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => byId('sort-descriptor').textContent).toBe('group:ascending');
		expect(document.activeElement).toBe(trigger);
		await userEvent.keyboard(keys);
		await expect.poll(() => byId('sort-descriptor').textContent).toBe('group:descending');
	});

	it('does not show the focus ring after a mouse press', async () => {
		render(Grid, {});
		const trigger = byId('group-sort-trigger');
		await userEvent.click(trigger);
		expect(trigger.closest('[role="columnheader"]')?.hasAttribute('data-focus-visible')).toBe(
			false
		);
	});
});

describe.each(FLAVORS)('%s checkbox keyboard', (_name, _grid, Grid) => {
	it.each([
		[
			'ArrowDown from the header goes to the first row',
			'header-checkbox',
			'{ArrowDown}',
			'gridcell/col1/body0'
		],
		[
			'ArrowUp from the first row goes to the header',
			'row-checkbox-danilo',
			'{ArrowUp}',
			'columnheader/col1/head'
		],
		[
			'ArrowDown from a row goes to the next row',
			'row-checkbox-danilo',
			'{ArrowDown}',
			'gridcell/col1/body1'
		],
		[
			'ArrowRight goes to the next column',
			'row-checkbox-zahra',
			'{ArrowRight}',
			'rowheader/col2/body1'
		],
		[
			'ArrowLeft from the first column moves the focus to the row',
			'row-checkbox-zahra',
			'{ArrowLeft}',
			'undefined/colundefined/body1'
		],
		[
			'End goes to the last column of the row',
			'row-checkbox-zahra',
			'{End}',
			'gridcell/col3/body1'
		],
		[
			'Home stays at the first column of the row',
			'row-checkbox-zahra',
			'{Home}',
			'gridcell/col1/body1'
		],
		[
			'Control+End goes to the last cell',
			'row-checkbox-danilo',
			'{Control>}{End}{/Control}',
			'gridcell/col3/body2'
		],
		[
			'Control+Home goes to the first cell',
			'row-checkbox-jasper',
			'{Control>}{Home}{/Control}',
			'columnheader/col1/head'
		],
		['PageDown goes down', 'row-checkbox-danilo', '{PageDown}', 'gridcell/col1/body2'],
		[
			'PageUp goes up to the first body row',
			'row-checkbox-jasper',
			'{PageUp}',
			'gridcell/col1/body0'
		]
	])('%s', async (_label, start, keys, expected) => {
		render(Grid, {});
		byId(start).focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(where()).toBe(expected);
	});

	it('selects every row with Control+A in the multiple mode', async () => {
		render(Grid, {});
		byId('row-checkbox-danilo').focus();
		await userEvent.keyboard('{Control>}a{/Control}');
		await expect
			.poll(() => document.querySelectorAll('[data-row-selected="true"]').length)
			.toBeGreaterThan(0);
		expect(byId('header-checkbox').getAttribute('aria-checked')).toBe('true');
	});

	it('does not select every row with Control+A in the single mode', async () => {
		render(Grid, { selectionMode: 'single' });
		byId('row-checkbox-danilo').focus();
		await userEvent.keyboard('{Control>}a{/Control}');
		await settle();
		expect(document.querySelectorAll('[data-row-selected="true"]').length).toBe(0);
	});

	it.each([
		['Space', ' '],
		['Enter', '{Enter}']
	])('selects and clears a row with %s', async (_label, keys) => {
		render(Grid, {});
		const checkbox = byId('row-checkbox-zahra');
		checkbox.focus();
		await userEvent.keyboard(keys);
		await expect.poll(() => checkbox.getAttribute('aria-checked')).toBe('true');
		await userEvent.keyboard(keys);
		await expect.poll(() => checkbox.getAttribute('aria-checked')).toBe('false');
	});

	it('does not select a disabled row', async () => {
		render(Grid, { disabledKeys: ['zahra'] });
		const checkbox = byId('row-checkbox-zahra');
		checkbox.focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(checkbox.getAttribute('aria-checked')).not.toBe('true');
	});

	it('keeps the header checkbox mixed while some rows are selected', async () => {
		render(Grid, { initialSelectedKeys: ['danilo'] });
		expect(byId('header-checkbox').getAttribute('aria-checked')).toBe('mixed');
	});
});
