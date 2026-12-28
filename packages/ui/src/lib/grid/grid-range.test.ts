/** Cell ranges: the pointer, the keys, the clipboard, the fill handle, the totals and the tools. */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { cdp, page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import { gridTools } from './agent.js';
import { createGrid, type CellRange, type ColumnDef, type GridOptions } from './core.js';
import type { Edit } from './data/edit.js';
import { editing } from './edit/index.js';
import GridRangeTest from './grid-range-test.svelte';
import { ranges } from './range/index.js';

type Row = {
	id: number;
	name: string;
	a: number;
	b: number;
	day: string;
	done: boolean;
};

const make = (n: number): Row[] =>
	Array.from({ length: n }, (_, i) => ({
		id: i + 1,
		name: `Name ${i + 1}`,
		a: i + 1,
		b: (i + 1) * 10,
		day: `2026-03-${String((i % 28) + 1).padStart(2, '0')}`,
		done: i % 2 === 0
	}));

const columns: ColumnDef<Row>[] = [
	{ id: 'name', accessorKey: 'name', header: 'Name', width: 120, edit: true },
	{ id: 'a', accessorKey: 'a', header: 'A', width: 80, edit: { max: 1000 } },
	{ id: 'b', accessorKey: 'b', header: 'B', width: 80, edit: true },
	{ id: 'day', accessorKey: 'day', header: 'Day', width: 120, edit: { type: 'date' } },
	{ id: 'id', accessorKey: 'id', header: 'Id', width: 60 }
];

const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const settle = async () => {
	await wait();
	await frame();
};
const press = (keys: string) => userEvent.keyboard(keys);

// Wider than the grids, so that the mouse reaches each column.
beforeAll(() => page.viewport(800, 700));

const mounted: { destroy(): void; host: HTMLElement }[] = [];
afterEach(() => {
	for (const m of mounted.splice(0)) {
		m.destroy();
		m.host.remove();
	}
});

type Options = Partial<GridOptions<Row>> & { size?: string; items?: Row[]; dir?: 'rtl' };
async function mount({ size, items = make(8), dir, ...rest }: Options = {}) {
	const host = document.createElement('div');
	host.style.cssText = size ?? 'width:600px;height:360px';
	if (dir) host.dir = dir;
	document.body.append(host);
	const edits: Edit<Row>[][] = [];
	const chosen: CellRange[][] = [];
	const actions: unknown[] = [];
	let data = items;
	const api = createGrid<Row>(host, {
		data: items,
		columns,
		editing,
		ranges,
		rowHeight: 32,
		onEdit: (changes: Edit<Row>[]) => {
			edits.push(changes);
			data = data.map((row) => {
				const found = changes.find((c) => c.row.id === row.id);
				return found ? { ...row, ...found.changes } : row;
			});
			api.setData(data);
		},
		onCellSelectionChange: (r) => chosen.push(r),
		onRowAction: (key) => actions.push(key),
		...rest
	});
	mounted.push({ destroy: () => api.destroy(), host });
	await frame();
	const root = api.root;
	const cell = (p: number, column: string) =>
		root.querySelector<HTMLElement>(
			`:scope>.hkg-space>.hkg-view>.hkg-body>.hkg-r[aria-rowindex="${p + 2}"]>[data-column="${column}"]`
		)!;
	const head = (column: string) =>
		root.querySelector<HTMLElement>(`.hkg-head [data-column="${column}"]`)!;
	/** The selected areas as `column row:column row`, with positions of the view from 0. */
	const selected = () =>
		api
			.ranges!.selected.map(
				(r) =>
					`${r.anchor.column}${api.indexOfKey(r.anchor.key)}:${r.focus.column}${api.indexOfKey(r.focus.key)}`
			)
			.join(' ');
	const marked = () => root.querySelectorAll('.hkg-body [aria-selected="true"].hkg-c').length;
	const changes = () => edits.map((e) => e.map((x) => [x.row.id, x.changes]));
	const said = () => host.querySelector('[role="status"]')!.textContent;
	const go = async (p: number, column: string) => {
		api.focus(p, column);
		await frame();
	};
	const active = () => document.activeElement as HTMLElement;
	return {
		api,
		host,
		root,
		cell,
		head,
		selected,
		marked,
		changes,
		edits,
		chosen,
		actions,
		said,
		go,
		active
	};
}

/** A real mouse, because a drag starts on one element and goes on over others. */
async function mouse() {
	const session = cdp() as unknown as {
		send(method: string, params: unknown): Promise<unknown>;
	};
	const at = (target: Element | { x: number; y: number }) => {
		const frameElement = window.frameElement!.getBoundingClientRect();
		const scale = frameElement.width / window.innerWidth;
		let x: number, y: number;
		if (target instanceof Element) {
			const box = target.getBoundingClientRect();
			x = box.x + box.width / 2;
			y = box.y + box.height / 2;
		} else ({ x, y } = target);
		return { x: frameElement.x + x * scale, y: frameElement.y + y * scale };
	};
	const send = (type: string, target: Element | { x: number; y: number }, held = 1, keys = 0) =>
		session.send('Input.dispatchMouseEvent', {
			type,
			...at(target),
			button: 'left',
			buttons: held,
			clickCount: 1,
			modifiers: keys
		});
	return {
		async drag(from: Element, to: Element | { x: number; y: number }) {
			await send('mouseMoved', from, 0);
			await send('mousePressed', from);
			await send('mouseMoved', to);
			await frame();
			await send('mouseReleased', to, 0);
			await settle();
		},
		/** `keys`: 2 is `Ctrl`, and 8 is `Shift`. */
		async click(target: Element, keys = 0) {
			await send('mouseMoved', target, 0, keys);
			await send('mousePressed', target, 1, keys);
			await send('mouseReleased', target, 0, keys);
			await settle();
		},
		press: (target: Element) => send('mousePressed', target),
		move: (target: Element | { x: number; y: number }) => send('mouseMoved', target),
		release: (target: Element | { x: number; y: number }) => send('mouseReleased', target, 0)
	};
}

const clipboard = (type: 'copy' | 'cut' | 'paste', values: Record<string, string> = {}) => {
	const data = new DataTransfer();
	for (const [kind, value] of Object.entries(values)) data.setData(kind, value);
	const event = new ClipboardEvent(type, { clipboardData: data, bubbles: true, cancelable: true });
	document.activeElement!.dispatchEvent(event);
	return { text: data.getData('text/plain'), prevented: event.defaultPrevented };
};

describe('Grid ranges: the pointer', () => {
	it('selects a rectangle with a drag, and tells the application', async () => {
		const g = await mount();
		const m = await mouse();
		await m.drag(g.cell(1, 'a'), g.cell(3, 'b'));
		expect(g.selected()).toBe('a1:b3');
		expect(g.marked()).toBe(6);
		expect(g.cell(2, 'a').getAttribute('aria-selected')).toBe('true');
		expect(g.cell(0, 'a').hasAttribute('aria-selected')).toBe(false);
		// The tint is one rectangle on the cells, not a style of each one.
		const tint = () => g.root.querySelector<HTMLElement>('.hkg-rg:not([hidden])');
		expect(getComputedStyle(tint()!).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		expect(g.root.getAttribute('aria-multiselectable')).toBe('true');
		expect(g.chosen.at(-1)).toEqual([
			{ anchor: { key: 2, column: 'a' }, focus: { key: 4, column: 'b' } }
		]);
		await expect.poll(g.said).toBe('3 rows by 2 columns selected');
		// A drag is not a click: it opens no row.
		expect(g.actions).toEqual([]);
		const box = g.root.querySelector<HTMLElement>('.hkg-rg:not([hidden])')!.getBoundingClientRect();
		const from = g.cell(1, 'a').getBoundingClientRect(),
			to = g.cell(3, 'b').getBoundingClientRect();
		expect([box.left, box.top, box.right, box.bottom].map(Math.round)).toEqual(
			[from.left, from.top, to.right, to.bottom].map(Math.round)
		);
		// The row of an editor shows above its neighbours, and the tint above that row.
		await g.go(3, 'b');
		await press('{F2}');
		await settle();
		expect(g.selected()).toBe('a1:b3');
		expect(getComputedStyle(tint()!).zIndex).toBe('4');
		const handle = g.root.querySelector('.hkg-fh')!;
		expect(getComputedStyle(handle).visibility).toBe('hidden');
		await press('{Escape}');
		expect(getComputedStyle(handle).visibility).toBe('visible');
		// A cell alone has no tint: it has the focus.
		await m.click(g.cell(2, 'a'));
		expect(g.selected()).toBe('a2:a2');
		expect(tint()).toBeNull();
	});

	it('does not take a drag along one row as a click on the row', async () => {
		const g = await mount({ selectionMode: 'multiple', selectionBehavior: 'replace' });
		const m = await mouse();
		await m.drag(g.cell(1, 'a'), g.cell(1, 'b'));
		expect(g.selected()).toBe('a1:b1');
		expect(g.actions).toEqual([]);
		expect([...g.api.selection]).toEqual([]);
		// A click still works after it.
		await m.click(g.cell(2, 'id'));
		expect([...g.api.selection]).toEqual([3]);
	});

	it('selects from the pressed cell when the page had a text selection', async () => {
		const g = await mount();
		const m = await mouse();
		await userEvent.click(g.head('b'));
		await press('{Control>}a{/Control}');
		expect(g.selected()).toBe('name0:id7');
		await m.drag(g.cell(2, 'a'), g.cell(4, 'b'));
		expect(g.selected()).toBe('a2:b4');
	});

	it('lets no drag mark text, also outside the cells', async () => {
		const g = await mount();
		const m = await mouse();
		/** `false` when the grid stops the start of a text selection. */
		const marks = () =>
			document.body.dispatchEvent(new Event('selectstart', { bubbles: true, cancelable: true }));
		await m.press(g.cell(0, 'a'));
		await m.move(g.cell(1, 'b'));
		expect(marks()).toBe(false);
		await m.release(g.cell(1, 'b'));
		await settle();
		expect(marks()).toBe(true);
	});

	it('extends with Shift+click, and adds and removes ranges with Ctrl+click', async () => {
		const g = await mount();
		const m = await mouse();
		await m.click(g.cell(1, 'a'));
		await m.click(g.cell(2, 'b'), 8);
		expect(g.selected()).toBe('a1:b2');
		await m.click(g.cell(4, 'name'), 2);
		expect(g.selected()).toBe('a1:b2 name4:name4');
		expect(g.marked()).toBe(5);
		await m.click(g.cell(4, 'name'), 2);
		expect(g.selected()).toBe('a1:b2');
		await m.click(g.cell(0, 'id'));
		expect(g.selected()).toBe('id0:id0');
	});

	it('scrolls at the edge, and selects rows that were not on the screen', async () => {
		const g = await mount({ items: make(500) });
		const m = await mouse();
		const view = g.root.getBoundingClientRect();
		await m.press(g.cell(0, 'a'));
		await m.move({ x: g.cell(0, 'b').getBoundingClientRect().x + 5, y: view.bottom + 60 });
		await expect.poll(() => g.root.scrollTop, { timeout: 10_000 }).toBeGreaterThan(400);
		await m.release({ x: g.cell(0, 'b')?.getBoundingClientRect().x ?? 250, y: view.bottom - 40 });
		await settle();
		const range = g.api.ranges!.selected[0];
		expect(range.anchor).toEqual({ key: 1, column: 'a' });
		expect(Number(range.focus.key)).toBeGreaterThan(15);
	});

	it('selects a column from its header, and keeps the sort on a plain click', async () => {
		const g = await mount({
			columns: columns.map((c) => (c.id === 'a' ? { ...c, sortable: true } : c))
		});
		await userEvent.click(g.head('b'));
		expect(g.selected()).toBe('b0:b7');
		await userEvent.click(g.head('a').querySelector('button')!);
		expect(g.api.options.sort ?? g.head('a').getAttribute('aria-sort')).toBeTruthy();
		g.head('a').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true, detail: 1 }));
		expect(g.selected()).toContain('a0:a7');
	});

	it('selects a column with Ctrl+Space', async () => {
		const g = await mount();
		await g.go(2, 'a');
		await press('{Control>} {/Control}');
		expect(g.selected()).toBe('a0:a7');
		await press('{Escape}');
		expect(g.selected()).toBe('a2:a2');
		expect(g.marked()).toBe(1);
	});

	it('keeps the range while it is not on the screen, and draws it over pinned columns', async () => {
		const wide: ColumnDef<Row>[] = [
			{ id: 'name', accessorKey: 'name', width: 100, pin: 'left' },
			...Array.from({ length: 30 }, (_, i) => ({ id: `c${i}`, accessorKey: 'a', width: 100 })),
			{ id: 'id', accessorKey: 'id', width: 80, pin: 'right' }
		];
		const g = await mount({ columns: wide, items: make(200) });
		g.api.ranges!.select([
			{ anchor: { key: 2, column: 'name' }, focus: { key: 101, column: 'id' } }
		]);
		g.root.scrollTop = 1500;
		g.root.scrollLeft = 900;
		await settle();
		const shown = [...g.root.querySelectorAll<HTMLElement>('.hkg-rg:not([hidden])')];
		expect(shown).toHaveLength(3);
		const root = g.root.getBoundingClientRect();
		const [left, middle, right] = ['left', null, 'right'].map((side) =>
			shown.find((n) => n.getAttribute('data-pinned') === side)!
		);
		expect(Math.round(left.getBoundingClientRect().left - root.left)).toBe(0);
		expect(Math.round(right.getBoundingClientRect().right - root.left)).toBe(g.root.clientWidth);
		expect(middle.style.clipPath).toContain('inset');
		for (const cell of g.root.querySelectorAll<HTMLElement>('.hkg-body>.hkg-r>.hkg-c')) {
			const p = Number(cell.parentElement!.getAttribute('aria-rowindex')) - 2;
			expect(cell.getAttribute('aria-selected')).toBe(p >= 1 && p <= 100 ? 'true' : null);
		}
	});

	it('works from right to left', async () => {
		const g = await mount({ dir: 'rtl' });
		const m = await mouse();
		await m.drag(g.cell(0, 'a'), g.cell(1, 'b'));
		expect(g.selected()).toBe('a0:b1');
		const box = g.root.querySelector<HTMLElement>('.hkg-rg:not([hidden])')!.getBoundingClientRect();
		expect(Math.round(box.right)).toBe(Math.round(g.cell(0, 'a').getBoundingClientRect().right));
		expect(Math.round(box.left)).toBe(Math.round(g.cell(0, 'b').getBoundingClientRect().left));
		await g.go(0, 'a');
		await press('{Escape}');
		await press('{Shift>}{ArrowLeft}{/Shift}');
		expect(g.selected()).toBe('a0:b0');
	});

	it('changes the size of a range with a finger on the handle', async () => {
		const g = await mount();
		const touch = (target: Element | Document, type: string, at: Element) => {
			const box = at.getBoundingClientRect();
			target.dispatchEvent(
				new PointerEvent(type, {
					bubbles: true,
					cancelable: true,
					pointerType: 'touch',
					pointerId: 7,
					button: 0,
					clientX: box.x + box.width / 2,
					clientY: box.y + box.height / 2
				})
			);
		};
		const cell = g.cell(1, 'a');
		touch(cell, 'pointerdown', cell);
		touch(cell, 'pointerup', cell);
		cell.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
		expect(g.selected()).toBe('a1:a1');
		const extend = g.root.querySelector<HTMLElement>('.hkg-fh[data-extend]')!;
		// The two handles are apart, so that a finger takes one of them.
		const fill = g.root.querySelector<HTMLElement>('.hkg-fh:not([data-extend])')!;
		expect(Math.abs(extend.offsetLeft - fill.offsetLeft)).toBeGreaterThan(24);
		touch(extend, 'pointerdown', extend);
		touch(document, 'pointermove', g.cell(3, 'b'));
		await frame();
		touch(document, 'pointerup', g.cell(3, 'b'));
		await settle();
		expect(g.selected()).toBe('a1:b3');
		expect(g.changes()).toEqual([]);
	});

	it('keeps the checkboxes of the rows for the rows', async () => {
		const g = await mount({
			selectionMode: 'multiple',
			columns: [{ id: 'sel', kind: 'selection', width: 40 }, ...columns]
		});
		await g.go(0, 'a');
		await press('{Shift>} {/Shift}');
		expect([...g.api.selection]).toEqual([1]);
		await press('{Control>}a{/Control}');
		expect(g.selected()).toBe('name0:id7');
		expect([...g.api.selection]).toEqual([1]);
		await g.go(0, 'sel');
		await press('{Control>}a{/Control}');
		expect([...g.api.selection]).toHaveLength(8);
	});
});

