import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import { axeViolations } from '../test-utils/axe.js';
import Arrange from './grid-arrange-test.svelte';

type Handle = { order: string[]; pins: Record<string, string | null>; collapsed: string[] };
const handle = () => (window as unknown as { arrangeTest: Handle }).arrangeTest;
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const settle = async () => {
	await new Promise((r) => setTimeout(r, 60));
	await frame();
};
const header = (column: string) =>
	document.querySelector<HTMLElement>(`[data-grid-header] [data-column="${column}"]`)!;
const group = (id: string) => document.querySelector<HTMLElement>(`[data-grid-colgroup="${id}"]`)!;
const columns = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-header] [data-column]')]
		.sort((a, b) => a.getBoundingClientRect().x - b.getBoundingClientRect().x)
		.map((c) => c.dataset.column);
const said = () =>
	[...document.querySelectorAll('[role=status]')].map((e) => e.textContent).join('');
/** A drag with pointer events at points of the page, as the grid gets them from a mouse. */
async function drag(from: HTMLElement, to: { x: number; y: number }) {
	const box = from.getBoundingClientRect();
	const start = { x: box.x + 20, y: box.y + box.height / 2 };
	const event = (type: string, point: { x: number; y: number }, target: EventTarget) =>
		target.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				button: 0,
				pointerId: 7,
				pointerType: 'mouse',
				clientX: point.x,
				clientY: point.y
			})
		);
	event('pointerdown', start, from);
	event('pointermove', { x: start.x + 10, y: start.y }, document);
	event('pointermove', to, document);
	const line = document.querySelector('[data-grid-drop-line]');
	event('pointerup', to, document);
	await settle();
	return line;
}
const left = (element: HTMLElement) => ({
	x: element.getBoundingClientRect().x + 5,
	y: element.getBoundingClientRect().y + 10
});
async function mount(props: Record<string, unknown> = {}) {
	await page.viewport(1100, 800);
	render(Arrange, props);
	await settle();
}
afterEach(() =>
	document
		.querySelectorAll('[data-grid-panels],[data-grid-drag],[data-grid-drop-line]')
		.forEach((e) => e.remove())
);

describe('Grid column moves', () => {
	it('moves a column with a drag of its header, with a line at the target', async () => {
		await mount();
		const line = await drag(header('last'), left(header('first')));
		expect(line).toBeTruthy();
		expect(document.querySelector('[data-grid-drop-line]')).toBeNull();
		expect(columns()).toEqual(['id', 'last', 'first', 'q1', 'q2', 'total']);
		expect(handle().order).toEqual(['id', 'last', 'first', 'q1', 'q2', 'total']);
		await vi.waitFor(() => expect(said()).toContain('Last: column 2 of 6.'));
	});

	it('does not move a locked column, and nothing goes before it', async () => {
		await mount();
		await drag(header('id'), left(header('q2')));
		expect(columns()).toEqual(['id', 'first', 'last', 'q1', 'q2', 'total']);
		await userEvent.click(header('first'));
		await userEvent.keyboard('{Control>}{Shift>}{ArrowLeft}{/Shift}{/Control}');
		await settle();
		expect(columns()[0]).toBe('id');
	});

	it('moves with the keyboard, and the focus goes with the column', async () => {
		await mount();
		header('q1').focus();
		await userEvent.keyboard('{Control>}{Shift>}{ArrowRight}{/Shift}{/Control}');
		await settle();
		expect(columns()).toEqual(['id', 'first', 'last', 'q2', 'q1', 'total']);
		expect(document.activeElement).toBe(header('q1'));
		await vi.waitFor(() => expect(said()).toContain('Q1: column 5 of 6.'));
	});

	it('moves to the right on the screen with the right arrow in a right to left grid', async () => {
		await mount({ dir: 'rtl', locale: 'es-AR' });
		header('q1').focus();
		await userEvent.keyboard('{Control>}{Shift>}{ArrowRight}{/Shift}{/Control}');
		await settle();
		expect(handle().order).toEqual(['id', 'first', 'q1', 'last', 'q2', 'total']);
		await vi.waitFor(() => expect(said()).toContain('Q1: columna 3 de 6.'));
	});

	it('has the moves in the menu of a column, and no violation of axe', async () => {
		await mount();
		await userEvent.click(header('first').querySelector('.hkg-mb')!);
		await vi.waitFor(() => expect(document.querySelector('[data-item="move-right"]')).toBeTruthy());
		await userEvent.click(document.querySelector<HTMLElement>('[data-item="move-right"]')!);
		await settle();
		expect(columns()).toEqual(['id', 'last', 'first', 'q1', 'q2', 'total']);
		expect(await axeViolations()).toBe('');
	});
});

