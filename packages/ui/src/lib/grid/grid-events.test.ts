import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import type { GridApi, GridProps, Source } from './index.js';
import { renderToString } from './ssr.js';
import Events from './grid-events-test.svelte';
import Features from './grid-features-test.svelte';
import { menus } from './menu/index.js';
import { apiOf } from './link.js';

type Row = { id: number; name: string; note: string; amount: number; parts: number };
type Options = Partial<GridProps<Row>>;

const handle = () => (window as unknown as { features: { grid: GridApi<Row> } }).features;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const $ = <E extends Element = HTMLElement>(selector: string) =>
	document.querySelector<E>(selector)!;
const root = () => $('[data-grid]');
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-grid-body] > [role="row"]')];
const cell = (text: string) =>
	[...document.querySelectorAll<HTMLElement>('[role="gridcell"],[role="rowheader"]')].find(
		(c) => c.textContent === text
	)!;
const header = (column: string) => $(`[data-grid-header] [data-column="${column}"]`);
const foot = (text: string) =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-footer] .hkg-c')].find(
		(c) => c.textContent === text
	)!;
const fire = (on: Element, type: string) =>
	on.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
const selected = () => document.querySelectorAll('[role="row"][aria-selected="true"]');
const show = async (options: Options = {}) => {
	const view = render(Features, { options });
	await frame();
	return view;
};

/** The real mouse stays where an earlier test left it. This puts it outside the grid. */
let away: HTMLElement | undefined;
async function park() {
	if (!away) {
		away = document.createElement('div');
		away.style.cssText = 'position:fixed;bottom:0;left:0;width:20px;height:20px;z-index:9';
		document.body.append(away);
	}
	await userEvent.hover(away);
}
afterEach(() => {
	away?.remove();
	away = undefined;
});