describe('Grid ranges: the keys', () => {
	it('extends with Shift and the arrows, and goes to the edge of the data with Ctrl', async () => {
		const items = make(8);
		(items[5] as { a: number | null }).a = null;
		const g = await mount({ items });
		await g.go(1, 'a');
		await press('{Shift>}{ArrowDown}{ArrowRight}{/Shift}');
		expect(g.selected()).toBe('a1:b2');
		expect(g.active()).toBe(g.cell(2, 'b'));
		await press('{ArrowDown}');
		expect(g.selected()).toBe('b3:b3');
		await g.go(0, 'a');
		await press('{Control>}{Shift>}{ArrowDown}{/Shift}{/Control}');
		expect(g.selected()).toBe('a0:a4');
		await press('{Shift>}{End}{/Shift}');
		expect(g.selected()).toBe('a0:id4');
	});
});

describe('Grid ranges: the clipboard', () => {
	it('copies the texts that the grid shows, and the values on request', async () => {
		const g = await mount({
			columns: columns.map((c) => (c.id === 'b' ? { ...c, format: (v: unknown) => `$ ${v}` } : c))
		});
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 2, column: 'b' } }]);
		await g.go(0, 'a');
		const copied = clipboard('copy');
		expect(copied.prevented).toBe(true);
		expect(copied.text).toBe('1\t$ 10\r\n2\t$ 20');
		await expect.poll(g.said).toBe('4 cells copied');
		expect(g.api.ranges!.copy({ values: 'raw', header: true })).toBe('A\tB\r\n1\t10\r\n2\t20');
		// A paste in the grid gets the values of its own copy, not the texts.
		const text = g.api.ranges!.copy();
		g.api.ranges!.clear();
		await g.go(4, 'a');
		clipboard('paste', { 'text/plain': text });
		await settle();
		expect(g.changes()).toEqual([
			[
				[5, { a: 1, b: 10 }],
				[6, { a: 2, b: 20 }]
			]
		]);
	});

	it('pastes a block as one change that one undo takes back', async () => {
		const g = await mount();
		await g.go(1, 'a');
		clipboard('paste', { 'text/plain': '100\t200\r\n300\t400\r\n' });
		await settle();
		expect(g.changes()).toEqual([
			[
				[2, { a: 100, b: 200 }],
				[3, { a: 300, b: 400 }]
			]
		]);
		expect(g.selected()).toBe('a1:b2');
		expect(g.cell(2, 'b').textContent).toBe('400');
		await expect.poll(g.said).toBe('4 cells changed');
		g.api.edit!.undo();
		await settle();
		expect(g.cell(2, 'b').textContent).toBe('30');
		expect(g.edits).toHaveLength(2);
	});

	it('writes one value into each selected cell, and repeats a block', async () => {
		const g = await mount();
		g.api.ranges!.select([
			{ anchor: { key: 1, column: 'a' }, focus: { key: 2, column: 'a' } },
			{ anchor: { key: 4, column: 'b' }, focus: { key: 4, column: 'b' } }
		]);
		await g.go(0, 'a');
		await g.api.ranges!.paste('7');
		expect(g.changes()).toEqual([
			[
				[1, { a: 7 }],
				[2, { a: 7 }],
				[4, { b: 7 }]
			]
		]);
		g.api.ranges!.select([{ anchor: { key: 1, column: 'b' }, focus: { key: 4, column: 'b' } }]);
		await g.api.ranges!.paste('1\r\n2');
		expect(g.changes()[1]).toEqual([
			[1, { b: 1 }],
			[2, { b: 2 }],
			[3, { b: 1 }],
			[4, { b: 2 }]
		]);
	});

	it('checks each cell, and says what it did not change', async () => {
		const g = await mount();
		await g.go(0, 'a');
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 1, column: 'a' } }]);
		const result = await g.api.ranges!.paste('5000\tx\tnot a day\t9');
		expect(result.changed).toBe(0);
		expect(result.skipped.map((s) => [s.key, s.column])).toEqual([
			[1, 'id'],
			[1, 'a'],
			[1, 'b'],
			[1, 'day']
		]);
		expect(g.edits).toEqual([]);
		await expect
			.poll(g.said)
			.toContain('4 cells not changed. Id, Name 1: This cell cannot be changed');
		await expect
			.poll(() => g.root.querySelector('.hkg-tip:popover-open')?.textContent)
			.toContain('4 cells not changed');
	});

	it('gives no line of a block to a section row or to the checkboxes of the rows', async () => {
		// The pinned column puts the checkboxes between two columns of data.
		const g = await mount({
			selectionMode: 'multiple',
			isSection: (row) => row.id === 3,
			columns: [
				{ id: 'sel', kind: 'selection', width: 40 },
				{ ...columns[0], pin: 'left' },
				...columns.slice(1)
			] as ColumnDef<Row>[]
		});
		expect(g.api.visibleColumns.map((c) => c.id).slice(0, 3)).toEqual(['name', 'sel', 'a']);
		g.api.ranges!.select([
			{ anchor: { key: 2, column: 'name' }, focus: { key: 2, column: 'name' } }
		]);
		await g.api.ranges!.paste('x\t7\ny\t8');
		expect(g.changes()).toEqual([
			[
				[2, { name: 'x', a: 7 }],
				[4, { name: 'y', a: 8 }]
			]
		]);
		expect(g.api.ranges!.copy()).toBe('x\t7\r\ny\t8');
	});

	it('says how many cells did not fit', async () => {
		const g = await mount();
		g.api.ranges!.select([{ anchor: { key: 8, column: 'day' }, focus: { key: 8, column: 'day' } }]);
		await g.go(7, 'day');
		await g.api.ranges!.paste('2026-05-01\t1\t2\n2026-05-02\t3\t4');
		expect(g.changes()).toEqual([[[8, { day: '2026-05-01' }]]]);
		await expect.poll(g.said).toContain('4 cells did not fit in the grid');
	});

	it('pastes the table of an HTML text', async () => {
		const g = await mount();
		await g.go(0, 'name');
		clipboard('paste', {
			'text/html':
				'<meta charset="utf-8"><table><tr><td>Uno<br>dos</td><td>5</td></tr><tr><td>Tres</td><td>6</td></tr></table>'
		});
		await settle();
		expect(g.changes()).toEqual([
			[
				[1, { name: 'Uno\ndos', a: 5 }],
				[2, { name: 'Tres', a: 6 }]
			]
		]);
	});

	it('cuts, and clears with Delete and Backspace', async () => {
		const g = await mount();
		g.api.ranges!.select([
			{ anchor: { key: 1, column: 'name' }, focus: { key: 2, column: 'name' } }
		]);
		await g.go(0, 'name');
		expect(clipboard('cut').text).toBe('Name 1\r\nName 2');
		await settle();
		expect(g.changes()).toEqual([
			[
				[1, { name: '' }],
				[2, { name: '' }]
			]
		]);
		await g.go(3, 'name');
		await press('{Delete}');
		await settle();
		await g.go(4, 'name');
		await press('{Backspace}');
		await settle();
		expect(g.changes().slice(1)).toEqual([[[4, { name: '' }]], [[5, { name: '' }]]]);
	});

	it('leaves the clipboard of an editor alone', async () => {
		const g = await mount();
		await g.go(0, 'name');
		await press('{F2}');
		await settle();
		expect(clipboard('copy').prevented).toBe(false);
		expect(clipboard('paste', { 'text/plain': 'x' }).prevented).toBe(false);
		await press('{Delete}');
		expect(g.edits).toEqual([]);
	});

	it('copies from a grid without edits, and says that it cannot change', async () => {
		const g = await mount({ editing: undefined, columns: columns.map(({ edit: _e, ...c }) => c) });
		await g.go(0, 'a');
		expect(clipboard('copy').text).toBe('1');
		clipboard('paste', { 'text/plain': '5' });
		await expect.poll(g.said).toBe('This grid cannot be changed');
		await press('{Delete}');
		expect(g.edits).toEqual([]);
		expect(g.root.querySelector('.hkg-fh')).toBeNull();
	});
});

