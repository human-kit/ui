// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import { sparklineCell } from '../chart/sparkline/index.js';
import { createFormulas } from './formula/index.js';
import { headerGroups } from './header-groups/index.js';
import { Grid } from './index.js';
import { menus } from './menu/index.js';
import { pagination } from './pagination/index.js';
import { rowPinning } from './pin-rows/index.js';
import { pivoting } from './pivot/index.js';
import { rowNumbers } from './row-numbers/index.js';
import { rowSpanning } from './row-span/index.js';
import { multiSort } from './sort/index.js';
import { tree } from './tree/index.js';

const items = Array.from({ length: 30 }, (_, i) => ({
	id: i + 1,
	name: `Item ${i + 1}`,
	kind: i < 3 ? 'A' : 'B',
	sales: [1, 2, 3]
}));
const name = { accessorKey: 'name', header: 'Name' };
const html = (props: object) =>
	render(
		Grid as never,
		{ props: { items, 'aria-label': 'Test', columns: [name], ...props } } as never
	).body;
const texts = (body: string) =>
	[...body.matchAll(/data-column="name"[^>]*>([^<]*)/g)].map((match) => match[1]).slice(1);

describe('The HTML of the server looks as the grid', () => {
	it('has the rows that the height of the grid shows', () => {
		expect(texts(html({ style: 'height: 160px' }))).toHaveLength(5);
		expect(texts(html({}))).toHaveLength(30);
	});

	it('has the drawing of a cell, and not its data', () => {
		const body = html({
			columns: [name, { accessorKey: 'sales', cell: sparklineCell() }]
		});
		expect(body).toMatch(/<svg[^>]*role="img"[^>]*><path[^>]* d="M/);
		expect(body).not.toContain('1,2,3');
		const own = { accessorKey: 'sales', cell: () => ({ update() {} }) };
		expect(html({ columns: [own] })).not.toContain('1,2,3');
	});

	it('has the rows of the page', () => {
		const body = html({ pagination, page: 2, pageSize: 4 });
		expect(texts(body)).toEqual(['Item 5', 'Item 6', 'Item 7', 'Item 8']);
		expect(html({ pagination, page: 2, pageSize: 4, columns: [rowNumbers(), name] })).toMatch(
			/data-column="#"[^>]*>5</
		);
	});

	it('sorts by all the keys, with their order in the titles', () => {
		const body = html({
			sorting: multiSort,
			columns: [name, { accessorKey: 'kind', header: 'Kind' }],
			sortDescriptors: [
				{ column: 'kind', direction: 'ascending' },
				{ column: 'name', direction: 'descending' }
			]
		});
		expect(texts(body).slice(0, 4)).toEqual(['Item 3', 'Item 2', 'Item 1', 'Item 30']);
		expect(body).toMatch(/Kind<span class="hkg-a">1</);
		expect(body).toMatch(/Name<span class="hkg-a" data-down>2</);
	});

	it('has the footer and the pinned rows', () => {
		const body = html({
			rowPinning,
			pinnedTopRows: [{ id: 0, name: 'First' }],
			footer: [{ name: 'Total' }]
		});
		expect(body).toMatch(/data-grid-pinned-row="top"[^]*First/);
		expect(body).toMatch(/hkg-first-foot[^]*Total/);
	});

	it('has the titles of the groups of columns', () => {
		const body = html({
			headerGroups,
			columnGroups: [{ id: 'g', header: 'Group', columns: ['name', 'kind'] }],
			columns: [name, { accessorKey: 'kind' }, { accessorKey: 'id' }]
		});
		expect(body.match(/hkg-g"[^>]*>Group</g)).toHaveLength(1);
	});

	it('has the expanders and the levels of a tree', () => {
		const body = html({
			tree,
			parentKey: 'parent',
			items: [
				{ id: 1, name: 'src' },
				{ id: 2, name: 'lib', parent: 1 }
			],
			expanded: true
		});
		expect(body).toMatch(/<span class="hkg-m" data-open[^>]*><\/span>src/);
		expect(body).toMatch(/aria-level="2"[^]*lib/);
	});

	it('shows one time the value of cells that join', () => {
		const body = html({
			rowSpanning,
			columns: [{ accessorKey: 'kind', header: 'Kind', rowSpan: true }]
		});
		expect(body.match(/>A</g)).toHaveLength(1);
	});

	it('has the place of the button of a menu', () => {
		expect(html({ menus })).toContain('<span class="hkg-b" data-menu></span>');
	});

	it('does not show the source of a pivot, nor a formula with no value', () => {
		const pivot = { rows: ['kind'], columns: [], values: [{ field: 'id', fn: 'sum' }] };
		expect(html({ pivoting, pivot })).not.toContain('Item 1');
		const formulas = createFormulas(items, {
			columns: ['id', 'name'],
			formulas: { name: '=[id]' }
		} as never);
		expect(texts(html({ formulas }))[0]).toBe('');
	});
});
