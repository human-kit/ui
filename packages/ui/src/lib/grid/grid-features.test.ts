import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import type { GridApi } from './index.js';
import Features from './grid-features-test.svelte';

type Handle = {
	grid: GridApi;
	hot(n: number): void;
	total(n: number): void;
	rename(i: number, name: string): void;
};
const handle = () => (window as unknown as { features: Handle }).features;
const root = () => document.querySelector<HTMLElement>('[data-grid]')!;
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-grid-body] > [role="row"]')];
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const index = (row: HTMLElement) => Number(row.getAttribute('aria-rowindex')) - 2;

/** Every pixel row of the body shows a grid row, no two rows overlap, and each row shows its own data. */
function problems() {
	const box = root().getBoundingClientRect();
	const top = document.querySelector('[data-grid-header]')!.getBoundingClientRect().bottom;
	const bottom =
		document.querySelector('[data-grid-footer]')?.getBoundingClientRect().top ?? box.bottom;
	const list = rows()
		.map((row) => ({ row, rect: row.getBoundingClientRect() }))
		.filter(({ rect }) => rect.bottom > top && rect.top < bottom);
	const found: string[] = [];
	let edge = top;
	for (const { row, rect } of list) {
		if (rect.top > edge + 0.6) found.push(`gap of ${rect.top - edge} before ${index(row)}`);
		if (edge !== top && rect.top < edge - 0.6)
			found.push(`overlap of ${edge - rect.top} at ${index(row)}`);
		edge = rect.bottom;
		if (!row.textContent!.includes(`Row ${handle().grid.keyAt(index(row))}`))
			found.push(`wrong data at ${index(row)}`);
	}
	if (edge < bottom - 0.6) found.push(`gap of ${bottom - edge} at the end`);
	return found;
}

describe('Grid with rows that grow with their content', () => {
	const auto = { rowHeight: 'auto' as const, estimatedRowHeight: 40 };

	it('gives each row the height of its tallest cell', async () => {
		render(Features, { options: auto });
		await frame();
		const heights = new Set(rows().map((row) => Math.round(row.offsetHeight)));
		expect(heights.size).toBeGreaterThan(2);
		for (const row of rows()) {
			const range = document.createRange();
			range.selectNodeContents(row.querySelector('[data-column="note"]')!);
			expect(range.getBoundingClientRect().height).toBeLessThanOrEqual(row.offsetHeight);
		}
		expect(problems()).toEqual([]);
	});

	it('shows no gap and no overlap while it scrolls down, up and far', async () => {
		render(Features, { options: auto });
		for (const step of [
			40, 90, 300, 1500, 9000, 12000, -30, -200, -200, -200, -6000, -35, -35, 20000, -400, -99999,
			60
		]) {
			root().scrollTop += step;
			await frame();
			expect(problems()).toEqual([]);
		}
	});

	it('keeps the visible rows where they are when rows above them get a new height', async () => {
		render(Features, { options: auto });
		root().scrollTop = 8000;
		await frame();
		for (let k = 0; k < 12; k++) {
			const seen = new Map(rows().map((row) => [index(row), row.getBoundingClientRect().top]));
			root().scrollTop -= 50;
			await frame();
			const moved = rows()
				.filter((row) => seen.has(index(row)))
				.map((row) => row.getBoundingClientRect().top - seen.get(index(row))!);
			expect(moved.length).toBeGreaterThan(0);
			for (const delta of moved) expect(Math.abs(delta - 50)).toBeLessThan(1.1);
		}
		// When the scroll stops, the scrollbar goes back in line and nothing moves.
		const before = rows().map((row) => row.getBoundingClientRect().top);
		await new Promise((r) => setTimeout(r, 350));
		rows().forEach((row, i) =>
			expect(Math.abs(row.getBoundingClientRect().top - before[i])).toBeLessThan(1.1)
		);
	});

	it('reaches the last row with the keyboard and shows all of it', async () => {
		render(Features, { options: auto });
		document.querySelector<HTMLElement>('[data-grid-body] [role="rowheader"]')!.focus();
		await userEvent.keyboard('{Control>}{End}{/Control}');
		await frame();
		const row = document.activeElement!.closest<HTMLElement>('[role="row"]')!;
		expect(index(row)).toBe(499);
		expect(row.getBoundingClientRect().bottom).toBeLessThanOrEqual(
			document.querySelector('[data-grid-footer]')!.getBoundingClientRect().top + 1
		);
		expect(problems()).toEqual([]);
		for (let k = 0; k < 15; k++) await userEvent.keyboard('{ArrowUp}');
		expect(problems()).toEqual([]);
	});

	it('measures again after a column gets a new width and after a sort', async () => {
		render(Features, { options: auto });
		await frame();
		const before = rows()[1].offsetHeight;
		handle().grid.setColumnWidth('note', 130);
		await frame();
		expect(rows()[1].offsetHeight).toBeGreaterThan(before);
		expect(problems()).toEqual([]);
		handle().grid.setSort({ column: 'note', direction: 'descending' });
		await frame();
		expect(problems()).toEqual([]);
	});
});

