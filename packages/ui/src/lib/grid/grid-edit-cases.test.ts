/** Edits in the layouts and with the options that change the most: pointer, boxes, messages and structure. */
import { afterEach, describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { createGrid, type ColumnDef, type GridOptions } from './core.js';
import type { Edit } from './data/edit.js';
import { editing } from './edit/index.js';
import { columnar } from './source.js';

type Row = {
	id: number;
	name: string;
	total: number;
	done: boolean | null;
	day: string;
	note: string;
};

const make = (n: number): Row[] =>
	Array.from({ length: n }, (_, i) => ({
		id: i + 1,
		name: `Name ${i + 1}`,
		total: (i + 1) * 10,
		done: i === 2 ? null : i % 2 === 0,
		day: '2026-01-15',
		note: 'A note'
	}));

const columns: ColumnDef<Row>[] = [
	{ id: 'name', accessorKey: 'name', header: 'Name', width: 140, edit: true },
	{ id: 'total', accessorKey: 'total', header: 'Total', width: 90, edit: { min: 0, max: 9999 } },
	{ id: 'done', accessorKey: 'done', header: 'Done', width: 80, edit: true }
];

const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const settle = async () => {
	await wait();
	await frame();
};
const press = (keys: string) => userEvent.keyboard(keys);

const mounted: { destroy(): void; host: HTMLElement }[] = [];
afterEach(() => {
	for (const m of mounted.splice(0)) {
		m.destroy();
		m.host.remove();
	}
});

type Options = Partial<GridOptions<Row>> & {
	parent?: HTMLElement | ShadowRoot;
	size?: string;
	items?: Row[];
};
async function mount({ parent = document.body, size, items = make(5), ...rest }: Options = {}) {
	const host = document.createElement('div');
	host.style.cssText = size ?? 'width:600px;height:240px';
	parent.append(host);
	const edits: Edit<Row>[][] = [];
	const actions: unknown[] = [];
	let data = items;
	const api = createGrid<Row>(host, {
		data: items,
		columns,
		editing,
		rowHeight: 36,
		onEdit: (changes: Edit<Row>[]) => {
			edits.push(changes);
			data = data.map((row) => {
				const found = changes.find((c) => c.row.id === row.id);
				return found ? { ...row, ...found.changes } : row;
			});
			api.setData(data);
		},
		onRowAction: (key) => actions.push(key),
		...rest
	});
	mounted.push({ destroy: () => api.destroy(), host });
	await frame();
	const root = api.root;
	const row = (p: number) =>
		[...root.querySelectorAll<HTMLElement>(':scope>.hkg-space>.hkg-view>.hkg-body>.hkg-r')].find(
			(r) => r.getAttribute('aria-rowindex') === String(p + 2)
		)!;
	const cell = (p: number, column: string) =>
		row(p).querySelector<HTMLElement>(`:scope>[data-column="${column}"]`)!;
	const active = () => (root.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement;
	const editor = () => root.querySelector<HTMLElement>('[data-grid-editor]');
	const control = <E extends HTMLElement = HTMLInputElement>() =>
		editor()!.querySelector<E>('input,select,textarea')!;
	const box = (p: number) => cell(p, 'done').querySelector<HTMLElement>('[role="checkbox"]')!;
	/** The message that the user can see. */
	const tip = () => {
		const node = root.querySelector<HTMLElement>('.hkg-tip:popover-open');
		return node && node.style.visibility !== 'hidden' ? node : null;
	};
	const changes = () => edits.map((e) => e.map((x) => [x.key, x.changes]));
	const open = async (p: number, column: string) => {
		api.focus(p, column);
		await frame();
		await press('{F2}');
		await settle();
	};
	return {
		api,
		host,
		root,
		row,
		cell,
		box,
		active,
		editor,
		control,
		tip,
		edits,
		actions,
		changes,
		open
	};
}

const centerOfText = (node: Element) => {
	const range = document.createRange();
	range.selectNodeContents(node.childNodes[0]);
	const box = range.getBoundingClientRect();
	return box.y + box.height / 2;
};

describe('Grid edits: the pointer', () => {
	it('does not open the row from a cell that can be edited', async () => {
		const g = await mount();
		await userEvent.click(g.cell(0, 'name'));
		expect(g.actions).toEqual([]);
		expect(g.active()).toBe(g.cell(0, 'name'));
		await userEvent.dblClick(g.cell(1, 'name'));
		await settle();
		expect(g.control().value).toBe('Name 2');
		expect(g.actions).toEqual([]);
	});

	it('opens the row from a read-only cell, and with Ctrl+click from the other cells', async () => {
		const g = await mount({ columns: [...columns, { id: 'note', accessorKey: 'note' }] });
		await userEvent.click(g.cell(0, 'note'));
		expect(g.actions).toEqual([1]);
		g.cell(1, 'name').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
		g.cell(2, 'name').dispatchEvent(new MouseEvent('click', { bubbles: true, metaKey: true }));
		expect(g.actions).toEqual([1, 2, 3]);
	});

	it('selects with a click when rows are selected', async () => {
		const g = await mount({ selectionMode: 'multiple' });
		await userEvent.click(g.cell(0, 'name'));
		expect([...g.api.selection]).toEqual([]);
		g.api.focus(0, 'name');
		await press(' ');
		await userEvent.click(g.cell(1, 'name'));
		expect([...g.api.selection]).toEqual([1, 2]);
		expect(g.actions).toEqual([]);
	});

	it('keeps Ctrl+click for the selection with `replace` and many rows', async () => {
		const g = await mount({ selectionMode: 'multiple', selectionBehavior: 'replace' });
		await userEvent.click(g.cell(0, 'name'));
		g.cell(1, 'name').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
		expect([...g.api.selection]).toEqual([1, 2]);
		expect(g.actions).toEqual([]);
	});
});

describe('Grid edits: boxes of booleans', () => {
	it('changes with a click on the box, without an editor', async () => {
		const g = await mount();
		expect(g.box(0).getAttribute('aria-checked')).toBe('true');
		expect(g.box(1).getAttribute('aria-checked')).toBe('false');
		expect(g.box(2).getAttribute('aria-checked')).toBe('mixed');
		expect(g.box(0).getAttribute('aria-label')).toBe('Done');
		expect(g.cell(0, 'done').textContent).toBe('');
		await userEvent.click(g.box(1));
		await settle();
		expect(g.editor()).toBeNull();
		expect(g.changes()).toEqual([[[2, { done: true }]]]);
		expect(g.box(1).getAttribute('aria-checked')).toBe('true');
		expect(g.active()).toBe(g.cell(1, 'done'));
		expect(g.actions).toEqual([]);
	});

	it('does nothing with a click beside the box', async () => {
		const g = await mount();
		g.cell(0, 'done').dispatchEvent(new MouseEvent('click', { bubbles: true }));
		g.cell(0, 'done').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
		await settle();
		expect(g.changes()).toEqual([]);
		expect(g.editor()).toBeNull();
		expect(g.actions).toEqual([]);
	});

	it('changes with Space and Enter, and keeps Shift+Space for the selection', async () => {
		const g = await mount({ selectionMode: 'multiple' });
		g.api.focus(0, 'done');
		await press(' ');
		await settle();
		await press('{Enter}');
		await settle();
		expect(g.changes()).toEqual([[[1, { done: false }]], [[1, { done: true }]]]);
		expect([...g.api.selection]).toEqual([]);
		await press('{Shift>} {/Shift}');
		expect([...g.api.selection]).toEqual([1]);
		await press('x');
		expect(g.editor()).toBeNull();
		await press('{Control>}{Enter}{/Control}');
		expect(g.actions).toEqual([1]);
		await press('{Control>}z{/Control}');
		await settle();
		expect(g.box(0).getAttribute('aria-checked')).toBe('false');
	});

	it('saves the row in the row mode when the focus leaves it, and Escape drops it', async () => {
		const g = await mount({ editMode: 'row' });
		g.api.focus(0, 'done');
		await press(' ');
		await settle();
		expect(g.changes()).toEqual([]);
		expect(g.box(0).getAttribute('aria-checked')).toBe('false');
		await press('{Escape}');
		await settle();
		expect(g.box(0).getAttribute('aria-checked')).toBe('true');
		await press(' ');
		await press('{ArrowLeft}');
		await settle();
		expect(g.changes()).toEqual([]);
		await press('{ArrowDown}');
		await settle();
		expect(g.changes()).toEqual([[[1, { done: false }]]]);
	});

	it('keeps the boxes until `apply` in the batch mode', async () => {
		const g = await mount({ editMode: 'batch' });
		await userEvent.click(g.box(0));
		await settle();
		expect(g.api.edit!.changes.map((c) => c.changes)).toEqual([{ done: false }]);
		expect(g.cell(0, 'done').hasAttribute('data-changed')).toBe(true);
		await g.api.edit!.apply();
		expect(g.changes()).toEqual([[[1, { done: false }]]]);
	});

	it('shows Sí or No when the cell cannot be edited', async () => {
		const g = await mount({
			columns: [{ id: 'done', accessorKey: 'done' }],
			locale: 'es-AR',
			messages: { ...(await import('./core.js')).es }
		});
		expect(g.cell(0, 'done').textContent).toBe('Sí');
		expect(g.cell(1, 'done').textContent).toBe('No');
		expect(g.cell(2, 'done').textContent).toBe('');
	});

	it('uses the same cell for a box and for a text after a scroll and new columns', async () => {
		const g = await mount({ items: make(100) });
		g.api.update({ columns: [columns[2], columns[0]] });
		await settle();
		expect(g.cell(0, 'name').textContent).toBe('Name 1');
		expect(g.cell(0, 'name').querySelector('[role="checkbox"]')).toBeNull();
		g.root.scrollTop = 2000;
		await settle();
		const last = [...g.root.querySelectorAll<HTMLElement>('.hkg-body>.hkg-r')];
		for (const r of last) {
			expect(r.querySelectorAll('[data-column="done"] [role="checkbox"]')).toHaveLength(1);
			expect(r.querySelector('[data-column="name"]')!.textContent).toMatch(/^Name \d+$/);
		}
	});
});

describe('Grid edits: the message of a cell', () => {
	const reject = () => Promise.reject(new Error('The server said no'));
	async function failed(options: Options = {}, p = 0) {
		const g = await mount({ onEdit: reject, ...options });
		await g.open(p, 'name');
		await userEvent.fill(g.control(), 'Other');
		g.api.edit!.commit();
		await settle();
		return g;
	}

	it('shows on focus, closes with Escape, and comes back with the next focus', async () => {
		const g = await failed();
		await expect.poll(() => g.tip()?.textContent).toBe('The server said no');
		expect(g.cell(0, 'name').hasAttribute('title')).toBe(false);
		await press('{Escape}');
		expect(g.tip()).toBeNull();
		await press('{ArrowDown}');
		await settle();
		expect(g.tip()).toBeNull();
		await press('{ArrowUp}');
		await settle();
		expect(g.tip()?.textContent).toBe('The server said no');
	});

	it('shows under the pointer, and the pointer can go on it', async () => {
		const g = await failed();
		g.api.focus(3, 'name');
		await settle();
		expect(g.tip()).toBeNull();
		await userEvent.hover(g.cell(0, 'name'));
		await settle();
		expect(g.tip()).not.toBeNull();
		await userEvent.hover(g.tip()!);
		await wait(250);
		expect(g.tip()).not.toBeNull();
		await userEvent.hover(g.cell(3, 'total'));
		await wait(250);
		expect(g.tip()).toBeNull();
	});

	it('is below the cell, and above it when there is no room, and on top of the page', async () => {
		const g = await failed({ items: make(3), size: 'width:600px;height:144px' }, 2);
		g.api.focus(2, 'name');
		await settle();
		const message = g.tip()!;
		const cell = g.cell(2, 'name').getBoundingClientRect();
		expect(message.dataset.side).toBe('top');
		// A small gap, as a tooltip has.
		expect(cell.top - message.getBoundingClientRect().bottom).toBeCloseTo(4, 0);
		const box = message.getBoundingClientRect();
		expect(document.elementFromPoint(box.x + 4, box.y + 4)).toBe(message);
	});

	it('goes away when the cell goes out of view', async () => {
		const g = await failed({ items: make(100) });
		await expect.poll(() => g.tip()?.textContent).toBe('The server said no');
		g.root.scrollTop = 2000;
		await expect.poll(() => g.tip()).toBeNull();
	});

	it('shows the message of a value that a box does not accept', async () => {
		const g = await mount({
			columns: [{ ...columns[2], edit: { validate: () => 'Not today' } }]
		});
		await userEvent.click(g.box(0));
		await settle();
		expect(g.tip()?.textContent).toBe('Not today');
		expect(g.box(0).getAttribute('aria-checked')).toBe('true');
	});

	it('writes the limits as the locale does', async () => {
		const g = await mount({ locale: 'es-AR' });
		await g.open(0, 'total');
		await userEvent.fill(g.control(), '99999');
		await press('{Enter}');
		await settle();
		expect(g.tip()?.textContent).toContain('9.999');
	});

	it('writes the limit of a date as the locale does', async () => {
		const g = await mount({
			locale: 'en-GB',
			columns: [{ id: 'day', accessorKey: 'day', edit: { type: 'date', min: '2026-01-10' } }]
		});
		await g.open(0, 'day');
		await userEvent.fill(g.control(), '2026-01-01');
		await press('{Enter}');
		await settle();
		expect(g.tip()?.textContent).toContain('10/01/2026');
	});
});

describe('Grid edits: the editor is where the text is', () => {
	// Not the line height: a text cell has that of its row, to put the text in the middle.
	const same = [
		'paddingLeft',
		'paddingRight',
		'textAlign',
		'fontFamily',
		'fontSize',
		'fontWeight',
		'fontStyle',
		'letterSpacing'
	] as const;

	it.each([
		['name', 36],
		['total', 36],
		['name', 'auto'],
		['total', 'auto']
	] as const)(
		'keeps the place of the text of `%s` with the row height %s',
		async (column, height) => {
			const g = await mount({
				rowHeight: height,
				columns: columns.map((c) => (c.id === 'total' ? { ...c, align: 'right' as const } : c))
			});
			const cell = g.cell(0, column);
			const before = getComputedStyle(cell);
			const wanted = same.map((p) => before[p]);
			const middle = centerOfText(cell);
			await g.open(0, column);
			const input = g.control();
			const style = getComputedStyle(input);
			expect(same.map((p) => style[p])).toEqual(wanted);
			const box = input.getBoundingClientRect();
			const top = parseFloat(style.paddingTop),
				bottom = parseFloat(style.paddingBottom);
			// An input puts its one line in the middle of its content box.
			expect(Math.abs(box.top + top + (box.height - top - bottom) / 2 - middle)).toBeLessThan(1);
			const around = cell.getBoundingClientRect();
			expect(Math.abs(box.left - around.left)).toBeLessThan(1);
			expect(Math.abs(box.right - around.right)).toBeLessThan(2);
		}
	);

	it('centers the text of the header and of the rows on one line', async () => {
		const g = await mount({
			columns: [{ ...columns[0], sortable: true }, columns[1]]
		});
		const head = [...g.root.querySelectorAll<HTMLElement>('.hkg-head [data-column]')];
		const middle = (cell: HTMLElement) => {
			const text = cell.querySelector('.hkg-st') ?? cell;
			return centerOfText(text) - cell.getBoundingClientRect().top;
		};
		expect(Math.abs(middle(head[0]) - middle(head[1]))).toBeLessThan(1);
		expect(Math.abs(middle(head[0]) - middle(g.cell(0, 'name')))).toBeLessThan(2);
		expect(Math.abs(middle(g.cell(0, 'name')) - 18)).toBeLessThan(2);
	});

	it('centers a text inside the borders and the padding that the application gives', async () => {
		const style = document.createElement('style');
		style.textContent =
			'[role=row]{border-bottom:5px solid}[role=gridcell],[role=rowheader]{padding-block:4px 0}';
		document.head.append(style);
		try {
			const g = await mount();
			for (const column of ['name', 'total']) {
				const cell = g.cell(0, column);
				// The row is 36px with 5px of border, and the cell has 4px of padding at the top.
				const middle = cell.getBoundingClientRect().top + 4 + (36 - 5 - 4) / 2;
				expect(Math.abs(centerOfText(cell) - middle)).toBeLessThan(1);
			}
		} finally {
			style.remove();
		}
	});

	it('gives the line height of the row only to plain text, and lets one class change it', async () => {
		const style = document.createElement('style');
		style.textContent = '.at-top{line-height:normal;align-content:start}';
		document.head.append(style);
		try {
			const g = await mount({
				columns: [
					columns[0],
					{ ...columns[1], class: 'at-top' },
					{
						id: 'own',
						width: 80,
						cell: (node) => {
							node.textContent = 'x';
							return { update() {} };
						}
					},
					columns[2]
				]
			});
			const line = (column: string) => getComputedStyle(g.cell(0, column)).lineHeight;
			expect(line('name')).toBe('36px');
			expect(line('own')).toBe('normal');
			expect(line('done')).toBe('normal');
			expect(line('total')).toBe('normal');
			expect(
				centerOfText(g.cell(0, 'total')) - g.cell(0, 'total').getBoundingClientRect().top
			).toBeLessThan(12);
			for (const column of ['own', 'name']) {
				const cell = g.cell(0, column);
				const offset = centerOfText(cell) - cell.getBoundingClientRect().top;
				expect(Math.abs(offset - 18)).toBeLessThan(1.5);
			}
		} finally {
			style.remove();
		}
	});
});

describe('Grid edits: other structures', () => {
	it('edits the rows of a source that keeps the data by column', async () => {
		const g = await mount({ data: columnar(make(1000), 1000) });
		const edits: Edit<Row>[][] = [];
		g.api.update({ onEdit: (e) => void edits.push(e) });
		await g.open(1, 'name');
		expect(g.control().value).toBe('Name 2');
		await userEvent.fill(g.control(), 'Eve');
		await press('{Enter}');
		await settle();
		expect(edits[0].map((e) => [e.key, e.changes, e.row.total])).toEqual([
			[2, { name: 'Eve' }, 20]
		]);
		await userEvent.click(g.box(1));
		await settle();
		expect(edits[1].map((e) => [e.key, e.changes])).toEqual([[2, { done: true }]]);
	});

	it('edits with keys that are positions', async () => {
		const g = await mount({ getKey: (_row, i) => i });
		await g.open(2, 'name');
		await userEvent.fill(g.control(), 'Eve');
		await press('{Enter}');
		await settle();
		expect(g.edits[0].map((e) => [e.key, e.row.id, e.changes])).toEqual([[2, 3, { name: 'Eve' }]]);
		expect(g.cell(2, 'name').textContent).toBe('Eve');
		expect(g.active()).toBe(g.cell(3, 'name'));
	});

	it('edits a cell that covers more than one column', async () => {
		const g = await mount({
			columns: [{ ...columns[0], colSpan: (row) => (row.id === 1 ? 2 : 1) }, columns[1], columns[2]]
		});
		const width = g.cell(0, 'name').getBoundingClientRect().width;
		await g.open(0, 'name');
		expect(Math.abs(g.editor()!.getBoundingClientRect().width - width)).toBeLessThan(1);
		await press('{Tab}');
		await settle();
		expect(g.active()).toBe(g.cell(0, 'done'));
	});

	it('edits a row that is as high as its content', async () => {
		const items = make(3);
		items[0].note = 'A long note that goes to more than one line in a column that is narrow';
		const g = await mount({
			items,
			rowHeight: 'auto',
			columns: [
				{ id: 'note', accessorKey: 'note', width: 140, edit: { multiline: true } },
				columns[1]
			]
		});
		const height = g.row(0).offsetHeight;
		expect(height).toBeGreaterThan(50);
		await g.open(0, 'total');
		expect(g.row(0).offsetHeight).toBe(height);
		expect(
			Math.abs(centerOfText(g.cell(0, 'total')) - g.control().getBoundingClientRect().y - 16)
		).toBeLessThan(4);
		await press('{Escape}');
		await g.open(0, 'note');
		expect(g.row(0).offsetHeight).toBe(height);
		expect(g.active()).toBe(g.control());
	});

	it('edits a grid inside a cell of a grid', async () => {
		const inner: { api?: ReturnType<typeof createGrid<Row>>; edits: unknown[] } = { edits: [] };
		const g = await mount({
			size: 'width:700px;height:400px',
			rowHeight: 200,
			items: make(2),
			keyboardNavigation: 'grid',
			columns: [
				columns[0],
				{
					id: 'inner',
					width: 400,
					interactive: true,
					cell: (element, context) => {
						const host = element.appendChild(document.createElement('div'));
						host.style.cssText = 'width:380px;height:180px';
						if (context.index === 0)
							inner.api = createGrid<Row>(host, {
								data: make(2),
								columns,
								editing,
								onEdit: (e: Edit<Row>[]) => void inner.edits.push(e[0].changes)
							});
						return { update() {} };
					}
				}
			]
		});
		await frame();
		const root = inner.api!.root;
		const name = () =>
			root.querySelector<HTMLElement>(
				':scope>.hkg-space>.hkg-view>.hkg-body>.hkg-r>[data-column="name"]'
			)!;
		await userEvent.dblClick(name());
		await settle();
		const input = root.querySelector<HTMLInputElement>('[data-grid-editor] input')!;
		expect(g.root.querySelectorAll('[data-grid-editor]')).toHaveLength(1);
		await userEvent.fill(input, 'Deep');
		await press('{Enter}');
		await settle();
		expect(inner.edits).toEqual([{ name: 'Deep' }]);
		expect(g.edits).toEqual([]);
		expect(g.actions).toEqual([]);
		await userEvent.dblClick(g.cell(1, 'name'));
		await settle();
		expect(g.control().value).toBe('Name 2');
		inner.api!.destroy();
	});

	it('edits in a shadow root', async () => {
		const holder = document.body.appendChild(document.createElement('div'));
		const shadow = holder.attachShadow({ mode: 'open' });
		const g = await mount({ parent: shadow, onEdit: undefined });
		const edits: unknown[] = [];
		g.api.update({ onEdit: (e) => void edits.push(e[0].changes) });
		await g.open(0, 'name');
		expect(g.active()).toBe(g.control());
		expect(getComputedStyle(g.editor()!).position).toBe('absolute');
		await userEvent.fill(g.control(), 'Eve');
		await userEvent.click(g.cell(2, 'total'));
		await settle();
		expect(g.editor()).toBeNull();
		expect(edits).toEqual([{ name: 'Eve' }]);
		await g.open(1, 'name');
		g.api.update({ rowHeight: 40 });
		await settle();
		expect(g.active()).toBe(g.control());
		await press('{Tab}');
		await settle();
		expect(g.active()).toBe(g.cell(1, 'total'));
		holder.remove();
	});

	it('keeps the editor open for a popup that it puts on the page', async () => {
		const popup = document.body.appendChild(document.createElement('div'));
		popup.id = 'colors';
		popup.style.cssText = 'position:fixed;top:300px;left:10px';
		const g = await mount({
			columns: [
				{
					...columns[0],
					edit: { type: 'custom' },
					editor: (element, context) => {
						const open = element.appendChild(document.createElement('button'));
						open.textContent = 'Choose';
						open.setAttribute('aria-controls', 'colors');
						const option = popup.appendChild(document.createElement('button'));
						option.textContent = 'Red';
						option.onclick = () => {
							context.set('Red');
							context.commit();
						};
						return { update() {}, destroy: () => option.remove() };
					}
				}
			]
		});
		await g.open(0, 'name');
		await userEvent.click(popup.querySelector('button')!);
		await settle();
		expect(g.changes()).toEqual([[[1, { name: 'Red' }]]]);
		expect(g.editor()).toBeNull();
		popup.remove();
	});

	const wide: ColumnDef<Row>[] = Array.from({ length: 40 }, (_, i) => ({
		id: `c${i}`,
		accessorKey: i % 2 ? 'total' : 'name',
		header: `Column ${i}`,
		width: 120,
		edit: true
	}));

	it.each(['grid', 'row'] as const)(
		'keeps the editor during a horizontal scroll in %s navigation',
		async (navigation) => {
			const g = await mount({ columns: wide, keyboardNavigation: navigation });
			if (navigation === 'row') {
				g.api.focus(1);
				await frame();
				await press('{F2}');
			} else await g.open(1, 'c0');
			await settle();
			const input = g.control();
			await userEvent.fill(input, 'Kept');
			g.root.scrollLeft = 3000;
			await settle();
			g.root.scrollTop = 20;
			await settle();
			expect(input.isConnected).toBe(true);
			expect(g.active()).toBe(input);
			expect(g.cell(1, 'c25')).toBeDefined();
			expect(input.closest('.hkg-c')!.getAttribute('data-column')).toBe('c0');
			g.root.scrollLeft = 0;
			await settle();
			await press('{Enter}');
			await settle();
			expect(g.edits[0].map((e) => e.changes)).toEqual([{ name: 'Kept' }]);
		}
	);

	it('keeps the changes of the user when `editMode` changes', async () => {
		const g = await mount({ editMode: 'batch' });
		await g.open(0, 'name');
		await userEvent.fill(g.control(), 'Eve');
		await press('{Enter}');
		await settle();
		g.api.update({ editMode: 'cell' });
		await settle();
		expect(g.cell(0, 'name').textContent).toBe('Eve');
		await g.open(0, 'total');
		await userEvent.fill(g.control(), '1');
		await press('{Enter}');
		await settle();
		expect(g.changes()).toEqual([[[1, { total: 1 }]]]);
		await g.api.edit!.apply();
		await settle();
		expect(g.changes()).toEqual([[[1, { total: 1 }]], [[1, { name: 'Eve' }]]]);
	});

	it('saves an open editor when `editMode` changes to row', async () => {
		const g = await mount();
		await g.open(0, 'name');
		await userEvent.fill(g.control(), 'Eve');
		g.api.update({ editMode: 'row' });
		await press('{Enter}');
		await settle();
		expect(g.changes()).toEqual([[[1, { name: 'Eve' }]]]);
	});
});

describe('Grid edits: preferences of the system', () => {
	const emulate = (name: string, value: string) =>
		(cdp() as unknown as { send(method: string, params: unknown): Promise<unknown> }).send(
			'Emulation.setEmulatedMedia',
			{ features: [{ name, value }] }
		);
	afterEach(() => emulate('forced-colors', ''));

	it('keeps the error and the box visible with forced colors', async () => {
		await emulate('forced-colors', 'active');
		const g = await mount({ onEdit: () => Promise.reject(new Error('No')) });
		await userEvent.click(g.box(0));
		await settle();
		expect(getComputedStyle(g.cell(0, 'done')).outlineStyle).toBe('dashed');
		expect(getComputedStyle(g.box(0)).borderTopStyle).toBe('solid');
		expect(getComputedStyle(g.tip()!).borderTopStyle).toBe('solid');
	});

	it('uses the colors of the system for the editor in the dark mode', async () => {
		document.documentElement.style.colorScheme = 'dark';
		const g = await mount({ locale: 'en' });
		await g.open(0, 'total');
		await userEvent.fill(g.control(), '-1');
		await press('{Enter}');
		await settle();
		const dark = (node: Element) =>
			getComputedStyle(node)
				.backgroundColor.match(/\d+/g)!
				.slice(0, 3)
				.every((v) => Number(v) < 80);
		expect(dark(g.editor()!)).toBe(true);
		expect(dark(g.tip()!)).toBe(true);
		document.documentElement.style.colorScheme = '';
	});

	it('has no animation', async () => {
		await emulate('prefers-reduced-motion', 'reduce');
		const g = await mount();
		await g.open(0, 'name');
		for (const node of g.root.querySelectorAll('*'))
			expect(getComputedStyle(node).animationName).toBe('none');
		expect(g.root.getAnimations({ subtree: true })).toEqual([]);
	});
});
