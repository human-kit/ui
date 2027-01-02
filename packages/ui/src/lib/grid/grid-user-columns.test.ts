import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Harness from './grid-user-columns-test.svelte';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const handle = () => (globalThis as any).userColumnsTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	await frame();
};
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;
const title = (column: string) => header(column).textContent!.replace('⋮', '').trim();
const shownColumns = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-header] [role=columnheader]')]
		.filter((c) => c.offsetParent && c.dataset.column)
		.sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
		.map((c) => c.dataset.column);
const cells = (column: string) =>
	[...document.querySelectorAll<HTMLElement>(`[data-grid-body] [data-column="${column}"]`)]
		.filter((c) => c.offsetParent)
		.sort((a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y);
const texts = (column: string) => cells(column).map((c) => c.textContent!.trim());
const item = (id: string) =>
	document.querySelector<HTMLElement>(`[role=menu] [data-item="${id}"]`)!;
const openMenu = async (column: string) => {
	await userEvent.click(header(column).querySelector('.hkg-mb')!);
	await vi.waitFor(() => expect(document.querySelector('[role=menu]')).toBeTruthy());
	await settle();
};
const choose = async (id: string) => {
	await userEvent.click(item(id));
	await vi.waitFor(() => expect(document.querySelector('[role=menu]')).toBeNull());
	await settle();
};
const dialog = () => document.querySelector<HTMLElement>('[role=dialog]');
const opened = async () => {
	await vi.waitFor(() => expect(dialog()).toBeTruthy());
	await settle();
};
const gone = async () => {
	await vi.waitFor(() => expect(dialog()).toBeNull());
	await settle();
};
const named = (role: 'button' | 'textbox' | 'searchbox', name: string) =>
	page.getByRole(role, { name, exact: true });
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(1100, 800);
	render(Harness, props);
	await settle();
}
afterEach(() => document.querySelectorAll('[data-grid-panels]').forEach((e) => e.remove()));

describe('Grid renaming', () => {
	it('renames a column with F2, tells the application and gives the focus back', async () => {
		await mount();
		handle().grid.focus(-1, 'client');
		await settle();
		await userEvent.keyboard('{F2}');
		await opened();
		expect(await axeViolations()).toBe('');
		await userEvent.keyboard('Customer{Enter}');
		await gone();
		expect(title('client')).toBe('Customer');
		expect(handle().names).toEqual({ client: 'Customer' });
		expect(document.activeElement).toBe(header('client'));
		expect(handle().grid.names.columns).toEqual({ client: 'Customer' });
	});

	it('takes back the title with reset, and ignores a column without `rename`', async () => {
		await mount();
		handle().grid.names.rename('price', 'Cost');
		await settle();
		expect(title('price')).toBe('Cost');
		handle().grid.names.reset();
		await settle();
		expect(title('price')).toBe('Price');
		handle().grid.focus(-1, 'country');
		await userEvent.keyboard('{F2}');
		await settle();
		expect(dialog()).toBeNull();
	});

	it('takes the names of the application', async () => {
		await mount();
		handle().names = { client: 'Buyer' };
		await vi.waitFor(() => expect(title('client')).toBe('Buyer'));
	});

	it('renames a group of columns', async () => {
		await mount();
		handle().grid.names.renameGroup('amounts', 'Money');
		await settle();
		expect(document.querySelector('[data-grid-header]')!.textContent).toContain('Money');
		expect(handle().grid.names.groups).toEqual({ amounts: 'Money' });
	});
});

