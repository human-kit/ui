import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Harness from './grid-spans-test.svelte';

type Spans = {
	grid: {
		ranges: import('./core.js').GridRangeApi;
		exports: import('./export/index.js').GridExportApi;
	};
	lines: { qty: number }[];
	swap(): void;
};
const handle = () => (globalThis as unknown as { spansTest: Spans }).spansTest;
const cell = (key: number, column: string) =>
	document.querySelector<HTMLElement>(
		`[data-grid-body] [role=row][data-key="${key}"] [data-column="${column}"]`
	)!;

describe('Grid column spans', () => {
	it('copies, pastes and counts only the cells that show', async () => {
		render(Harness);
		await vi.waitFor(() => expect(cell(1, 'note')).toBeTruthy());
		const { grid } = handle();
		grid.ranges.select([{ anchor: { key: 1, column: 'note' }, focus: { key: 2, column: 'qty' } }]);
		expect(grid.ranges.copy()).toBe('long\t\r\nok\t3');
		await vi.waitFor(() => expect(grid.ranges.summary?.count).toBe(3));
		grid.ranges.select([{ anchor: { key: 1, column: 'qty' }, focus: { key: 2, column: 'qty' } }]);
		const change = await grid.ranges.paste('9\n9');
		expect(change.changed).toBe(1);
		expect(handle().lines.map((l) => l.qty)).toEqual([1, 9]);
	});

	it('exports merged cells with no value under them', async () => {
		render(Harness);
		await vi.waitFor(() => expect(cell(1, 'note')).toBeTruthy());
		const csv = await (await handle().grid.exports.csv({ download: false, bom: false }))!.text();
		expect(csv.trim().split('\r\n').slice(1)).toEqual(['long,,2', 'ok,3,4']);
	});
});

describe('Grid row heights', () => {
	it('gives each row its height, also after the data changes, and keeps the text in the middle', async () => {
		render(Harness);
		await vi.waitFor(() => expect(cell(1, 'note')).toBeTruthy());
		const height = (key: number) => cell(key, 'note').parentElement!.offsetHeight;
		expect([height(1), height(2)]).toEqual([60, 32]);
		expect(getComputedStyle(cell(1, 'note')).alignContent).toContain('center');
		handle().swap();
		await vi.waitFor(() => expect([height(1), height(2)]).toEqual([32, 60]));
		await userEvent.click(cell(2, 'note'));
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(cell(1, 'note'));
	});
});
