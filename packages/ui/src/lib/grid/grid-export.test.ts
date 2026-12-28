import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import { parseDelimited } from './data/delimited.js';
import { readXlsx } from './data/xlsx-read.js';
import { xlsxSheet } from './data/xlsx.js';
import type { GridExportApi } from './export/index.js';
import Export from './grid-export-test.svelte';
import Server from './grid-server-test.svelte';

type Order = { id: number; country: string; client: string; total: number };
type Handle = {
	items: Order[];
	grid: {
		mounted: boolean;
		exports: GridExportApi<Order>;
		setSort(sort: { column: string; direction: 'ascending' | 'descending' }): void;
		setHiddenColumns(ids: string[]): void;
		expansion: { collapse(key: string): void; list(): { key: string }[] };
		ranges: { select(ranges: unknown[]): void };
		setSelectedKeys(keys: number[]): void;
	};
};
const handle = () => (window as unknown as { exportTest: Handle }).exportTest;
const api = () => handle().grid.exports;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;

async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(1000, 700);
	render(Export, props);
	await vi.waitFor(() => expect(handle().grid.mounted).toBe(true));
	await frame();
}
/** The lines of the CSV of the grid, as lists of texts. */
async function csv(options: Parameters<GridExportApi<Order>['csv']>[0] = {}) {
	const blob = await api().csv({ download: false, ...options });
	return parseDelimited(await blob!.text(), ',');
}
async function sheets(options: Parameters<GridExportApi<Order>['xlsx']>[0] = {}) {
	const blob = await api().xlsx({ download: false, ...options });
	return (await readXlsx(blob!, { timeZone: 'utc' })).sheets;
}
/** The downloads that start, by the name of the file. */
function downloads() {
	const names: string[] = [];
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		names.push(this.download);
	});
	return names;
}

afterEach(() => vi.restoreAllMocks());

