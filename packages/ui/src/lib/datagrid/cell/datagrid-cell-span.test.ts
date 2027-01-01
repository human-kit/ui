import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';

import DataGridCellSpanTest from './datagrid-cell-span-test.svelte';

const frame = () =>
	new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

const rect = (element: Element) => element.getBoundingClientRect();

async function scrollTo(scroller: HTMLElement, left: number) {
	scroller.scrollLeft = left;
	await frame();
	await frame();
}

async function setup() {
	const screen = await render(DataGridCellSpanTest);
	const scroller = screen.container.querySelector<HTMLElement>('[data-scroller]')!;
	return { scroller, max: () => scroller.scrollWidth - scroller.clientWidth };
}

function headers(scroller: HTMLElement) {
	return new Map(
		[...scroller.querySelectorAll<HTMLElement>('[data-h]')].map((h) => [Number(h.dataset.index), h])
	);
}

// The scroll positions a board is read at: the start, somewhere in the middle and the end.
const positions = [
	['the start', () => 0],
	['the middle', (max: number) => Math.round(max / 2)],
	['the end', (max: number) => max]
] as const;

describe('DataGrid.Cell span', () => {
	for (const [name, at] of positions) {
		it(`lines every cell and filler up with its header at ${name}`, async () => {
			const { scroller, max } = await setup();
			await frame();
			await scrollTo(scroller, at(max()));
			const heads = headers(scroller);
			const row = scroller.querySelector('[data-row]')!;
			let drawn = 0;

			for (const cell of row.querySelectorAll<HTMLElement>('[data-c]')) {
				const head = heads.get(Number(cell.dataset.c!.slice(1)))!;
				expect(Math.round(rect(cell).left)).toBe(Math.round(rect(head).left));
				expect(Math.round(rect(cell).width)).toBe(Math.round(rect(head).width));
				drawn += 1;
			}
			expect(drawn).toBeGreaterThan(0);

			for (const filler of row.querySelectorAll<HTMLElement>('[data-filler]')) {
				const [from, count] = filler.dataset.filler!.split(':').map(Number);
				let total = 0;
				for (let index = from; index < from + count; index += 1) {
					total += rect(heads.get(index)!).width;
				}
				expect(rect(filler).width).toBeCloseTo(total, 0);
				expect(Math.round(rect(filler).left)).toBe(Math.round(rect(heads.get(from)!).left));
			}
		});

		it(`keeps the right-pinned cell at the edge of the scroller at ${name}`, async () => {
			const { scroller, max } = await setup();
			await frame();
			await scrollTo(scroller, at(max()));
			const box = scroller.getBoundingClientRect();
			const edge = box.left + scroller.clientLeft + scroller.clientWidth;
			const cell = scroller.querySelector<HTMLElement>('[data-row] [data-c="c39"]')!;
			expect(cell).toBeTruthy();
			expect(Math.round(rect(cell).right)).toBe(Math.round(edge));
			expect(Math.round(rect(headers(scroller).get(39)!).right)).toBe(Math.round(edge));
		});
	}

	it('leaves the style text alone while the window of cells moves', async () => {
		const { scroller, max } = await setup();
		await frame();
		const style = scroller.querySelector('[role="grid"] > style')!;
		const rewrites: MutationRecord[] = [];
		const observer = new MutationObserver((records) => rewrites.push(...records));
		observer.observe(style, { childList: true, characterData: true, subtree: true });
		const fillers = () =>
			[...scroller.querySelectorAll<HTMLElement>('[data-row]:first-child [data-filler]')].map(
				(f) => f.dataset.filler
			);
		const seen = new Set<string>();
		for (const at of [0, max() / 4, max() / 2, (3 * max()) / 4, max()]) {
			await scrollTo(scroller, at);
			seen.add(fillers().join(','));
		}
		expect(seen.size).toBeGreaterThan(2);
		rewrites.push(...observer.takeRecords());
		observer.disconnect();
		expect(rewrites).toHaveLength(0);
	});

	it('makes rows as wide as every column together', async () => {
		const { scroller, max } = await setup();
		await frame();
		await scrollTo(scroller, max());
		let total = 0;
		for (const head of headers(scroller).values()) total += rect(head).width;
		const row = scroller.querySelector('[data-row]')!;
		expect(rect(row).width).toBeCloseTo(total, 0);
		const kids = [...row.children].reduce((sum, child) => sum + rect(child).width, 0);
		expect(kids).toBeCloseTo(rect(row).width, 0);
	});

	it('follows a column resized under a filler while the board is being looked at', async () => {
		const { scroller, max } = await setup();
		await frame();
		await scrollTo(scroller, max());
		const resizer = scroller.querySelector('[data-testid="resizer-c1"]')!;
		const from = Math.round(rect(resizer).left + 4);
		const pointer = { bubbles: true, pointerId: 7, pointerType: 'mouse', isPrimary: true };
		resizer.dispatchEvent(
			new PointerEvent('pointerdown', { ...pointer, button: 0, clientX: from })
		);
		for (const dx of [20, 50, 80]) {
			window.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: from + dx }));
			await frame();
			const row = scroller.querySelector('[data-row]')!;
			const filler = row.querySelector<HTMLElement>('[data-filler^="0:"]')!;
			const [, count] = filler.dataset.filler!.split(':').map(Number);
			const heads = headers(scroller);
			let total = 0;
			for (let index = 0; index < count; index += 1) total += rect(heads.get(index)!).width;
			expect(rect(filler).width).toBeCloseTo(total, 0);
		}
		window.dispatchEvent(new PointerEvent('pointerup', { ...pointer, clientX: from + 80 }));
		await frame();
	});
});
