import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { Component } from 'svelte';
import AutocompleteHero from '../../autocomplete/demos/hero.svelte';
import AutocompleteMultiple from '../../autocomplete/demos/multiple.svelte';
import MenuHero from '../../menu/demos/hero.svelte';
import SelectHero from '../../select/demos/hero.svelte';
import SelectMultiple from '../../select/demos/multiple.svelte';
import TransferListHero from '../../transfer-list/demos/hero.svelte';
import TransferListVirtualized from '../../transfer-list/demos/virtualized.svelte';
import TreeCheckboxes from '../../tree/demos/checkboxes.svelte';
import TreeHero from '../../tree/demos/hero.svelte';
import Hero from './hero.svelte';
import Multiple from './multiple.svelte';
import '../../../app.css';

// One rule for the rows of all the lists: a highlight is a quiet fill, and a check at the end shows
// the selection. A row that Enter acts on always shows it.

let shield: HTMLElement;

beforeEach(async () => {
	shield = document.createElement('div');
	shield.style.cssText = 'position: fixed; right: 0; bottom: 0; width: 20px; height: 20px';
	document.body.append(shield);
	await userEvent.hover(shield);
});
afterEach(() => shield.remove());

const rows = () =>
	[
		...document.querySelectorAll<HTMLElement>(
			'[role="option"], [role="treeitem"], [role="menuitem"]'
		)
	].filter((row) => row.getClientRects().length > 0);
const row = (text: string) => rows().find((candidate) => candidate.textContent?.trim() === text)!;

/** The lightness of a color, from 0 to 1. An element with no fill is as light as the page. */
function lightness(element: HTMLElement) {
	const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
	context.fillStyle = '#fff';
	context.fillRect(0, 0, 1, 1);
	context.fillStyle = getComputedStyle(element).backgroundColor;
	context.fillRect(0, 0, 1, 1);
	const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
	return (red + green + blue) / 765;
}
const filled = () => rows().filter((candidate) => lightness(candidate) < 0.99);

const demos: { name: string; demo: Component; open?: string }[] = [
	{ name: 'ListBox', demo: Hero },
	{ name: 'ListBox, multiple', demo: Multiple },
	{ name: 'Select', demo: SelectHero, open: '[data-select-trigger]' },
	{
		name: 'Select, multiple',
		demo: SelectMultiple,
		open: '[data-select-trigger]'
	},
	{ name: 'Autocomplete', demo: AutocompleteHero },
	{ name: 'Autocomplete, multiple', demo: AutocompleteMultiple },
	{ name: 'TransferList', demo: TransferListHero },
	{ name: 'TransferList, virtualized', demo: TransferListVirtualized },
	{ name: 'Tree', demo: TreeHero },
	{ name: 'Tree, checkboxes', demo: TreeCheckboxes }
];

describe('the rows of the list demos', () => {
	it.each(demos)('$name: no row is black, selected or under the pointer', async (entry) => {
		await render(entry.demo);
		if (entry.open) await userEvent.click(document.querySelector(entry.open)!);
		await expect.poll(() => rows().length).toBeGreaterThan(2);

		await userEvent.click(rows()[1]);
		// A choice closes `Select`, and its rows stay on the page until the exit motion ends.
		await expect.poll(() => document.querySelector('[data-ending-style]')).toBeNull();
		if (rows().length > 2) await userEvent.hover(rows()[2]);
		for (const candidate of rows()) expect(lightness(candidate)).toBeGreaterThan(0.85);
	});

	it('Menu: the item under the pointer has a quiet fill', async () => {
		await render(MenuHero);
		await userEvent.click(document.querySelector('[aria-haspopup="menu"]')!);
		await expect.poll(() => rows().length).toBeGreaterThan(2);
		await userEvent.hover(rows()[1]);
		await expect.poll(filled).toEqual([rows()[1]]);
		expect(lightness(rows()[1])).toBeGreaterThan(0.85);
	});

	it.each([
		['Autocomplete', AutocompleteHero],
		['Autocomplete, multiple', AutocompleteMultiple]
	])('%s: the row that Enter selects has the highlight', async (_name, demo) => {
		await render(demo);
		document.querySelector('input')!.focus();
		await userEvent.keyboard('an');
		await expect.poll(() => filled().map((r) => r.textContent?.trim())).toEqual(['Banana']);
	});

	it('ListBox, multiple: one row has the highlight after a click and an arrow key', async () => {
		await render(Multiple);
		await userEvent.click(row('Banana'));
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => filled().map((r) => r.textContent?.trim())).toEqual(['Cherry']);
	});

	it('Tree, checkboxes: the box of a child is after the box of its parent', async () => {
		await render(TreeCheckboxes);
		await expect.poll(() => rows().length).toBe(3);
		const boxes = rows().map((r) => r.querySelector('[role="checkbox"]')!.getBoundingClientRect());
		expect(boxes[1].left).toBeGreaterThan(boxes[0].left);
		expect(boxes[2].left).toBe(boxes[1].left);
	});

	it('Tree, checkboxes: the box shows the selection, and the row has no fill', async () => {
		await render(TreeCheckboxes);
		await expect.poll(() => rows().length).toBe(3);
		expect(row('Weekly report').hasAttribute('data-selected')).toBe(true);
		expect(filled()).toEqual([]);
	});

	it.each([
		['Select', SelectHero],
		['Select, multiple', SelectMultiple]
	])('%s: has a caret with the size of an icon', async (_name, demo) => {
		await render(demo);
		const icon = document.querySelector('[aria-haspopup="listbox"] svg')!;
		expect(icon.getBoundingClientRect().width).toBeGreaterThanOrEqual(15);
	});
});