describe('Grid ranges: fill', () => {
	const handle = (root: HTMLElement) => root.querySelector<HTMLElement>('.hkg-fh')!;

	it('continues a series down with the handle, with a preview', async () => {
		const g = await mount({
			items: make(8).map((row, i) => (i < 2 ? row : { ...row, a: 0, b: 0 }))
		});
		const m = await mouse();
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 2, column: 'b' } }]);
		await m.press(handle(g.root));
		await m.move(g.cell(4, 'b'));
		await frame();
		expect(g.root.querySelectorAll('.hkg-rg[data-preview]:not([hidden])')).toHaveLength(1);
		await m.release(g.cell(4, 'b'));
		await settle();
		expect(g.changes()).toEqual([
			[
				[3, { a: 3, b: 30 }],
				[4, { a: 4, b: 40 }],
				[5, { a: 5, b: 50 }]
			]
		]);
		expect(g.selected()).toBe('a0:b4');
	});

	it('continues a series of dates up, and copies one number to the right', async () => {
		const g = await mount({
			items: make(8).map((row, i) => (i < 2 ? { ...row, day: '2026-01-01' } : row))
		});
		const m = await mouse();
		g.api.ranges!.select([{ anchor: { key: 3, column: 'day' }, focus: { key: 3, column: 'day' } }]);
		await m.press(handle(g.root));
		await m.move(g.cell(0, 'day'));
		await m.release(g.cell(0, 'day'));
		await settle();
		expect(g.changes()).toEqual([
			[
				[2, { day: '2026-03-02' }],
				[1, { day: '2026-03-01' }]
			]
		]);
		g.api.ranges!.select([{ anchor: { key: 6, column: 'a' }, focus: { key: 6, column: 'a' } }]);
		await m.press(handle(g.root));
		await m.move(g.cell(5, 'b'));
		await m.release(g.cell(5, 'b'));
		await settle();
		expect(g.changes()[1]).toEqual([[6, { b: 6 }]]);
	});

	it('keeps the ranges when the focus comes back to the grid', async () => {
		const g = await mount();
		const button = document.createElement('button');
		document.body.append(button);
		await g.go(0, 'a');
		button.focus();
		g.api.ranges!.select([{ anchor: { key: 3, column: 'a' }, focus: { key: 4, column: 'b' } }]);
		await g.go(5, 'name');
		expect(g.selected()).toBe('a2:b3');
		// A move inside the grid drops them.
		await g.go(6, 'name');
		expect(g.selected()).toBe('name6:name6');
		button.remove();
	});

	it('fills down to the end of the column beside with a double click', async () => {
		const items = make(6);
		(items[4] as { name: string }).name = '';
		const g = await mount({ items });
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 1, column: 'a' } }]);
		handle(g.root).dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
		await settle();
		expect(g.changes()).toEqual([
			[
				[2, { a: 1 }],
				[3, { a: 1 }],
				[4, { a: 1 }]
			]
		]);
	});

	it('copies the first line with Ctrl+D and Ctrl+R', async () => {
		const g = await mount();
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 3, column: 'b' } }]);
		await g.go(0, 'a');
		await press('{Control>}d{/Control}');
		await settle();
		expect(g.changes()).toEqual([
			[
				[2, { a: 1, b: 10 }],
				[3, { a: 1, b: 10 }]
			]
		]);
		await g.go(5, 'b');
		await press('{Control>}r{/Control}');
		await settle();
		expect(g.changes()[1]).toEqual([[6, { b: 6 }]]);
	});
});