describe('Grid events of rows and cells', () => {
	it('gives the row and the cell of the event, the cell first', async () => {
		const log: string[] = [];
		await show({
			rowEvents: { oncontextmenu: (row, e) => log.push(`row ${row.name} ${e.type}`) },
			cellEvents: {
				oncontextmenu: (c) => log.push(`cell ${c.column.id} ${c.value} ${c.key} ${c.index}`)
			}
		});
		await userEvent.click(cell('Row 3').querySelector('b')!, { button: 'right' });
		expect(log).toEqual(['cell name Row 3 3 3', 'row Row 3 contextmenu']);
		fire(header('name'), 'contextmenu');
		fire(foot('Sum'), 'contextmenu');
		expect(log).toHaveLength(2);
	});

	it('gives the current row of a recycled node, in sorted order', async () => {
		const log: number[] = [];
		await show({ rowEvents: { onclick: (row) => log.push(row.id) } });
		handle().grid.setSort({ column: 'amount', direction: 'descending' });
		handle().grid.scrollToIndex(300);
		await frame();
		await userEvent.click(cell('Row 199'));
		expect(log).toEqual([199]);
	});

	it('lets a handler stop the row handler and the selection', async () => {
		const log: string[] = [];
		let stop = true;
		await show({
			rowEvents: { onclick: () => log.push('row') },
			cellEvents: { onclick: (_, e) => stop && e.stopPropagation() }
		});
		await userEvent.click(cell('Row 2'));
		expect(log).toEqual([]);
		expect(selected()).toHaveLength(0);
		stop = false;
		await userEvent.click(cell('Row 2'));
		expect(log).toEqual(['row']);
		expect(selected()).toHaveLength(1);
	});

	it('uses a new handler after the props change, and skips section rows', async () => {
		const log: string[] = [];
		const view = await show();
		await view.rerender({
			options: {
				isSection: (row) => row.id === 1,
				sectionText: (row) => row.name,
				rowEvents: { onclick: (row) => log.push(`a${row.id}`) }
			}
		});
		await frame();
		fire(rows()[1].firstElementChild!, 'click');
		cell('Row 2').click();
		await view.rerender({ options: { rowEvents: { onclick: (row) => log.push(`b${row.id}`) } } });
		cell('Row 2').click();
		expect(log).toEqual(['a2', 'b2']);
	});

	it('starts a drag with the data of the row', async () => {
		const log: string[] = [];
		await show({
			rowAttributes: () => ({ draggable: true }),
			rowEvents: {
				ondragstart: (row, event) => {
					// A drag with no data does not start in all browsers.
					event.dataTransfer!.setData('text/plain', String(row.id));
					log.push(`from ${row.id}`);
				},
				ondragover: (_, e) => e.preventDefault(),
				ondrop: (row) => log.push(`to ${row.id}`)
			}
		});
		await userEvent.dragAndDrop(cell('Row 1'), cell('Row 4'));
		expect(log).toEqual(['from 1', 'to 4']);
	});

	it('gives the first column of a cell that covers more than one', async () => {
		const log: string[] = [];
		await show({
			columns: [
				{ id: 'name', width: 100, colSpan: (row) => (row.id === 2 ? 2 : 1) },
				{ id: 'amount', width: 100 }
			],
			cellEvents: { onclick: ({ row, column }) => log.push(`${row.id} ${column.id}`) }
		});
		const wide = rows()[2].children[0];
		await userEvent.click(wide, { position: { x: 150, y: 16 } });
		await userEvent.click(rows()[3].children[1]);
		expect(log).toEqual(['2 name', '3 amount']);
	});

	it('gets the event of a text node, for example in a drag of a selected text', async () => {
		const log: number[] = [];
		await show({ rowEvents: { ondragenter: (row) => log.push(row.id) } });
		cell('Row 2')
			.querySelector('b')!
			.firstChild!.dispatchEvent(new DragEvent('dragenter', { bubbles: true }));
		expect(log).toEqual([2]);
	});

	it('gets the context menu key of the focused cell, header cell and row', async () => {
		const log: string[] = [];
		const options: Options = {
			rowEvents: { oncontextmenu: (row) => log.push(`row ${row.id}`) },
			cellEvents: { oncontextmenu: ({ column }) => log.push(`cell ${column.id}`) },
			headerEvents: { oncontextmenu: ({ column }) => log.push(`header ${column.id}`) }
		};
		const view = await show(options);
		await userEvent.click(cell('Row 2'));
		await userEvent.keyboard('{Shift>}{F10}{/Shift}');
		expect(log.splice(0)).toEqual(['cell name', 'row 2']);
		await userEvent.keyboard('{ArrowUp}{ArrowUp}{ArrowUp}');
		await userEvent.keyboard('{ContextMenu}');
		expect(log.splice(0)).toEqual(['header name']);
		await view.rerender({ options: { ...options, keyboardNavigation: 'row' } });
		await frame();
		rows()[3].focus();
		await userEvent.keyboard('{Shift>}{F10}{/Shift}');
		expect(log).toEqual(['row 3']);
	});

	const press = (target: Element, type: string, key: string) =>
		target.dispatchEvent(
			new KeyboardEvent(type, { key, shiftKey: key === 'F10', bubbles: true, cancelable: true })
		);
	const later = () => new Promise((done) => setTimeout(done, 120));

	// A key event from a script has no `contextmenu` after it: this is the browser that fires none.
	it('calls the context menu handlers once in a browser that fires no event for the key', async () => {
		const log: string[] = [];
		await show({
			rowEvents: { oncontextmenu: (row) => log.push(`row ${row.id}`) },
			cellEvents: { oncontextmenu: ({ column }) => log.push(`cell ${column.id}`) }
		});
		for (const key of ['F10', 'ContextMenu']) {
			const target = cell('Row 2');
			target.focus();
			press(target, 'keydown', key);
			press(target, 'keyup', key);
			await later();
			expect(log.splice(0)).toEqual(['cell name', 'row 2']);
		}
	});

	it('does not call them twice in a browser that fires the event', async () => {
		const log: string[] = [];
		await show({ cellEvents: { oncontextmenu: ({ column }) => log.push(`cell ${column.id}`) } });
		const target = cell('Row 2');
		target.focus();
		press(target, 'keydown', 'F10');
		fire(target, 'contextmenu');
		press(target, 'keyup', 'F10');
		await later();
		expect(log).toEqual(['cell name']);
	});

	it('calls them before the menu of the grid opens from the key, and they can stop it', async () => {
		const log: string[] = [];
		let stop = false;
		// The harness takes the props of a grid without modules, so the module goes past its type.
		await show({
			...({ menus } as object),
			cellEvents: {
				oncontextmenu: ({ column }, e) => {
					log.push(`cell ${column.id}`);
					if (stop) e.preventDefault();
				}
			}
		});
		await userEvent.click(cell('Row 2'));
		await userEvent.keyboard('{Shift>}{F10}{/Shift}');
		await vi.waitFor(() => expect(document.querySelector('.hkg-menu')).not.toBeNull());
		await later();
		expect(log.splice(0)).toEqual(['cell name']);
		await userEvent.keyboard('{Escape}');
		await vi.waitFor(() => expect(document.querySelector('.hkg-menu')).toBeNull());
		stop = true;
		await userEvent.click(cell('Row 3'));
		await userEvent.keyboard('{Shift>}{F10}{/Shift}');
		await later();
		expect(log).toEqual(['cell name']);
		expect(document.querySelector('.hkg-menu')).toBeNull();
	});

	it('gives no event for a row that did not load', async () => {
		const log: string[] = [];
		const source: Source<Row> = {
			length: 20,
			key: (i) => i,
			row: (i) =>
				i === 1 ? undefined : { id: i, name: `Row ${i}`, note: '', amount: i, parts: 1 },
			value: (i) => (i === 1 ? undefined : `Row ${i}`)
		};
		await show({
			items: source,
			rowEvents: { onclick: (row) => log.push(row.name) },
			cellEvents: { onclick: ({ row }) => log.push(row.name) }
		});
		fire(rows()[1].children[1], 'click');
		fire(rows()[2].children[1], 'click');
		expect(log).toEqual(['Row 2', 'Row 2']);
		expect(handle().grid.locate(rows()[1])).toBeUndefined();
	});

	it('does not act on a different row when a handler removes the row', async () => {
		const log: string[] = [];
		render(Events, { log });
		await frame();
		await userEvent.click(rows()[2].children[1]);
		await frame();
		expect(rows()[2].textContent).toContain('Order 3');
		expect(log.filter((line) => line.startsWith('action'))).toEqual([]);
		expect(selected()).toHaveLength(0);
		// the same for a key: Enter is the main action of the grid
		await userEvent.click(rows()[4].children[0]);
		await userEvent.keyboard('{ArrowRight}');
		log.length = 0;
		await userEvent.keyboard('{Enter}');
		await frame();
		expect(rows()[4].textContent).toContain('Order 6');
		expect(log.filter((line) => line.startsWith('action'))).toEqual([]);
	});

	it('keeps the selection when a handler makes a new object of handlers', async () => {
		const log: string[] = [];
		render(Events, { log });
		await frame();
		await userEvent.click(cell('Order 1'));
		await frame();
		expect(selected()).toHaveLength(1);
		await userEvent.click(cell('Order 2'));
		await frame();
		expect(selected()[0].textContent).toContain('Order 2');
		expect(log.filter((line) => /^(even|odd)/.test(line))).toEqual([
			'even Order 1 0',
			'odd Order 2 1'
		]);
	});

	it('keeps the data of setData after an update of the options', async () => {
		await show();
		const grid = apiOf<Row>(handle().grid)!;
		grid.setData([{ id: 1, name: 'Only', note: '', amount: 1, parts: 1 }]);
		grid.update({ columns: grid.columns });
		expect(rows()).toHaveLength(1);
		expect(grid.rowByKey(1)?.name).toBe('Only');
	});

	it('keeps new items after a change of a different prop', async () => {
		const view = await show();
		const items = [{ id: 1, name: 'Only', note: '', amount: 1, parts: 1 }];
		await view.rerender({ options: { items } });
		await frame();
		await view.rerender({ options: { items, rowClass: () => 'mine' } });
		await frame();
		expect(rows()).toHaveLength(1);
		expect(rows()[0].classList).toContain('mine');
	});

	it('does not call the handlers for the events of a grid inside a cell', async () => {
		const log: string[] = [];
		render(Events, { log, nested: true });
		await frame();
		await userEvent.click(cell('Line 1'));
		await userEvent.click($('[aria-label="Lines"] [role="columnheader"]'));
		expect(log.filter((line) => !/^(enter|leave)/.test(line))).toEqual([
			'inner Line 1',
			'inner header name'
		]);
	});
});