describe('Grid export', () => {
	it('writes the columns, the sort and the formats that the grid shows', async () => {
		await mount({ count: 3 });
		handle().grid.setSort({ column: 'total', direction: 'descending' });
		handle().grid.setHiddenColumns(['paid']);
		await frame();
		const lines = await csv();
		// No column of selection, no hidden column and no column without values.
		expect(lines[0]).toEqual(['Country', 'Client', 'Total', 'Share', 'Date']);
		// Values that another program can read: no symbol of money, and the short date of the locale.
		expect(lines[1]).toEqual(['Brazil', 'Ñandú & <Co>', '1020.5', '0.02', '3/3/2024']);
		expect((await csv({ values: 'shown' }))[1]).toEqual([
			'Brazil',
			'Ñandú & <Co>',
			'$1,020.50',
			'2%',
			'03/03/2024'
		]);
		expect((await csv({ dates: 'iso' }))[1][4]).toBe('2024-03-03');
		// A text that a spreadsheet can run as a formula is not one.
		expect(lines[2][1]).toBe("'=1+1");
		expect(lines).toHaveLength(5);
		expect(lines[4]).toEqual(['Total', '', '3031.5', '', '']);
		expect((await csv({ escapeFormulas: false }))[2][1]).toBe('=1+1');
	});

	it('writes the header groups, the pinned rows, the footer and the merged cells', async () => {
		await mount({ count: 4, full: true });
		const lines = await csv();
		expect(lines[0]).toEqual(['Country', 'Client', 'Money', '', 'Date', 'Paid']);
		expect(lines[1]).toEqual(['', '', 'Total', 'Share', '', '']);
		expect(lines[2].slice(0, 3)).toEqual(['Goal', 'Goal', '5']);
		expect(lines.at(-1)!.slice(0, 3)).toEqual(['', 'Footer', 'end']);

		const [sheet] = await sheets({ title: 'All orders' });
		expect(sheet.name).toBe('Orders');
		expect(sheet.rows[0][0]).toBe('All orders');
		expect(sheet.rows[1].slice(0, 3)).toEqual(['Country', 'Client', 'Money']);
		// Title, two rows of headers, the pinned row and then the data.
		expect(sheet.rows[4][2]).toBe(1000.5);
		expect(sheet.rows[4][3]).toBe(0);
		expect(sheet.rows[4][4]).toEqual(new Date(Date.UTC(2024, 2, 1)));
		expect(sheet.rows[4][5]).toBe('Yes');
		expect(sheet.formulas.size).toBe(0);
		// The title, the titles of one column, the group of columns and the two countries.
		expect(sheet.merges).toEqual(
			expect.arrayContaining(['A1:F1', 'A2:A3', 'B2:B3', 'C2:D2', 'A5:A6', 'A7:A8'])
		);
	});

	it('writes the groups with their totals, and leaves out the rows of closed groups', async () => {
		await mount({ count: 4, by: ['country'] });
		handle().grid.expansion.collapse(handle().grid.expansion.list()[1].key);
		await frame();
		const lines = await csv();
		expect(lines.map((line) => line[0])).toEqual([
			'Country',
			'Argentina (2)',
			'',
			'',
			'Brazil (2)',
			'Total'
		]);
		const total = lines[0].indexOf('Total');
		expect(lines[1][total]).toBe('2011');
		expect(lines[4][total]).toBe('2051');
		const [sheet] = await sheets();
		expect(sheet.rows[1][total]).toBe(2011);
		expect(sheet.rows[1][0]).toBe('Argentina (2)');
		// The raw data has all the rows and columns, without groups and formats.
		const raw = await csv({ data: 'raw' });
		expect(raw).toHaveLength(5);
		expect(raw[0]).toEqual(['Country', 'Client', 'Total', 'Share', 'Date', 'Paid']);
		expect(raw[3]).toEqual(['Brazil', 'Ñandú & <Co>', '1020.5', '0.02', '2024-03-03', 'true']);
	});

	it('writes only the selected rows or cells, and only the columns that you ask for', async () => {
		await mount({ count: 6 });
		handle().grid.setSelectedKeys([2, 5]);
		await frame();
		expect(await csv({ rows: 'selected', columns: ['total', 'client'] })).toEqual([
			['Total', 'Client'],
			['1010.5', "'=1+1"],
			['1040.5', 'Ada']
		]);
		handle().grid.ranges.select([
			{ anchor: { key: 3, column: 'client' }, focus: { key: 4, column: 'total' } }
		]);
		await frame();
		expect(await csv({ rows: 'range' })).toEqual([
			['Client', 'Total'],
			['Ñandú & <Co>', '1020.5'],
			['Stark "SA"', '1030.5']
		]);
	});

	it('lets hooks change cells and headers, and writes several sheets', async () => {
		await mount({
			count: 3,
			exportOptions: {
				header: ({ id, header }: { id: string; header: string }) =>
					id === 'client' ? 'Name' : header
			}
		});
		const list = await sheets({
			cell: (cell) => {
				if (cell.id === 'total' && cell.kind === 'row') return Number(cell.value) * 2;
			},
			style: (cell) => (cell.id === 'client' ? { bold: true, fill: '#FF0000' } : undefined),
			sheets: [
				{ name: 'All' },
				{ name: 'Short', columns: ['client'] },
				xlsxSheet([{ other: 1 }], { name: 'Other' })
			]
		});
		expect(list.map((s) => s.name)).toEqual(['All', 'Short', 'Other']);
		expect(list[0].rows[0].slice(0, 2)).toEqual(['Country', 'Name']);
		expect(list[0].rows[1][2]).toBe(2001);
		expect(list[1].rows.map((r) => r[0])).toEqual(['Name', 'Ada', '=1+1', 'Ñandú & <Co>']);
		expect(list[2].rows[1][0]).toBe(1);
	});

	it('makes a PDF', async () => {
		await mount({ count: 40, full: true });
		const blob = await api().pdf({ download: false, title: 'Orders' });
		expect(blob!.type).toBe('application/pdf');
		expect((await blob!.text()).startsWith('%PDF-')).toBe(true);
	});

	it('exports from the menu of a column, with the name of the grid', async () => {
		await mount({ count: 3 });
		const names = downloads();
		await userEvent.click(header('client'), { button: 'right' });
		await userEvent.click(page.getByRole('menuitem', { name: 'Export' }));
		await expect.element(page.getByRole('menuitem', { name: 'CSV' })).toBeVisible();
		expect(await axeViolations()).toBe('');
		await userEvent.click(page.getByRole('menuitem', { name: 'CSV' }));
		await vi.waitFor(() => expect(names).toEqual(['Orders.csv']));
		handle().grid.setSelectedKeys([1]);
		await frame();
		await userEvent.click(header('client'), { button: 'right' });
		await userEvent.click(page.getByRole('menuitem', { name: 'Export' }));
		await userEvent.click(page.getByRole('menuitem', { name: 'Selected rows' }));
		await userEvent.click(page.getByRole('menuitem', { name: 'Excel' }).last());
		await vi.waitFor(() => expect(names).toEqual(['Orders.csv', 'Orders.xlsx']));
	});

	it('shows the progress of a slow export, and the user can cancel it', async () => {
		await mount({ count: 3000 });
		const names = downloads();
		const slow = () => {
			const end = performance.now() + 0.2;
			while (performance.now() < end);
		};
		const done = vi.fn();
		const result = api().xlsx({ cell: slow, onProgress: done, fileName: 'a/b?' });
		const cancel = page.getByRole('button', { name: 'Cancel' });
		await expect.element(cancel).toBeVisible();
		await expect.element(page.getByRole('progressbar')).toBeInTheDocument();
		expect(await axeViolations()).toBe('');
		await userEvent.click(cancel);
		await expect(result).resolves.toBeNull();
		expect(document.querySelector('[data-grid-export]')).toBeNull();
		expect(done).toHaveBeenCalled();
		expect(names).toEqual([]);

		const abort = new AbortController();
		const second = api().csv({ cell: slow, signal: abort.signal });
		abort.abort();
		await expect(second).resolves.toBeNull();
		await api().csv({ fileName: 'a/b?' });
		expect(names).toEqual(['a-b-.csv']);
	});

	it('asks the server for all the rows of the query', async () => {
		await page.viewport(1000, 700);
		render(Server, { count: 2500, exports: true });
		await vi.waitFor(() =>
			expect((window as unknown as { serverTest: Handle }).serverTest.grid.mounted).toBe(true)
		);
		const server = (window as unknown as { serverTest: Handle }).serverTest;
		const blob = await server.grid.exports.csv({ download: false });
		const lines = parseDelimited(await blob!.text(), ',');
		expect(lines).toHaveLength(2501);
		expect(lines[2500][0]).toBe('Order 2500');
	});
});
