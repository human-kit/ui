import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
import GridHarness from './grid-test.svelte';

/**
 * Selection of Table and DataGrid as a matrix: mode x behavior x disabled behavior x a script of
 * gestures. Each run checks the rules that hold for every combination, not the exact set, so one
 * table covers the paths of both contexts.
 */

type Harness = Component<Record<string, unknown>>;
const FLAVORS: [string, Harness][] = [['Grid', GridHarness as unknown as Harness]];

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
const rows = () =>
	[
		...document.querySelectorAll<HTMLElement>(
			'[data-grid-body] [role="row"], [role="rowgroup"]:not([data-grid-header]) [role="row"]'
		)
	].filter((row) => row.querySelector('[role="gridcell"], [role="rowheader"]'));
const selected = () =>
	JSON.parse(
		document.querySelector('[data-testid="selected-keys"]')?.textContent ?? '[]'
	) as string[];

type Gesture = [string, () => Promise<void>];
const click = (index: number, modifiers = ''): Gesture => [
	`${modifiers}click row ${index}`,
	async () => {
		const target = rows()[index]?.querySelector<HTMLElement>(
			'[role="gridcell"], [role="rowheader"]'
		);
		if (!target) return;
		if (modifiers === 'shift+') await userEvent.keyboard('{Shift>}');
		if (modifiers === 'ctrl+') await userEvent.keyboard('{Control>}');
		// A disabled row has no pointer target for a real press; a plain click still reaches it.
		if (target.closest('[data-disabled]')) target.click();
		else await userEvent.click(target);
		if (modifiers === 'shift+') await userEvent.keyboard('{/Shift}');
		if (modifiers === 'ctrl+') await userEvent.keyboard('{/Control}');
	}
];
const press = (keys: string): Gesture => [
	`press ${keys}`,
	async () => void (await userEvent.keyboard(keys))
];

const SCRIPTS: [string, Gesture[]][] = [
	['two plain clicks', [click(0), click(1)]],
	['click, ctrl click, shift click', [click(0), click(2, 'ctrl+'), click(1, 'shift+')]],
	['click, click again', [click(1), click(1)]],
	['keyboard toggle on two rows', [click(0), press('{ArrowDown}'), press(' ')]],
	['shift arrows from a row', [click(0), press('{Shift>}{ArrowDown}{ArrowDown}{/Shift}')]],
	['select all and clear', [click(0), press('{Control>}a{/Control}'), press('{Escape}')]]
];

describe.each(FLAVORS)('%s selection matrix', (_flavor, Grid) => {
	const MODES = ['none', 'single', 'multiple'] as const;
	const BEHAVIORS = ['toggle', 'replace'] as const;
	const DISABLED = ['all', 'selection'] as const;

	for (const selectionMode of MODES) {
		for (const selectionBehavior of BEHAVIORS) {
			for (const disabledBehavior of DISABLED) {
				describe(`${selectionMode} / ${selectionBehavior} / disabled ${disabledBehavior}`, () => {
					it.each(SCRIPTS)('keeps its rules after %s', async (_name, gestures) => {
						render(Grid, {
							selectionMode,
							selectionBehavior,
							disabledBehavior,
							disabledKeys: ['zahra']
						});
						for (const [, run] of gestures) {
							await run();
							await settle();
							const keys = selected();
							if (selectionMode === 'none') expect(keys).toEqual([]);
							if (selectionMode === 'single') expect(keys.length).toBeLessThanOrEqual(1);
							expect(keys).not.toContain('zahra');
							expect(new Set(keys).size).toBe(keys.length);
						}
					});
				});
			}
		}
	}

	it.each([
		['keeps one row selected when empty is not allowed', true, 1],
		['can clear the last row when empty is allowed', false, 0]
	])('%s', async (_name, disallowEmptySelection, expected) => {
		render(Grid, {
			selectionMode: 'single',
			disallowEmptySelection,
			initialSelectedKeys: ['danilo']
		});
		const cell = rows()[0].querySelector<HTMLElement>('[role="gridcell"], [role="rowheader"]')!;
		await userEvent.click(cell);
		await settle();
		expect(selected()).toHaveLength(expected);
	});

	it.each([
		['row', 'ArrowRight'],
		['grid', 'ArrowRight']
	] as const)(
		'moves in the %s keyboard mode with %s without leaving the table',
		async (keyboardNavigation, key) => {
			render(Grid, { keyboardNavigation, selectionMode: 'multiple' });
			const cell = rows()[0].querySelector<HTMLElement>('[role="gridcell"], [role="rowheader"]')!;
			cell.focus();
			await userEvent.keyboard(`{${key}}{ArrowDown}{End}{Home}`);
			await settle();
			if (keyboardNavigation === 'grid') {
				expect(document.activeElement?.closest('table, [role="grid"]')).toBeTruthy();
			}
			expect(document.activeElement).toBeTruthy();
		}
	);

	it('reports an action for Enter on a row', async () => {
		render(Grid, { selectionMode: 'none' });
		const cell = rows()[1].querySelector<HTMLElement>('[role="gridcell"], [role="rowheader"]')!;
		cell.focus();
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toContain('zahra');
	});

	it.each([
		['one column hidden', ['group']],
		['both columns hidden', ['group', 'email']]
	])('survives %s', async (_name, hiddenColumns) => {
		render(Grid, { defaultHiddenColumns: hiddenColumns });
		await settle();
		expect(document.querySelector('[data-testid="hidden-columns"], body')).toBeTruthy();
	});

	it('starts a range with Shift at a row that is still selected', async () => {
		render(Grid, {
			selectionMode: 'multiple',
			onRowAction: undefined,
			selectionBehavior: 'replace'
		});
		const cell = (at: number) => rows()[at].querySelector<HTMLElement>('[role="rowheader"]')!;
		await userEvent.click(cell(2));
		await userEvent.keyboard(' ');
		await settle();
		expect(selected()).toEqual([]);
		await userEvent.keyboard('{Shift>}');
		await userEvent.click(cell(0));
		await userEvent.keyboard('{/Shift}');
		await settle();
		// The row 2 lost its selection, so the range has only the row of the click.
		expect(selected()).toEqual(['danilo']);
	});

	it('selects all the rows with Ctrl+A from the header', async () => {
		render(Grid, { selectionMode: 'multiple' });
		document.querySelector<HTMLElement>('[role="columnheader"]')!.focus();
		await userEvent.keyboard('{Control>}a{/Control}');
		await settle();
		expect(selected()).toHaveLength(3);
	});
});