describe('Grid events of the header, the sections and the foot', () => {
	it('gives the column and the sort of a header cell, also the one of the selection', async () => {
		const log: string[] = [];
		await show({
			headerEvents: {
				oncontextmenu: ({ column, sort }, e) => {
					e.preventDefault();
					log.push(`${column.id} ${sort}`);
				}
			}
		});
		await userEvent.click(header('note'), { button: 'right' });
		await userEvent.click(header('pick'), { button: 'right' });
		handle().grid.setSort({ column: 'note', direction: 'ascending' });
		await userEvent.click(header('note'), { button: 'right' });
		expect(log).toEqual(['note undefined', 'pick undefined', 'note ascending']);
	});

	it('lets a header handler stop the sort, and hides a column from it', async () => {
		let stop = true;
		await show({ headerEvents: { onclick: (_, e) => stop && e.stopPropagation() } });
		await userEvent.click(header('note').querySelector('button')!);
		expect(handle().grid.sort).toBeUndefined();
		stop = false;
		await userEvent.click(header('note').querySelector('button')!);
		expect(handle().grid.sort?.column).toBe('note');
	});

	it('gives no click of a resize handle', async () => {
		const log: string[] = [];
		await show({
			headerEvents: {
				onclick: () => log.push('click'),
				ondblclick: () => log.push('dblclick'),
				oncontextmenu: () => log.push('menu')
			}
		});
		const handleOf = header('note').querySelector('[data-grid-column-resizer]')!;
		await userEvent.dblClick(handleOf);
		fire(handleOf, 'contextmenu');
		expect(log.splice(0)).toEqual(['menu']);
		header('note').querySelector('button')!.focus();
		await userEvent.keyboard('{Enter}');
		expect(log).toEqual(['click']);
	});

	it('gives the row and the key of a section, and can stop its action', async () => {
		const log: string[] = [];
		let stop = true;
		await show({
			isSection: (row) => row.id === 1,
			sectionText: (row) => row.name,
			onSectionAction: (key) => log.push(`action ${key}`),
			rowEvents: { onclick: () => log.push('row') },
			cellEvents: { onclick: () => log.push('cell') },
			sectionEvents: {
				onclick: ({ row, key }, e) => {
					log.push(`section ${row.name} ${key}`);
					if (stop) e.stopPropagation();
				}
			}
		});
		await userEvent.click(rows()[1].firstElementChild!);
		expect(log.splice(0)).toEqual(['section Row 1 1']);
		stop = false;
		await userEvent.click(rows()[1].firstElementChild!);
		expect(log).toEqual(['section Row 1 1', 'action 1']);
	});

	it('gives the column and the row of a foot cell', async () => {
		const log: string[] = [];
		await show({
			footer: [{ name: 'Sum' }, { name: 'Max' }],
			footerEvents: { onclick: ({ column, index }) => log.push(`${column.id} ${index}`) }
		});
		await userEvent.click(foot('Sum'));
		await userEvent.click(foot('Max'));
		expect(log).toEqual(['name 0', 'name 1']);
	});
});

