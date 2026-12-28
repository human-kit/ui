import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import type { GridApi } from './index.js';
import Details from './grid-detail-test.svelte';

type Row = { id: number; client: string; country: string; lines: number };
type Handle = { grid: GridApi<Row>; keys: Set<number>; setKeys(keys: number[]): void };
const handle = () => (window as unknown as { detailed: () => Handle }).detailed();
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const wait = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const settle = async () => {
	await wait();
	await frame();
	await wait();
};
const grid = () => document.querySelector<HTMLElement>('.hkg')!;
const row = (key: number) =>
	grid().querySelector<HTMLElement>(`[data-grid-body] > [role="row"][data-key="${key}"]`)!;
const cell = (key: number, column: string) =>
	row(key).querySelector<HTMLElement>(`[data-column="${column}"]`)!;
const below = (key: number) =>
	grid().querySelector<HTMLElement>(`[data-grid-body] > [role="row"][data-key="hkg:d:${key}"]`)!;
const toggle = (key: number) => row(key).querySelector<HTMLElement>('.hkg-dt')!;
const note = (key: number) =>
	document.querySelector<HTMLInputElement>(`input[aria-label="Note ${key}"]`)!;
const focused = () => document.activeElement as HTMLElement;
const press = (keys: string) => userEvent.keyboard(keys);

async function mount(props: Record<string, unknown> = {}) {
	const log: unknown[] = [];
	const screen = render(Details, { log, ...props } as never);
	await settle();
	return { log, screen };
}

describe('Grid detail', () => {
	it('opens a detail below its row, with the height of its content', async () => {
		const { log } = await mount();
		const top = row(2).getBoundingClientRect().top;
		await userEvent.click(toggle(2));
		await settle();
		expect(row(2).getBoundingClientRect().top).toBe(top);
		expect(row(2).getAttribute('aria-expanded')).toBe('true');
		expect(toggle(2).getAttribute('aria-label')).toBe('Hide details of Client 2');
		const content = below(2).querySelector<HTMLElement>('.hkg-detail-content')!;
		expect(content.textContent).toContain('Line 3 of Client 2');
		expect(below(2).getBoundingClientRect().height).toBe(content.offsetHeight);
		expect(row(3).getBoundingClientRect().top).toBeCloseTo(
			below(2).getBoundingClientRect().bottom,
			0
		);
		expect(log).toEqual([[2]]);
		expect([...handle().keys]).toEqual([2]);
		await userEvent.click(toggle(2));
		await settle();
		expect(below(2)).toBeNull();
		expect(row(3).getBoundingClientRect().height).toBe(32);
		expect(row(3).getBoundingClientRect().top).toBeCloseTo(
			row(2).getBoundingClientRect().bottom,
			0
		);
	});

	it('has no expander for a row without a detail', async () => {
		await mount();
		expect(row(1).querySelector('.hkg-dt')).toBeNull();
		expect(row(1).hasAttribute('aria-expanded')).toBe(false);
		expect(handle().grid.details!.open(1)).toBe(false);
	});

	it('opens, goes in and closes with the keyboard', async () => {
		await mount();
		handle().grid.focusRow(2, 'client' as never);
		await settle();
		await press('{ArrowRight}');
		await settle();
		expect(below(2)).not.toBeNull();
		await press('{ArrowDown}');
		expect(focused().closest('[role="row"]')).toBe(below(2));
		expect(focused().getAttribute('aria-label')).toBe('Details of Client 2');
		await press('{Enter}');
		expect(focused()).toBe(note(2));
		// The keys of the content stay in the content.
		await press('hi{ArrowLeft}{ArrowDown}x');
		expect(note(2).value).toBe('hix');
		expect(focused()).toBe(note(2));
		await press('{Escape}');
		await settle();
		handle().grid.focusRow(2, 'client' as never);
		await settle();
		await press('{ArrowLeft}');
		await settle();
		expect(below(2)).toBeNull();
		expect(focused()).toBe(cell(2, 'client'));
	});

	it('gives the focus back to the row when the content closes itself', async () => {
		await mount({ open: [2] });
		await userEvent.click(below(2).querySelector('button')!);
		await settle();
		expect(below(2)).toBeNull();
		expect(row(2).contains(focused())).toBe(true);
	});

	it('keeps a nested grid apart: its keys and its copy are its own', async () => {
		await mount({ open: [0] });
		const inner = document.querySelector<HTMLElement>('[role="grid"][aria-label="Lines"]')!;
		const item = (key: number) =>
			inner.querySelector<HTMLElement>(`[role="row"][data-key="${key}"] [data-column="item"]`)!;
		await userEvent.click(item(1));
		await settle();
		expect(focused()).toBe(item(1));
		await press('{ArrowDown}');
		expect(focused()).toBe(item(2));
		await press('{ArrowUp}{ArrowUp}{ArrowUp}');
		expect(inner.contains(focused())).toBe(true);
		// One tab stop for each grid.
		expect(grid().querySelectorAll('[data-grid-body] > [role="row"] > [tabindex="0"]').length).toBe(
			1
		);
		expect(await axeViolations()).toBe('');
	});

	it('keeps the content of the row with the focus, and drops the others', async () => {
		await mount({ open: [2] });
		note(2).value = 'kept';
		grid().scrollTop = 4000;
		await settle();
		expect(note(2)).toBeNull();
		grid().scrollTop = 0;
		await settle();
		expect(note(2).value).toBe('');
		await userEvent.fill(note(2), 'focus');
		grid().scrollTop = 4000;
		await settle();
		grid().scrollTop = 0;
		await settle();
		expect(note(2).value).toBe('focus');
	});

	it('keeps each open detail alive with detailKeepAlive', async () => {
		await mount({ open: [2], keep: true });
		note(2).value = 'kept';
		grid().scrollTop = 4000;
		await settle();
		grid().scrollTop = 0;
		await settle();
		expect(note(2).value).toBe('kept');
	});

	it('takes a fixed height', async () => {
		await mount({ open: [2], fixed: 150 });
		expect(below(2).getBoundingClientRect().height).toBe(150);
	});

	it('follows the bound keys', async () => {
		const { log } = await mount();
		handle().setKeys([0, 2]);
		await settle();
		expect(below(0)).not.toBeNull();
		expect(below(2)).not.toBeNull();
		expect(log).toEqual([]);
		handle().grid.details!.closeAll();
		await settle();
		expect(below(0)).toBeNull();
		expect(log).toEqual([[]]);
		expect([...handle().keys]).toEqual([]);
	});

	it('works with rows of auto height', async () => {
		await mount({ rowHeight: 'auto', open: [2] });
		const content = below(2).querySelector<HTMLElement>('.hkg-detail-content')!;
		expect(below(2).getBoundingClientRect().height).toBeGreaterThanOrEqual(content.offsetHeight);
		expect(row(3).getBoundingClientRect().top).toBeCloseTo(
			below(2).getBoundingClientRect().bottom,
			0
		);
	});

	it('works inside groups', async () => {
		await mount({ groups: true, open: [2] });
		expect(below(2)).not.toBeNull();
		await userEvent.click(grid().querySelector<HTMLElement>('[data-group] .hkg-tg')!);
		await settle();
		expect(below(2)).toBeNull();
	});
});