describe('Grid content from the application', () => {
	it('shows a snippet in the foot and keeps it reactive', async () => {
		render(Features);
		await expect
			.poll(() => document.querySelector('[data-grid-footer] [data-testid="sum"]')?.textContent)
			.toBe('10 total');
		handle().total(25);
		await expect
			.poll(() => document.querySelector('[data-testid="sum"]')?.textContent)
			.toBe('25 total');
	});

	it('shows the application checkbox and gives it the three states', async () => {
		render(Features);
		await expect
			.poll(() => document.querySelector('[data-testid="head-mark"]')?.textContent)
			.toBe('no');
		await userEvent.click(
			document.querySelector<HTMLElement>('[data-grid-body] [data-grid-checkbox]')!
		);
		await expect
			.poll(() => document.querySelector('[data-testid="mark"]')?.textContent)
			.toBe('yes');
		await expect
			.poll(() => document.querySelector('[data-testid="head-mark"]')?.textContent)
			.toBe('some');
		expect(
			document.querySelector('[data-grid-header] [role="checkbox"]')?.getAttribute('aria-checked')
		).toBe('mixed');
	});

	it('paints the rows again when state that a row function reads changes', async () => {
		render(Features);
		await frame();
		handle().hot(3);
		await expect
			.poll(() => document.querySelector('[data-hot]')?.getAttribute('aria-rowindex'))
			.toBe('5');
	});

	it('shows a change that the application makes in an item', async () => {
		render(Features, { options: { columns: [{ id: 'name', header: 'Name', rowHeader: true }] } });
		await frame();
		handle().rename(2, 'Changed');
		await expect.poll(() => rows()[2].textContent).toBe('Changed');
	});

	it('uses the language of the locale provider', async () => {
		render(Features, { locale: 'es-AR' });
		await expect
			.poll(() =>
				document.querySelector('[data-grid-header] [role="checkbox"]')?.getAttribute('aria-label')
			)
			.toBe('Seleccionar todas las filas');
	});

	it('disables rows with a function', async () => {
		render(Features, { options: { isRowDisabled: (r) => r.id === 1 } });
		await expect.poll(() => rows()[1].getAttribute('aria-disabled')).toBe('true');
		handle().grid.selectAll();
		expect(handle().grid.selection.has(1)).toBe(false);
		expect(handle().grid.selection.size).toBe(499);
	});
});

describe('Grid cells that cover more than one column', () => {
	const options = {
		columns: [
			{
				id: 'name',
				header: 'Name',
				rowHeader: true,
				width: 100,
				colSpan: (r: { parts: number }) => r.parts
			},
			{ id: 'note', header: 'Note', width: 100 },
			{ id: 'amount', header: 'Amount', width: 100 },
			{ id: 'parts', header: 'Parts', width: 100 }
		]
	};
	const cell = (row: number, column: string) =>
		rows()[row].querySelector<HTMLElement>(`[data-column="${column}"]`)!;

	it('gives the cell the width of its columns and hides the covered cells', async () => {
		render(Features, { options });
		await frame();
		expect(cell(0, 'name').getAttribute('aria-colspan')).toBe('3');
		expect(cell(0, 'name').offsetWidth).toBe(300);
		expect(cell(0, 'note').hidden).toBe(true);
		expect(cell(1, 'name').hasAttribute('aria-colspan')).toBe(false);
		expect(cell(1, 'name').offsetWidth).toBe(100);
		expect(cell(1, 'note').hidden).toBe(false);
	});

	it('moves the focus over the covered cells', async () => {
		render(Features, { options });
		await frame();
		cell(0, 'name').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect((document.activeElement as HTMLElement).dataset.column).toBe('parts');
		await userEvent.keyboard('{ArrowLeft}');
		expect((document.activeElement as HTMLElement).dataset.column).toBe('name');
		cell(1, 'note').focus();
		await userEvent.keyboard('{ArrowUp}');
		expect((document.activeElement as HTMLElement).dataset.column).toBe('name');
	});

	it('gives a recycled row its own spans', async () => {
		render(Features, { options });
		root().scrollTop = 32 * 201;
		await frame();
		for (const row of rows())
			expect(row.querySelector<HTMLElement>('[data-column="note"]')!.hidden).toBe(
				index(row) % 5 === 0
			);
	});
});