describe('Grid enter and leave', () => {
	const events = (log: string[]): Options => ({
		rowEvents: {
			onpointerenter: (row, e) => log.push(`+row ${row.id} ${e.type}`),
			onpointerleave: (row) => log.push(`-row ${row.id}`)
		},
		cellEvents: {
			onpointerenter: ({ row, column }) => log.push(`+cell ${row.id} ${column.id}`),
			onpointerleave: ({ row, column }) => log.push(`-cell ${row.id} ${column.id}`)
		}
	});

	it('gives one enter and one leave for each row and each cell', async () => {
		const log: string[] = [];
		await park();
		await show(events(log));
		await userEvent.hover(cell('Row 3'), { position: { x: 4, y: 16 } });
		expect(log.splice(0)).toEqual(['+row 3 pointerenter', '+cell 3 name']);
		// from the cell to its child, and back
		await userEvent.hover(cell('Row 3').querySelector('b')!);
		await userEvent.hover(cell('Row 3'), { position: { x: 100, y: 16 } });
		expect(log).toEqual([]);
		await userEvent.hover(rows()[3].querySelector('[data-column="note"]')!, {
			position: { x: 4, y: 16 }
		});
		expect(log.splice(0)).toEqual(['-cell 3 name', '+cell 3 note']);
		await userEvent.hover(cell('Row 4'));
		expect(log.splice(0)).toEqual([
			'-cell 3 note',
			'-row 3',
			'+row 4 pointerenter',
			'+cell 4 name'
		]);
		await park();
		expect(log).toEqual(['-cell 4 name', '-row 4']);
	});

	it('gives the row that was entered when a scroll or a sort moves the rows', async () => {
		const log: string[] = [];
		await park();
		await show(events(log));
		await userEvent.hover(cell('Row 3'));
		log.length = 0;
		root().scrollTop = 32 * 100;
		await expect.poll(() => log.length).toBe(4);
		await frame();
		expect(log.splice(0)).toEqual([
			'-cell 3 name',
			'-row 3',
			'+row 103 pointerenter',
			'+cell 103 name'
		]);
		handle().grid.setSort({ column: 'amount', direction: 'descending' });
		await expect.poll(() => log.length).toBe(4);
		await frame();
		expect(log.slice(0, 2)).toEqual(['-cell 103 name', '-row 103']);
	});

	it('sees a new row in the same node below a pointer that did not move', async () => {
		const log: string[] = [];
		await park();
		await show(events(log));
		await userEvent.hover(cell('Row 3'));
		log.length = 0;
		const node = rows()[3];
		apiOf<Row>(handle().grid)!.setData(
			Array.from({ length: 50 }, (_, i) => ({
				id: i + 1000,
				name: `New ${i}`,
				note: '',
				amount: i,
				parts: 1
			}))
		);
		await expect.poll(() => log.length).toBe(4);
		expect(rows()[3]).toBe(node);
		expect(log).toEqual(['-cell 3 name', '-row 3', '+row 1003 pointerenter', '+cell 1003 name']);
	});

	it('gives mouse events, and the header, the sections and the foot', async () => {
		const log: string[] = [];
		await park();
		await show({
			isSection: (row) => row.id === 1,
			sectionText: (row) => row.name,
			rowEvents: { onmouseenter: (row, e) => log.push(`+row ${row.id} ${e.constructor.name}`) },
			headerEvents: {
				onmouseenter: ({ column }) => log.push(`+head ${column.id}`),
				onmouseleave: ({ column }) => log.push(`-head ${column.id}`)
			},
			sectionEvents: {
				onpointerenter: ({ key }) => log.push(`+section ${key}`),
				onpointerleave: ({ key }) => log.push(`-section ${key}`)
			},
			footerEvents: {
				onpointerenter: ({ column, index }) => log.push(`+foot ${column.id} ${index}`),
				onpointerleave: ({ column, index }) => log.push(`-foot ${column.id} ${index}`)
			}
		});
		await userEvent.hover(header('name'));
		await userEvent.hover(rows()[1].firstElementChild!, { position: { x: 10, y: 10 } });
		await userEvent.hover(cell('Row 2'));
		await userEvent.hover(foot('Sum'));
		await park();
		// as in the DOM, the events of the pointer come before the events of the mouse
		expect(log).toEqual([
			'+head name',
			'+section 1',
			'-head name',
			'-section 1',
			'+row 2 MouseEvent',
			'+foot name 0',
			'-foot name 0'
		]);
	});

	it('uses the handlers of the current props', async () => {
		const log: string[] = [];
		await park();
		const view = await show();
		await view.rerender({ options: { rowEvents: { onpointerenter: () => log.push('a') } } });
		await frame();
		await userEvent.hover(cell('Row 3'));
		await view.rerender({ options: { rowEvents: { onpointerleave: () => log.push('b') } } });
		await frame();
		await userEvent.hover(cell('Row 4'));
		await view.rerender({ options: { rowEvents: {} } });
		await frame();
		await userEvent.hover(cell('Row 5'));
		expect(log).toEqual(['a', 'b']);
	});

	it('stays in the outer row while the pointer is on a grid inside a cell', async () => {
		const log: string[] = [];
		await park();
		render(Events, { log, nested: true });
		await frame();
		await userEvent.hover(cell('Order 0'));
		await userEvent.hover(cell('Line 1'));
		await userEvent.hover(cell('Order 0'));
		expect(log).toEqual(['enter Order 0']);
		await park();
		expect(log).toEqual(['enter Order 0', 'leave Order 0']);
	});

	it('gives nothing after the grid goes away', async () => {
		const log: string[] = [];
		await park();
		const view = await show(events(log));
		await userEvent.hover(cell('Row 3'));
		const node = cell('Row 3');
		log.length = 0;
		handle().grid.scrollToIndex(200); // a check of the pointer waits for the next frame
		view.unmount();
		await frame();
		fire(node, 'pointerover');
		fire(node, 'click');
		expect(log).toEqual([]);
	});
});

