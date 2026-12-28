import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { flushSync, mount, unmount } from 'svelte';
import type { GridHandle } from './index.js';
import type { editing } from './edit/index.js';
import type { exporting } from './export/index.js';
import type { grouping } from './group/index.js';
import type { pagination } from './pagination/index.js';
import type { ranges } from './range/index.js';
import type { multiSort } from './sort/index.js';
import type { transactions } from './transactions/index.js';
import Handle from './grid-handle-test.svelte';

type Order = { id: number; client: string; total: number };
type Test = {
	grid: GridHandle<
		Order,
		{
			editing: typeof editing;
			pagination: typeof pagination;
			sorting: typeof multiSort;
			ranges: typeof ranges;
			transactions: typeof transactions;
			exporting: typeof exporting;
			grouping: typeof grouping;
		}
	>;
	dragged: GridHandle<Order>;
	remote: GridHandle<Order, Record<never, never>, never, true>;
	summary(): string;
	orders: Order[];
	set(count: number): void;
	show(next: boolean): void;
	remount(): void;
	other(): void;
};
const test = () => (window as unknown as { handleTest: Test }).handleTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const said = () => document.querySelector('[data-testid="summary"]')!.textContent;
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-grid-body] > [role="row"]')];
const clients = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body] [data-column="client"]')].map((c) =>
		c.textContent!.trim()
	);
async function show(setup?: 'one' | 'drag' | 'server') {
	render(Handle, { setup });
	await frame();
}

describe('Grid handle', () => {
	it('has its values before the mount, and a method that acts throws', () => {
		const target = document.createElement('div');
		const view = mount(Handle, { target, props: {} });
		// Not flushed: the grid has no `onMount` yet.
		const { grid, summary } = test();
		expect(grid.mounted).toBe(false);
		expect(summary()).toBe('false 120 - 0 1/3/120 false - - -');
		expect(grid.items).toHaveLength(120);
		expect(grid.rowAt(1)?.client).toBe('Client 1');
		expect(grid.rowByKey(1)).toBeUndefined();
		expect(grid.indexOfKey(1)).toBe(-1);
		expect(grid.columns).toEqual([]);
		expect(grid.selectedRows).toEqual([]);
		expect(grid.range).toEqual([0, 0]);
		expect(grid.edit.changes).toEqual([]);
		expect(grid.sorting.descriptors).toEqual([]);
		expect(grid.ranges.selected).toEqual([]);
		expect(grid.expansion.list()).toEqual([]);
		expect(() => grid.exports.xlsx()).toThrow('`grid.exports.xlsx()` needs a mounted grid');
		expect(() => grid.focusRow(1)).toThrow('`grid.focusRow()` needs a mounted grid');
		expect(() => grid.edit.undo()).toThrow('`grid.edit.undo()` needs a mounted grid');
		expect(() => grid.keyAt(0)).toThrow('`grid.keyAt()` needs a mounted grid');
		unmount(view);
	});

	it('gives its values to Svelte, before and after the mount', async () => {
		await show();
		const { grid } = test();
		// `count` is the number of rows of the page, and of all the items before the mount.
		expect(said()).toBe('true 50 - 0 1/3/120 false - - -');
		grid.setSort({ column: 'total', direction: 'descending' });
		await frame();
		expect(said()).toContain(' total ');
		expect(clients()[0]).toBe('Client 119');
		grid.setSelectedKeys([1, 2]);
		await frame();
		expect(said()).toContain(' total 2 ');
		await userEvent.click(rows()[3].querySelector('[data-column="total"]')!);
		await frame();
		// A click adds the row in a grid with a selection of many rows.
		expect(grid.selection.size).toBe(3);
		expect(said()).toContain(' total 3 ');
		expect(said()).toContain(` ${grid.active.key} `);
		grid.pagination.setPage(2);
		await frame();
		expect(said()).toContain('2/3');
		grid.setHiddenColumns(['total']);
		await frame();
		expect(said()).toContain('false total ');
		grid.expansion.setGroupBy(['client']);
		await frame();
		expect(said()).toContain(' client');
	});

	it('follows the undo, the changes of rows and the items of the application', async () => {
		await show();
		const { grid, set } = test();
		grid.edit.start(1, 'client');
		await frame();
		await userEvent.keyboard('Ada{Enter}');
		await frame();
		expect(said()).toContain('1/3/120 true');
		grid.edit.undo();
		await frame();
		expect(said()).toContain('1/3/120 false');
		grid.transactions.push({ add: [{ id: 900, client: 'New', total: 0 }] });
		grid.transactions.flush();
		await frame();
		expect(said()).toContain('1/3/121');
		set(10);
		await frame();
		expect(said()).toContain('true 10 - 0 1/1/10 ');
		expect(grid.items).toHaveLength(10);
	});

	it('gives the visible range after a scroll', async () => {
		await show();
		const { grid } = test();
		const range = () => document.querySelector('[data-testid="range"]')!.textContent;
		await frame();
		const before = range();
		expect(before).toMatch(/^0-\d+$/);
		grid.scrollToIndex(40);
		await frame();
		expect(grid.range[0]).toBeGreaterThan(20);
		expect(range()).toBe(grid.range.join('-'));
	});

	it('throws again after the grid goes away, and works in the next one', async () => {
		await show();
		const { grid, show: set } = test();
		set(false);
		await frame();
		expect(grid.mounted).toBe(false);
		expect(said()).toBe('false 120 - 0 1/3/120 false - - -');
		expect(() => grid.exports.csv()).toThrow('needs a mounted grid');
		set(true);
		await frame();
		expect(grid.mounted).toBe(true);
		grid.focusRow(1);
	});

	it('goes to a new <Grid> that takes the place of the first one', async () => {
		await show();
		const { grid, remount, other } = test();
		for (const change of [remount, other, other]) {
			change();
			await frame();
			expect(grid.mounted).toBe(true);
			expect(document.querySelectorAll('[data-grid-root]')).toHaveLength(1);
			grid.setSort({ column: 'total', direction: 'descending' });
			await frame();
			expect(clients()[0]).toBe('Client 119');
		}
	});

	it('refuses a second grid at the same time', () => {
		const target = document.createElement('div');
		document.body.append(target);
		expect(() => {
			mount(Handle, { target, props: { setup: 'twice' } });
			flushSync();
		}).toThrow('already in a different <Grid>');
		target.remove();
	});

	it('keeps the order of the rows that the user moved, until new items', async () => {
		await show('drag');
		const { dragged, set } = test();
		const first = () => (dragged.items as readonly Order[]).map((o) => o.id).join();
		const grip = rows()[0].querySelector<HTMLElement>('[data-grid-row-handle]')!;
		grip.parentElement!.focus();
		await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
		await frame();
		expect(first()).toBe('1,0,2');
		expect(clients()).toEqual(['Client 1', 'Client 0', 'Client 2']);
		set(2);
		await frame();
		expect(first()).toBe('0,1');
		expect(clients()).toEqual(['Client 0', 'Client 1']);
	});

	it('has the members of server rows', async () => {
		await show('server');
		const { remote } = test();
		await vi.waitFor(() => expect(clients()).toEqual(['Client 0', 'Client 1', 'Client 2']));
		expect(remote.count).toBe(3);
		expect(remote.expansion.groupBy).toEqual([]);
		remote.transactions.flush();
	});

	afterEach(() => {
		document.querySelectorAll('body > div:empty').forEach((e) => e.remove());
	});
});
