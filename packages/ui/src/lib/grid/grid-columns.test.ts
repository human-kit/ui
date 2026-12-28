import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import type { GridApi, Source } from './index.js';
import { arraySource, createGrid, defineColumns, gridFor } from './index.js';
import { renderToString } from './ssr.js';
import Columns from './grid-columns-test.svelte';
import Kinds from './grid-kinds-test.svelte';

type Order = { id: number; client: string; total: number; note: string };
const handle = () => (window as unknown as { columns: () => GridApi<Order> }).columns();
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const cells = (column: string) =>
	[...document.querySelectorAll<HTMLElement>(`[data-grid-body] [data-column="${column}"]`)].map(
		(c) => c.textContent!.trim()
	);
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;

describe('Grid columns with `accessorKey` and snippets', () => {
	it('uses the field as the id of the column', async () => {
		render(Columns);
		await frame();
		expect(cells('client')).toEqual(['Ada', 'Grace']);
		expect(handle().columns.map((c) => c.id)).toEqual(['client', 'total', 'note']);
		await userEvent.click(header('client').querySelector('button')!);
		await userEvent.click(header('client').querySelector('button')!);
		await frame();
		expect(handle().sort).toEqual({ column: 'client', direction: 'descending' });
		expect(cells('client')).toEqual(['Grace', 'Ada']);
	});

	it('shows the snippets of the grid as the content of their columns', async () => {
		render(Columns);
		await frame();
		// `cell_total` wins over the `renderCell` of the column, and a snippet as a prop is the same.
		expect(cells('total')).toEqual(['total 30 Ada', 'total 10 Grace']);
		expect(cells('note')).toEqual(['note a', 'note b']);
		expect(header('client').querySelector('button [data-testid="head"]')!.textContent).toBe(
			'client Client'
		);
		// A column without a snippet of the grid keeps its own `renderHeader`.
		expect(header('total').textContent!.trim()).toBe('own');
	});

	it('gives the snippets to no attribute and to no option of the grid', async () => {
		render(Columns);
		await frame();
		const names = [...document.querySelectorAll('*')].flatMap((e) => e.getAttributeNames());
		expect(names.filter((n) => /^(cell|header)_/.test(n))).toEqual([]);
		expect(Object.keys(handle().options).filter((n) => /^(cell|header)_/.test(n))).toEqual([]);
	});

	it('keeps the content of the cells when a different prop changes', async () => {
		render(Columns);
		await frame();
		const before = document.querySelector('[data-testid="total"]');
		await userEvent.click(page.getByRole('button', { name: 'Taller rows' }));
		await frame();
		expect(handle().options.rowHeight).toBe(40);
		expect(document.querySelector('[data-testid="total"]')).toBe(before);
	});

	it('warns one time about a column that shows nothing and a snippet without a column', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const view = render(Columns);
		await frame();
		expect(warn).not.toHaveBeenCalled();
		await view.rerender({ extra: true });
		await frame();
		await view.rerender({ extra: false });
		await view.rerender({ extra: true });
		await frame();
		expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([
			'[Grid]: "cell_nobody" has no column with the id "nobody".',
			'[Grid]: The column "nothing" shows nothing: it has no "accessorKey", "accessor" or content.'
		]);
		warn.mockRestore();
	});
});

describe('Grid columns in the core', () => {
	const items = [{ id: 1, total: 3 }];

	it('does not call `format` for a row that did not load', () => {
		const format = vi.fn((value: unknown) => String(value));
		const source: Source<{ id: number; total: number }> = {
			length: 3,
			key: (i) => i,
			row: (i) => (i === 1 ? undefined : { id: i, total: i }),
			value: (i) => (i === 1 ? undefined : i)
		};
		const host = document.createElement('div');
		host.style.cssText = 'height:200px';
		document.body.append(host);
		const columns = [{ accessorKey: 'total', format }];
		const grid = createGrid(host, { data: source, columns });
		renderToString({ data: source, columns });
		expect(format.mock.calls.map((c) => c[0])).not.toContain(undefined);
		grid.destroy();
		host.remove();
	});

	it('does not call `colSpan` for a section row', () => {
		type Line = { id: number; total?: number; title?: string };
		const colSpan = vi.fn((line: Line) => (line.total ? 1 : 2));
		const data: Line[] = [
			{ id: 1, title: 'Group' },
			{ id: 2, total: 2 }
		];
		const host = document.createElement('div');
		host.style.cssText = 'height:200px';
		document.body.append(host);
		const grid = createGrid(host, {
			data: arraySource(data),
			columns: [{ accessorKey: 'total', colSpan }],
			isSection: (line) => 'title' in line
		});
		expect(colSpan.mock.calls.map((c) => c[0].id)).not.toContain(1);
		grid.destroy();
		host.remove();
	});

	it('keeps `gridFor` and `defineColumns` without an effect', () => {
		const read = vi.fn(() => items);
		expect(gridFor(items).mounted).toBe(false);
		expect(gridFor(read).mounted).toBe(false);
		expect(read).not.toHaveBeenCalled();
		const columns = [{ accessorKey: 'total' as const }];
		expect(defineColumns(items, columns)).toBe(columns);
	});
});

describe('Grid columns with the ids `t` and `s`', () => {
	const cell = (column: string) =>
		document.querySelector<HTMLElement>(`[data-grid-body] [data-column="${column}"]`)!;

	it('draws the content of a renderer in the cells and in the header', async () => {
		const host = document.body.appendChild(document.createElement('div'));
		host.style.cssText = 'width:300px;height:200px';
		const content = (label: string) => (el: HTMLElement) => {
			el.append(label);
			return { update: () => {} };
		};
		const made = createGrid(host, {
			data: [{ t: 'a', s: 'b' }],
			label: 'Kinds',
			columns: [
				{ id: 't', accessorKey: 't', cell: content('own t'), headerCell: content('head t') },
				{ id: 's', accessorKey: 's', cell: content('own s'), headerCell: content('head s') }
			]
		});
		await frame();
		expect([cells('t'), cells('s')]).toEqual([['own t'], ['own s']]);
		expect([header('t').textContent, header('s').textContent]).toEqual(['head t', 'head s']);
		// Not the checkbox of a selection column.
		expect(cell('s').querySelector('[role=checkbox]')).toBeNull();
		made.destroy();
		host.remove();
	});

	it('draws the snippets of `<Grid>` and the renderers of its columns', async () => {
		render(Kinds);
		await frame();
		expect([cells('t'), cells('s')]).toEqual([['snippet Ada'], ['snippet Grace']]);
		expect([header('t').textContent!.trim(), header('s').textContent!.trim()]).toEqual([
			'head t',
			'head s'
		]);
		expect(cell('sales').querySelector('svg[data-sparkline=line]')).toBeTruthy();
		expect(cell('again').querySelector('svg[data-sparkline=area]')).toBeTruthy();
		// The content of `<Grid>` wins over the renderer.
		expect(cells('won')).toEqual(['component']);
	});
});