describe('Grid ranges: totals, state and tools', () => {
	it('gives the count, sum, average, minimum and maximum', async () => {
		const g = await mount();
		expect(g.api.ranges!.summary).toBeUndefined();
		g.api.ranges!.select([
			{ anchor: { key: 1, column: 'name' }, focus: { key: 3, column: 'a' } },
			{ anchor: { key: 3, column: 'a' }, focus: { key: 4, column: 'a' } }
		]);
		expect(g.api.ranges!.summary).toEqual({
			count: 7,
			numbers: 4,
			sum: 10,
			avg: 2.5,
			min: 1,
			max: 4
		});
		await g.api.ranges!.paste('9');
		expect(g.api.ranges!.summary!.max).toBe(9);
	});

	it('reads a large selection in parts, without a long frame', async () => {
		const g = await mount({ items: make(100_000) });
		g.api.ranges!.selectAll();
		expect(g.api.ranges!.summary).toBeUndefined();
		await expect.poll(() => g.api.ranges!.summary?.count, { timeout: 5000 }).toBe(500_000);
		expect(g.marked()).toBe(g.root.querySelectorAll('.hkg-body>.hkg-r>.hkg-c').length);
	});

	it('clears the ranges when a sort puts different rows in them', async () => {
		const g = await mount();
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 3, column: 'a' } }]);
		g.api.setSort({ column: 'a', direction: 'descending' });
		await settle();
		expect(g.selected()).toBe('');
		expect(g.root.querySelectorAll('.hkg-rg:not([hidden])')).toHaveLength(0);
	});

	it('skips section rows', async () => {
		const g = await mount({ isSection: (row) => row.id === 3 });
		g.api.ranges!.select([{ anchor: { key: 2, column: 'a' }, focus: { key: 4, column: 'a' } }]);
		await g.go(1, 'a');
		expect(clipboard('copy').text).toBe('2\r\n4');
		await g.api.ranges!.paste('1');
		expect(g.changes()).toEqual([
			[
				[2, { a: 1 }],
				[4, { a: 1 }]
			]
		]);
	});

	it('gives tools to an agent', async () => {
		const g = await mount();
		const tools = gridTools(g.api, { name: 'orders' });
		const run = (name: string, input: object) =>
			tools.find((t) => t.name === `orders_${name}`)!.execute(input as never);
		expect(
			await run('select_cells', {
				ranges: [{ from: { key: 1, column: 'a' }, to: { key: 2, column: 'b' } }]
			})
		).toEqual({ ok: true, selected: 1 });
		expect(await run('selection', {})).toMatchObject({
			ok: true,
			rows: [
				{ key: 1, values: { a: 1, b: 10 } },
				{ key: 2, values: { a: 2, b: 20 } }
			],
			summary: { sum: 33 }
		});
		expect(
			await run('select_cells', { ranges: [{ from: { key: 99, column: 'a' } }] })
		).toMatchObject({ ok: false });
		const readOnly = gridTools(g.api, { name: 'orders', access: 'read' }).map((t) => t.name);
		expect(readOnly).toContain('orders_selection');
		expect(readOnly).not.toContain('orders_select_cells');
	});

	it('has no violation of axe with a range', async () => {
		const g = await mount();
		g.api.ranges!.select([{ anchor: { key: 1, column: 'a' }, focus: { key: 3, column: 'b' } }]);
		await g.go(0, 'a');
		expect(await axeViolations()).toBe('');
	});

	it('removes its drawing with the grid', async () => {
		const g = await mount();
		g.api.ranges!.selectAll();
		g.api.destroy();
		expect(g.host.querySelector('.hkg-rg')).toBeNull();
		mounted.length = 0;
		g.host.remove();
	});
});

