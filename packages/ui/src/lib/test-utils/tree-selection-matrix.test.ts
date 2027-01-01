import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Tree from './tree-contract-test.svelte';

const items = () => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
const byName = (name: string) =>
	items().find((element) => element.textContent?.trim().startsWith(name))!;
const settle = () => new Promise((resolve) => setTimeout(resolve, 80));
const selectedNames = () =>
	items()
		.filter((element) => element.getAttribute('aria-selected') === 'true')
		.map((element) => element.textContent?.trim().split(/\s/)[0]);

describe('tree selection matrix', () => {
	const MODES = ['none', 'single', 'multiple'] as const;
	const BEHAVIORS = ['toggle', 'replace'] as const;
	const PROPAGATION = ['none', 'descendants'] as const;
	const SCRIPTS: [string, string[]][] = [
		['two items with Space', [' ', '{ArrowDown}', ' ']],
		['the same item twice', [' ', ' ']],
		['a branch and its child', [' ', '{ArrowDown}', ' ']],
		['Shift and the arrows', ['{Shift>}{ArrowDown}{ArrowDown}{/Shift}']],
		['select all and Escape', ['{Control>}a{/Control}', '{Escape}']]
	];

	for (const selectionMode of MODES) {
		for (const selectionBehavior of BEHAVIORS) {
			for (const selectionPropagation of PROPAGATION) {
				for (const disallowEmptySelection of [false, true]) {
					const label = `${selectionMode} / ${selectionBehavior} / ${selectionPropagation}${disallowEmptySelection ? ' / no empty' : ''}`;
					it.each(SCRIPTS)(`${label}: keeps its rules after %s`, async (_name, keys) => {
						const onSelectionChange = vi.fn();
						await render(Tree, {
							selectionMode,
							selectionBehavior,
							selectionPropagation,
							disallowEmptySelection,
							disabledKeys: ['a2'],
							onSelectionChange
						});
						byName('Alpha').focus();
						for (const press of keys) {
							await userEvent.keyboard(press);
							await settle();
						}
						const names = selectedNames();
						if (selectionMode === 'none') expect(names).toEqual([]);
						// Propagation makes a branch show all its descendants as selected, so the bound of one
						// holds for the single mode with no propagation only.
						if (selectionMode === 'single' && selectionPropagation === 'none') {
							expect(names.length).toBeLessThanOrEqual(1);
						}
						expect(names).not.toContain('Apricot');
						expect(new Set(names).size).toBe(names.length);
					});
				}
			}
		}
	}

	it.each([
		['empty is allowed', false, 0],
		['empty is not allowed', true, 1]
	])('clears the last selected item when %s', async (_name, disallowEmptySelection, expected) => {
		await render(Tree, {
			selectionMode: 'single',
			disallowEmptySelection,
			defaultSelectedKeys: ['c']
		});
		byName('Cherry').focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(selectedNames()).toHaveLength(expected);
	});

	it.each([
		['empty is allowed', false, 0],
		['empty is not allowed', true, 1]
	])('unselects the last of many when %s', async (_name, disallowEmptySelection, expected) => {
		await render(Tree, {
			selectionMode: 'multiple',
			disallowEmptySelection,
			defaultSelectedKeys: ['c']
		});
		byName('Cherry').focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(selectedNames()).toHaveLength(expected);
	});

	it('selects the children with the parent when the propagation says so', async () => {
		await render(Tree, { selectionPropagation: 'descendants' });
		byName('Berry').focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(selectedNames()).toEqual(expect.arrayContaining(['Berry', 'Blue', 'Black']));
	});

	it('does not select a disabled child through its parent', async () => {
		await render(Tree, { selectionPropagation: 'descendants', disabledKeys: ['b2'] });
		byName('Berry').focus();
		await userEvent.keyboard(' ');
		await settle();
		expect(selectedNames()).not.toContain('Black');
	});

	it.each([
		['a', 'Apple'],
		['b', 'Berry'],
		['c', 'Cherry'],
		['d', 'Date'],
		['bl', 'Blue'],
		['z', 'Alpha']
	])('moves to the item that starts with %s when the user types', async (typed, expected) => {
		await render(Tree, { selectionMode: 'none' });
		byName('Alpha').focus();
		await userEvent.keyboard(typed);
		await settle();
		const active = document.activeElement?.textContent?.trim() ?? '';
		expect(active.startsWith(expected)).toBe(true);
	});

	it.each([
		['Home', '{Home}', 'Alpha'],
		['End', '{End}', 'Date'],
		['ArrowDown past the end', '{End}{ArrowDown}', 'Date'],
		['ArrowUp past the start', '{Home}{ArrowUp}', 'Alpha']
	])('keeps the focus on an item with %s', async (_name, keys, expected) => {
		await render(Tree, { selectionMode: 'none' });
		byName('Cherry').focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(document.activeElement?.textContent?.trim().startsWith(expected)).toBe(true);
	});

	it.each([
		['ArrowRight on a leaf stays', 'Cherry', '{ArrowRight}', 'Cherry'],
		['ArrowRight on an open branch goes to the first child', 'Alpha', '{ArrowRight}', 'Apple'],
		['ArrowLeft on a child goes to the parent', 'Blue', '{ArrowLeft}', 'Berry']
	])('%s', async (_name, from, keys, expected) => {
		await render(Tree, { selectionMode: 'none' });
		byName(from).focus();
		await userEvent.keyboard(keys);
		await settle();
		expect(document.activeElement?.textContent?.trim().startsWith(expected)).toBe(true);
	});

	it('does not run an action on a disabled item', async () => {
		const onAction = vi.fn();
		await render(Tree, { selectionMode: 'none', disabledKeys: ['d'], onAction });
		byName('Date').click();
		await settle();
		expect(onAction).not.toHaveBeenCalledWith('d');
	});

	it.each([
		['selection', 'selection'],
		['all', 'all']
	] as const)('treats a disabled item with the %s behavior', async (_name, disabledBehavior) => {
		const onAction = vi.fn();
		await render(Tree, {
			selectionMode: 'multiple',
			disabledBehavior,
			disabledKeys: ['d'],
			onAction
		});
		byName('Date').click();
		await settle();
		expect(selectedNames()).not.toContain('Date');
	});
});