describe('Grid duplicating', () => {
	it('makes a copy next to its column from the menu, and removes it', async () => {
		await mount();
		await openMenu('price');
		await choose('duplicate');
		expect(shownColumns()).toEqual(['client', 'country', 'price', 'price~1', 'units']);
		expect(title('price~1')).toBe('Price (copy)');
		expect(texts('price~1')).toEqual(texts('price'));
		expect(handle().copies).toEqual([{ id: 'price~1', of: 'price' }]);
		await openMenu('price~1');
		await choose('remove-column');
		expect(shownColumns()).toEqual(['client', 'country', 'price', 'units']);
		expect(handle().copies).toEqual([]);
	});

	it('works with the sort of the copy and forgets it when the copy goes', async () => {
		await mount();
		const id = handle().grid.copies.add('price');
		await settle();
		handle().grid.setSort({ column: id, direction: 'descending' });
		await settle();
		expect(texts('price')).toEqual(['40', '30', '20', '10']);
		handle().grid.copies.remove(id);
		await settle();
		expect(handle().grid.sort).toBeUndefined();
	});
});

describe('Grid calculated columns', () => {
	it('makes a column in the dialog, with the titles of the columns', async () => {
		await mount();
		await openMenu('units');
		await choose('calculated-add');
		await opened();
		expect(await axeViolations()).toBe('');
		await userEvent.fill(named('textbox', 'Name'), 'Total');
		const expression = dialog()!.querySelector<HTMLInputElement>('input.hkg-code')!;
		await userEvent.click(expression);
		await userEvent.keyboard('[[Pri');
		await vi.waitFor(() => expect(document.querySelector('[role=listbox]')).toBeTruthy());
		await userEvent.keyboard('{Enter}');
		await userEvent.keyboard(' * [[Uni');
		await vi.waitFor(() => expect(document.querySelector('[role=listbox]')).toBeTruthy());
		await userEvent.keyboard('{Enter}');
		await settle();
		await userEvent.click(named('button', 'Save'));
		await settle();
		// The dialog leaves with a motion.
		await vi.waitFor(() => expect(dialog()?.innerText ?? '').toBe(''));
		const [made] = handle().calculated;
		expect(made.header).toBe('Total');
		expect(made.expression).toBe('[price] * [units]');
		expect(texts(made.id)).toEqual(['30', '20', '60', '160']);
	});

	it('chains, follows the data, sorts and filters', async () => {
		await mount();
		const api = handle().grid.calculated;
		const total = api.add({ header: 'Total', expression: '[price] * [units]', aggregate: 'sum' });
		const tax = api.add({ header: 'Tax', expression: `[${total}] / 10`, format: 'number' });
		await settle();
		expect(texts(tax)).toEqual(['3.00', '2.00', '6.00', '16.00']);
		handle().grid.setSort({ column: tax, direction: 'descending' });
		await settle();
		expect(texts('client')).toEqual(['Alan', 'Linus', 'Ada', 'Grace']);
		handle().grid.filtering.set({ field: total, op: '>', value: 25 });
		await settle();
		expect(texts('client')).toEqual(['Alan', 'Linus', 'Ada']);
		api.remove(total);
		await settle();
		expect(texts(tax)[0]).toBe('#NAME?');
	});

	it('shows the error of a wrong expression and does not save it', async () => {
		await mount();
		handle().grid.calculated.open();
		await opened();
		await userEvent.fill(named('textbox', 'Name'), 'Bad');
		const expression = dialog()!.querySelector<HTMLInputElement>('input.hkg-code')!;
		await userEvent.click(expression);
		await userEvent.keyboard('1 +');
		await userEvent.click(named('button', 'Save'));
		await settle();
		expect(dialog()!.querySelector('.hkg-error')?.textContent?.trim()).toBeTruthy();
		expect(handle().calculated).toEqual([]);
		await userEvent.keyboard('{Escape}');
		await gone();
	});
});

describe('Grid show values as', () => {
	it('shows a column as a part of its total, from the menu', async () => {
		await mount();
		await openMenu('price');
		await userEvent.click(item('show-as'));
		await vi.waitFor(() => expect(item('show-as-total')).toBeTruthy());
		await choose('show-as-total');
		expect(texts('price')).toEqual(['10.0%', '20.0%', '30.0%', '40.0%']);
		expect(title('price')).toBe('Price (%)');
		expect(handle().shown).toEqual({ price: 'percentOfTotal' });
		handle().grid.shownValues.reset();
		await settle();
		expect(texts('price')).toEqual(['10', '20', '30', '40']);
	});

	it('shows a part of the group, and keeps the sort by the value', async () => {
		await mount({ grouped: true });
		handle().grid.shownValues.set('price', 'percentOfParent');
		await settle();
		expect(texts('price')).toContain('25.0%');
		expect(texts('price')).toContain('75.0%');
	});
});