describe('Grid ranges: the component', () => {
	it('binds the ranges and gives the totals to a snippet', async () => {
		const screen = render(GridRangeTest);
		const text = (id: string) => () => screen.getByTestId(id).element().textContent?.trim();
		await expect.poll(text('first')).toBe('2 30');
		await userEvent.click(screen.getByRole('button', { name: 'Choose' }));
		await expect.poll(text('totals')).toBe('2 50');
		const orders = screen.getByRole('grid', { name: 'Orders' });
		expect(
			orders.getByRole('gridcell', { name: '30' }).element().getAttribute('aria-selected')
		).toBe('true');
		await userEvent.click(orders.getByRole('gridcell', { name: 'Client 1' }));
		await expect.poll(text('chosen')).toBe('client1:client1');
		await expect.poll(text('totals')).toBe('1 0');
	});
});

describe('Grid forced colors', () => {
	// Parts that turn off the adjust of the browser must not paint the accent of the application there.
	it('has a rule that gives the accent of the system to the parts of the grid', async () => {
		render(GridRangeTest);
		await new Promise((done) => setTimeout(done, 100));
		const rules = document.adoptedStyleSheets.flatMap((sheet) =>
			[...sheet.cssRules].map((rule) => rule.cssText)
		);
		expect(rules.some((text) => /forced-colors[\s\S]*--hkg-accent:\s*Highlight/.test(text))).toBe(
			true
		);
	});
});
