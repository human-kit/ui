import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Fixed from './grid-fixed-test.svelte';
import Wide from './grid-fixed-wide-test.svelte';

type Handle = { setGoal(sales: number): void; clear(): void };
const handle = () => (window as unknown as { fixedTest: Handle }).fixedTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	await frame();
};
const grid = () => document.querySelector<HTMLElement>('[data-grid]')!;
const pinned = (part: string) => [
	...document.querySelectorAll<HTMLElement>(`[data-grid-pinned-row="${part}"]`)
];
const bodyRows = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body] [role=row]')].sort(
		(a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y
	);
const cellAt = (row: number, column: string) =>
	bodyRows()[row].querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const focused = () => {
	const cell = document.activeElement as HTMLElement;
	const row = cell.parentElement!;
	return [
		cell.dataset.pinnedCell ?? cell.dataset.column,
		row.dataset.gridPinnedRow ?? row.getAttribute('aria-rowindex')
	];
};
async function mount() {
	await page.viewport(900, 700);
	render(Fixed);
	await settle();
}

describe('Grid pinned rows', () => {
	it('keeps rows at the top and at the bottom while the rows scroll', async () => {
		await mount();
		const [top] = pinned('top'),
			[bottom] = pinned('bottom');
		const before = [top.getBoundingClientRect().y, bottom.getBoundingClientRect().y];
		grid().scrollTop = 2000;
		await settle();
		expect([top.getBoundingClientRect().y, bottom.getBoundingClientRect().y]).toEqual(before);
		expect(bottom.getBoundingClientRect().bottom).toBeCloseTo(
			grid().getBoundingClientRect().bottom,
			0
		);
		expect(top.textContent).toContain('Goal');
		// A pinned row has no number.
		expect(top.querySelector('[data-pinned-cell="#"]')!.textContent).toBe('');
		expect(grid().getAttribute('aria-rowcount')).toBe('204');
		expect(top.getAttribute('aria-rowindex')).toBe('3');
		expect(bottom.getAttribute('aria-rowindex')).toBe('204');
		expect(await axeViolations()).toBe('');
	});

	it('has the cells of the columns that a horizontal scroll brings, between pinned columns', async () => {
		await page.viewport(900, 700);
		render(Wide);
		await settle();
		grid().scrollLeft = 2000;
		await settle();
		const header = document.querySelector<HTMLElement>('[role=columnheader][data-column="m21"]')!;
		for (const part of ['top', 'bottom']) {
			const cell = pinned(part)[0].querySelector<HTMLElement>('[data-pinned-cell="m21"]')!;
			expect(cell.textContent).toBe('Goal 21');
			expect(cell.getBoundingClientRect().x).toBeCloseTo(header.getBoundingClientRect().x, 0);
		}
	});

	it('takes new rows from the props', async () => {
		await mount();
		handle().setGoal(250);
		await settle();
		expect(pinned('top')[0].textContent).toContain('250');
		handle().clear();
		await settle();
		expect(pinned('top')).toHaveLength(0);
		expect(grid().getAttribute('aria-rowcount')).toBe('203');
	});

	it('takes the focus with the arrows, between the header and the rows', async () => {
		await mount();
		document.querySelector<HTMLElement>('[role=columnheader][data-column="name"]')!.focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focused()).toEqual(['name', 'top']);
		await userEvent.keyboard('{ArrowRight}');
		expect(focused()).toEqual(['sales', 'top']);
		await userEvent.keyboard('{ArrowDown}');
		await settle();
		expect(focused()).toEqual(['sales', '4']);
		await userEvent.keyboard('{ArrowUp}');
		expect(focused()).toEqual(['sales', 'top']);
		await userEvent.keyboard('{ArrowUp}');
		await settle();
		expect(focused()).toEqual(['sales', '2']);
	});
});

describe('Grid row span', () => {
	it('gives one cell to the rows with the same value, also after a scroll', async () => {
		await mount();
		const lead = cellAt(0, 'country');
		expect(lead.getAttribute('aria-rowspan')).toBe('4');
		expect(lead.getBoundingClientRect().height).toBeCloseTo(120, 0);
		expect(cellAt(1, 'country').getAttribute('aria-hidden')).toBe('true');
		expect(cellAt(4, 'country').textContent).toBe('Peru');
		grid().scrollTop = 1500;
		await settle();
		const leads = [...document.querySelectorAll<HTMLElement>('[data-grid-rowspan]')];
		expect(leads.length).toBeGreaterThan(1);
		// `aria-rowspan` is the whole run. The box ends at the last row that is on the page.
		for (const cell of leads) {
			const rows = Number(cell.getAttribute('aria-rowspan'));
			expect(rows).toBeLessThanOrEqual(4);
			expect(cell.getBoundingClientRect().height).toBeLessThanOrEqual(rows * 30);
		}
	});

	it('goes past the cell with the down arrow, and to the cell from the side', async () => {
		await mount();
		await userEvent.click(cellAt(0, 'country'));
		await userEvent.keyboard('{ArrowDown}');
		await settle();
		expect(focused()).toEqual(['country', '8']);
		await userEvent.keyboard('{ArrowUp}');
		await settle();
		expect(focused()).toEqual(['country', '4']);
		await userEvent.click(cellAt(2, 'name'));
		await userEvent.keyboard('{ArrowLeft}');
		await settle();
		expect(focused()).toEqual(['country', '4']);
	});
});