describe('Grid data by key and by node', () => {
	it('gives the part of the grid that holds a node or the target of an event', async () => {
		await show({
			isSection: (row) => row.id === 1,
			sectionText: (row) => row.name
		});
		const grid = handle().grid;
		const b = cell('Row 3').querySelector('b')!;
		for (const from of [b, b.firstChild, cell('Row 3')])
			expect(grid.locate(from)).toMatchObject({
				part: 'cell',
				row: { id: 3 },
				column: { id: 'name' },
				key: 3,
				index: 3,
				value: 'Row 3',
				selected: false
			});
		expect(grid.locate(rows()[3])).toMatchObject({ part: 'row', row: { id: 3 }, index: 3 });
		expect(grid.locate(rows()[1].firstElementChild)).toMatchObject({
			part: 'section',
			row: { id: 1 },
			key: 1,
			index: 1
		});
		expect(grid.locate(header('note'))).toMatchObject({ part: 'header', column: { id: 'note' } });
		expect(grid.locate(foot('Sum'))).toMatchObject({ part: 'footer', index: 0 });
		for (const from of [null, undefined, document, window, document.body, root()])
			expect(grid.locate(from)).toBeUndefined();
		let hit: unknown;
		addEventListener('keydown', (e) => (hit = grid.locate(e)), { once: true });
		await userEvent.click(cell('Row 3'));
		await userEvent.keyboard('x');
		expect(hit).toMatchObject({ part: 'cell', key: 3, selected: true });
	});

	it('gives the cell of the outer grid for a node in a grid inside it', async () => {
		render(Events, { log: [], nested: true });
		await frame();
		const grid = (window as unknown as { orders(): GridApi }).orders();
		expect(grid.locate(cell('Line 1'))).toMatchObject({
			part: 'cell',
			row: { id: 0 },
			column: { id: 'detail' }
		});
	});

	it('finds rows by key, also after a sort and a filter', async () => {
		await show({ selectionMode: 'multiple', selectedKeys: [7, 3, 9999] });
		const grid = handle().grid;
		expect(grid.selectedRows.map((row) => row.name)).toEqual(['Row 3', 'Row 7']);
		expect(grid.rowByKey(450)?.name).toBe('Row 450');
		expect(grid.rowByKey(9999)).toBeUndefined();
		grid.setSort({ column: 'amount', direction: 'descending' });
		grid.setFilter((row) => row.id % 2 === 1);
		expect(grid.selectedRows.map((row) => row.id)).toEqual([3, 7]);
		expect(grid.focusRow(451, 'note')).toBe(true);
		expect(grid.locate(document.activeElement)).toMatchObject({ key: 451, column: { id: 'note' } });
		expect(grid.focusRow(450)).toBe(false);
		expect(grid.focusRow(9999)).toBe(false);
		expect(grid.locate(document.activeElement)).toMatchObject({ key: 451 });
	});
});