describe('Grid show values as, rows of groups', () => {
	it('keeps the form of a group row that shows again after the groups close and open', async () => {
		await mount({ grouped: true });
		handle().grid.shownValues.set('price', 'percentOfTotal');
		await settle();
		for (const step of ['collapseAll', 'expandAll', 'collapseAll'] as const) {
			handle().grid.expansion[step]();
			await settle();
			expect(texts('price').every((text) => text.endsWith('%'))).toBe(true);
		}
		handle().grid.shownValues.reset();
		await settle();
		expect(texts('price').some((text) => text.endsWith('%'))).toBe(false);
	});
});

describe('Grid group edit', () => {
	const groupCell = (column: string, row = 0) => cells(column)[row];
	it('spreads a new total in proportion, as one step of undo', async () => {
		await mount({ grouped: true });
		handle().grid.groupEdit.set(handle().grid.expansion.at(0).key, 'price', 80);
		await settle();
		expect(handle().orders.map((o: { price: number; units: number }) => o.price)).toEqual([
			20, 20, 60, 40
		]);
		expect(handle().log).toHaveLength(1);
		handle().grid.edit.undo();
		await settle();
		expect(handle().orders.map((o: { price: number; units: number }) => o.price)).toEqual([
			10, 20, 30, 40
		]);
	});

	it('spreads in equal parts from the editor of the total', async () => {
		await mount({ grouped: true });
		await userEvent.dblClick(groupCell('units'));
		await vi.waitFor(() => expect(document.querySelector('[data-grid-editor] input')).toBeTruthy());
		await userEvent.keyboard('{Control>}a{/Control}11{Enter}');
		await settle();
		expect(handle().orders.map((o: { price: number; units: number }) => o.units)).toEqual([
			6, 1, 5, 4
		]);
	});
});

describe('Grid find', () => {
	it('counts the matches, marks them and goes to the next one', async () => {
		await mount();
		const finder = handle().grid.finder;
		finder.search('a');
		await settle();
		expect(finder.count).toBeGreaterThan(3);
		expect(finder.current).toBe(1);
		expect(document.querySelectorAll('[data-found=current]')).toHaveLength(1);
		expect(CSS.highlights.get('hkg-find-current')?.size).toBe(1);
		const before = finder.current;
		finder.next();
		await settle();
		expect(finder.current).toBe(before + 1);
		finder.clear();
		await settle();
		expect(document.querySelectorAll('[data-found]')).toHaveLength(0);
		expect(CSS.highlights.get('hkg-find')?.size ?? 0).toBe(0);
		expect(handle().found).toBe('');
	});

	it('goes to a match on a different page', async () => {
		await mount({ paged: true });
		handle().grid.finder.search('alan');
		await settle();
		expect(handle().grid.finder.count).toBe(1);
		expect(texts('client')).toContain('Alan');
		expect(handle().grid.pagination.page).toBe(2);
	});
});

describe('GridToolbar', () => {
	it('has the actions of the modules of the handle, and the controls of the application', async () => {
		await mount({ bar: true });
		const toolbar = document.querySelector<HTMLElement>('[role=toolbar]')!;
		const labels = () =>
			// Without the buttons that empty a search field.
			[...toolbar.querySelectorAll('button:not(.hkg-search-clear)')].map(
				(b) => b.getAttribute('aria-label') ?? b.textContent!.trim()
			);
		await vi.waitFor(() => expect(labels()).toContain('Export'));
		expect(labels()).toEqual([
			'Undo',
			'Redo',
			'Previous match',
			'Next match',
			'Clear filters',
			'Expand all',
			'Collapse all',
			'Columns',
			'Add a column',
			'Export',
			'Mine'
		]);
		expect(await axeViolations()).toBe('');
		await userEvent.fill(named('searchbox', 'Filter rows'), 'ada');
		await vi.waitFor(() => expect(texts('client')).toEqual(['Ada']));
		await userEvent.click(named('button', 'Clear filters'));
		await vi.waitFor(() => expect(texts('client')).toHaveLength(4));
		await userEvent.click(named('button', 'Add a column'));
		await opened();
		await userEvent.keyboard('{Escape}');
		await gone();
		await userEvent.click(named('button', 'Mine'));
		expect(handle().log).toEqual(['mine']);
	});
});