describe('Grid header groups', () => {
	const spans = (id: string) => [
		group(id).getAttribute('aria-colindex'),
		group(id).getAttribute('aria-colspan')
	];

	it('shows the titles above their columns, with the spans and the rows', async () => {
		await mount({ grouped: true });
		expect(spans('name')).toEqual(['2', '2']);
		expect(spans('sales')).toEqual(['4', '2']);
		expect(spans('half')).toEqual(['4', '2']);
		expect(group('name').parentElement!.getAttribute('aria-rowindex')).toBe('1');
		expect(group('half').parentElement!.getAttribute('aria-rowindex')).toBe('2');
		expect(header('q1').parentElement!.getAttribute('aria-rowindex')).toBe('3');
		const half = group('half').getBoundingClientRect(),
			q1 = header('q1').getBoundingClientRect();
		expect(half.x).toBeCloseTo(q1.x, 0);
		expect(half.width).toBeCloseTo(200, 0);
		expect(q1.y).toBeCloseTo(half.bottom, 0);
		// A column without a group takes the whole height of the header.
		expect(header('id').getBoundingClientRect().height).toBeCloseTo(96, 0);
		expect(await axeViolations()).toBe('');
	});

	it('collapses and expands, and shows the columns of each state', async () => {
		await mount({ grouped: true });
		await userEvent.click(group('sales').querySelector('.hkg-gt')!);
		await settle();
		expect(columns()).toEqual(['id', 'first', 'last', 'total']);
		expect(group('sales').getAttribute('aria-expanded')).toBe('false');
		expect(handle().collapsed).toEqual(['sales']);
		expect(document.activeElement).toBe(group('sales'));
		await userEvent.keyboard('{Enter}');
		await settle();
		expect(columns()).toEqual(['id', 'first', 'last', 'q1', 'q2']);
		expect(document.activeElement).toBe(group('sales'));
		handle().collapsed = ['name'];
		await settle();
		expect(columns()).toEqual(['id', 'first', 'q1', 'q2']);
	});

	it('goes from a header to its groups and back with the arrows', async () => {
		await mount({ grouped: true });
		header('q1').focus();
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(group('half'));
		await userEvent.keyboard('{ArrowUp}');
		expect(document.activeElement).toBe(group('sales'));
		await userEvent.keyboard('{ArrowLeft}');
		expect(document.activeElement).toBe(group('name'));
		await userEvent.keyboard('{ArrowDown}');
		await settle();
		expect(document.activeElement).toBe(header('first'));
	});

	it('moves and resizes a whole group', async () => {
		await mount({ grouped: true });
		group('sales').focus();
		await userEvent.keyboard('{Control>}{Shift>}{ArrowLeft}{/Shift}{/Control}');
		await settle();
		expect(columns()).toEqual(['id', 'q1', 'q2', 'first', 'last']);
		expect(document.activeElement).toBe(group('sales'));
		await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
		await settle();
		expect(header('q1').getBoundingClientRect().width).toBe(105);
		expect(header('q2').getBoundingClientRect().width).toBe(105);
		await drag(group('name'), left(group('sales')));
		expect(columns()).toEqual(['id', 'first', 'last', 'q1', 'q2']);
	});

	it('keeps a column of a group in its group', async () => {
		await mount({ grouped: true });
		await drag(header('first'), left(header('q2')));
		expect(columns()).toEqual(['id', 'last', 'first', 'q1', 'q2']);
	});
});