describe('Grid attributes of the application', () => {
	it('writes "false" for the names where a missing attribute is different', async () => {
		let on = true;
		const view = await show({
			rowAttributes: () => ({
				draggable: on,
				'aria-current': !on,
				'data-yes': on,
				'data-no': !on,
				inert: false
			}),
			cellAttributes: () => ({ spellcheck: !on, contenteditable: on })
		});
		const row = rows()[0];
		const first = row.children[1];
		expect(row.getAttribute('draggable')).toBe('true');
		expect(row.draggable).toBe(true);
		expect(row.getAttribute('aria-current')).toBe('false');
		expect(row.getAttribute('data-yes')).toBe('true');
		expect(row.hasAttribute('data-no')).toBe(false);
		expect(row.hasAttribute('inert')).toBe(false);
		expect(first.getAttribute('spellcheck')).toBe('false');
		expect(first.getAttribute('contenteditable')).toBe('true');
		on = false;
		handle().grid.refresh();
		await view.rerender({});
		expect(rows()[0].getAttribute('draggable')).toBe('false');
		expect(rows()[0].getAttribute('aria-current')).toBe('true');
		expect(rows()[0].hasAttribute('data-yes')).toBe(false);
	});

	it('writes "false" also in the header', async () => {
		render(Features, {
			options: {
				columns: [{ id: 'name', headerAttributes: { spellcheck: false, 'aria-busy': false } }]
			}
		});
		await frame();
		expect(header('name').getAttribute('spellcheck')).toBe('false');
		expect(header('name').getAttribute('aria-busy')).toBe('false');
	});
});