describe('GridToolbar on a phone', () => {
	it('stays one row, puts the rest in a menu and gives a search the room of the quick filter', async () => {
		await page.viewport(390, 800);
		render(Harness, { bar: true });
		await settle();
		const toolbar = document.querySelector<HTMLElement>('[role=toolbar]')!;
		await vi.waitFor(() => expect(named('button', 'More actions').query()).toBeTruthy());
		expect(named('button', 'Undo').query()).toBeNull();
		await userEvent.fill(named('searchbox', 'Find'), 'a');
		await settle();
		expect(named('searchbox', 'Filter rows').query()).toBeNull();
		// The control of the application takes its own width. The parts of the grid must not add to it.
		const own = named('button', 'Mine').element().getBoundingClientRect().width;
		expect(toolbar.scrollWidth - toolbar.clientWidth).toBeLessThanOrEqual(own);
		expect(
			new Set(
				[...toolbar.children].map((part) =>
					Math.round(part.getBoundingClientRect().y + part.getBoundingClientRect().height / 2)
				)
			).size
		).toBe(1);
		await userEvent.fill(named('searchbox', 'Find'), '');
		await vi.waitFor(() => expect(named('searchbox', 'Filter rows').query()).toBeTruthy());
	});
});

describe('GridToolbar in a place of any width', () => {
	it('fills the row first, and only what does not fit goes to the menu', async () => {
		await page.viewport(1200, 800);
		render(Harness, { bar: true });
		await settle();
		const toolbar = document.querySelector<HTMLElement>('[role=toolbar]')!;
		const more = () => named('button', 'More actions').query();
		/** The free width of the row: the More button is at its end. */
		const free = () => {
			const parts = [...toolbar.children].map((part) => part.getBoundingClientRect().width);
			const gap = parseFloat(getComputedStyle(toolbar).columnGap);
			return toolbar.clientWidth - parts.reduce((a, b) => a + b, 0) - gap * (parts.length - 1);
		};
		const counts: number[] = [];
		for (const width of [1100, 760, 560, 420, 560, 1100]) {
			toolbar.style.width = `${width}px`;
			await settle();
			await settle();
			counts.push(toolbar.querySelectorAll('button:not(.hkg-search-clear)').length);
			expect(toolbar.scrollWidth, `at ${width}`).toBeLessThanOrEqual(toolbar.clientWidth);
			// The widest group has two buttons: with more free room than that, it was in the row.
			if (more()) expect(free(), `at ${width}`).toBeLessThan(2 * 32 + 4 + 12);
		}
		expect(counts[1]).toBeLessThanOrEqual(counts[0]);
		expect(counts[2]).toBeLessThanOrEqual(counts[1]);
		expect(counts[3]).toBeLessThanOrEqual(counts[2]);
		expect([counts[4], counts[5]]).toEqual([counts[2], counts[0]]);
	});
});

describe('Grid filter: conditions and a list of values together', () => {
	it('keeps the list when a condition changes, and applies both', async () => {
		await mount();
		handle().grid.filtering.set({
			and: [
				{ field: 'client', op: 'contains', value: 'a' },
				{ field: 'client', op: 'in', value: ['Ada', 'Grace', 'Linus'] }
			]
		});
		await settle();
		expect(texts('client')).toEqual(['Ada', 'Grace']);
		handle().grid.filtering.open('client');
		await vi.waitFor(() => expect(document.querySelector('.hkg-panel')).toBeTruthy());
		await settle();
		const panel = () => document.querySelector<HTMLElement>('.hkg-panel')!;
		const tab = (name: RegExp) =>
			[...panel().querySelectorAll('button')].find((b) => name.test(b.textContent!.trim()))!;
		expect(tab(/^Condition/).textContent).toContain('•');
		expect(tab(/^Value/).textContent).toContain('•');
		await userEvent.click(tab(/^Condition/));
		const field = panel().querySelector<HTMLInputElement>('input')!;
		await userEvent.fill(field, 'li');
		await vi.waitFor(() => expect(texts('client')).toEqual(['Linus']));
		expect(JSON.stringify(handle().grid.filtering.model)).toContain('"in"');
		handle().grid.filtering.clear('client');
		await settle();
		expect(texts('client')).toHaveLength(4);
	});
});

describe('Grid group edit: the name of a group', () => {
	const label = () =>
		[...document.querySelectorAll<HTMLElement>('[data-grid-body] [role=rowheader]')].find((c) =>
			c.textContent!.includes('Chile')
		)!;

	it('gives the new name to the rows of the group, as one step of undo', async () => {
		await mount({ grouped: true });
		label().focus();
		await userEvent.keyboard('{F2}');
		await vi.waitFor(() => expect(document.querySelector('[data-grid-editor] input')).toBeTruthy());
		await userEvent.keyboard('{Control>}a{/Control}Bolivia{Enter}');
		await settle();
		expect(handle().orders.map((o: { country: string }) => o.country)).toEqual([
			'Bolivia',
			'Peru',
			'Bolivia',
			'Peru'
		]);
		expect(handle().log).toHaveLength(1);
		handle().grid.edit.undo();
		await settle();
		expect(handle().orders[0].country).toBe('Chile');
	});

	it('is also in the menu of the cell', async () => {
		await mount({ grouped: true });
		await userEvent.click(label(), { button: 'right' });
		await vi.waitFor(() => expect(item('rename-group')).toBeTruthy());
		await userEvent.click(item('rename-group'));
		await vi.waitFor(() => expect(document.querySelector('[data-grid-editor] input')).toBeTruthy());
		await userEvent.keyboard('{Escape}');
		await settle();
		expect(document.querySelector('[data-grid-editor]')).toBeNull();
	});
});

describe('Grid group edit: from code', () => {
	it('opens the editor of a name in the cell that shows it', async () => {
		await mount({ grouped: true });
		handle().grid.focus(1, 'price');
		await settle();
		handle().grid.groupEdit.start(handle().grid.expansion.at(0).key, 'country');
		await settle();
		const editor = document.querySelector('[data-grid-editor]')!;
		expect(editor.parentElement!.getAttribute('role')).toBe('rowheader');
	});
});

describe('Grid find in closed groups', () => {
	it('counts a match inside a closed group and opens the group on the way to it', async () => {
		await mount({ grouped: true });
		handle().grid.expansion.collapseAll();
		await settle();
		const closed = handle().grid.expansion.list().length;
		expect(handle().grid.count).toBeLessThanOrEqual(closed + 1);
		handle().grid.finder.search('Linus');
		await vi.waitFor(() => expect(handle().grid.finder.count).toBeGreaterThan(0));
		await vi.waitFor(() => expect(document.querySelector('[data-found=current]')).toBeTruthy());
		expect(document.querySelector('[data-found=current]')!.textContent).toContain('Linus');
	});
});

describe('Grid group edit: a row as wide as the grid', () => {
	it('has the rename action in the menu of the row, for a right click or a long press', async () => {
		await mount({ grouped: true, display: 'rows' });
		document
			.querySelector('.hkg-full')!
			.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
		await page.getByRole('menuitem', { name: /Rename group/ }).click();
		await vi.waitFor(() => expect(document.querySelector('[data-grid-editor] input')).toBeTruthy());
	});
});