describe('Grid event props', () => {
	it('warns one time for a name without "on"', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const wrong = { rowEvents: { dblclick: () => {} } } as unknown as Options;
		await show(wrong);
		await show(wrong);
		expect(warn.mock.calls.filter(([text]) => String(text).includes('dblclick'))).toEqual([
			['[Grid]: "rowEvents.dblclick" is not an event attribute. Use "ondblclick".']
		]);
		warn.mockRestore();
	});

	it('is not part of the HTML of the server, and not an attribute of the host', async () => {
		const options = { data: [{ id: 1 }], columns: [{ id: 'id' }], label: 'Ids' };
		const events = { onclick: () => {} };
		expect(
			renderToString({
				...options,
				rowEvents: events,
				cellEvents: events,
				headerEvents: events,
				sectionEvents: events,
				footerEvents: events
			})
		).toBe(renderToString(options));
		await show({ rowEvents: events, headerEvents: events });
		const names = root().parentElement!.getAttributeNames();
		expect(names.filter((name) => /events|^on/i.test(name))).toEqual([]);
	});
});

describe('a menu on a phone', () => {
	it('is a sheet at the bottom, as wide as the screen', async () => {
		await page.viewport(390, 700);
		await show({ ...({ menus } as object) });
		await userEvent.click(cell('Row 2'));
		await userEvent.keyboard('{Shift>}{F10}{/Shift}');
		await vi.waitFor(() => expect(document.querySelector('.hkg-menu')).not.toBeNull());
		await vi.waitFor(() => {
			const box = $('.hkg-sheet').getBoundingClientRect();
			expect([box.left, box.width, box.bottom]).toEqual([0, 390, 700]);
		});
		// The menu is as wide as its sheet, and no item looks pressed before a touch.
		expect($('.hkg-menu').getBoundingClientRect().width).toBe(390);
		expect(document.querySelector('.hkg-item[data-highlighted]')).toBeNull();
		await userEvent.keyboard('{Escape}');
		await page.viewport(900, 700);
	});
});
