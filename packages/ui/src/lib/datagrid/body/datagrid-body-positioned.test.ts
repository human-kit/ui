import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DataGridBodyPositionedPinnedTest from './datagrid-body-positioned-pinned-test.svelte';
import DataGridBodyPositionedTest from './datagrid-body-positioned-test.svelte';

const scroller = () => document.querySelector<HTMLElement>('[data-testid="scroller"]')!;
const body = () => document.querySelector<HTMLElement>('[data-datagrid-body]')!;
const rows = () => [
	...document.querySelectorAll<HTMLElement>('[data-datagrid-body] [data-item-id]')
];
const ids = () => rows().map((row) => row.dataset.itemId!);
const top = (row: HTMLElement) =>
	Number(/translateY\((-?[\d.]+)px\)/.exec(row.style.transform)![1]);

// 300 rows and 30 group headers: 300 * 32 + 30 * 40.
const TOTAL = 10800;

/** Where an item sits in the full list: ten rows and their group header make 360px. */
const offsetOf = (id: string) => {
	const index = Number(id.split('-')[1]);
	if (id.startsWith('group-')) return (index / 10) * 360;
	return Math.floor(index / 10) * 360 + 40 + (index % 10) * 32;
};

async function scrollTo(offset: number) {
	scroller().scrollTop = offset;
	scroller().dispatchEvent(new Event('scroll'));
	await expect.poll(() => Math.abs(scroller().scrollTop - offset)).toBeLessThan(1);
}

describe('DataGrid.Body positioned rows', () => {
	it('gives the body the height of every item and takes the rows out of flow', async () => {
		await render(DataGridBodyPositionedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);

		expect(body().style.height).toBe(`${TOTAL}px`);
		expect(document.querySelector('[data-virtual-spacer]')).toBeNull();
		for (const row of rows()) expect(getComputedStyle(row).position).toBe('absolute');
	});

	it('places each row at its offset, counting the section rows at their own height', async () => {
		await render(DataGridBodyPositionedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);

		const check = () => {
			for (const row of rows()) {
				const id = row.dataset.itemId!;
				const expected = offsetOf(id);
				expect(top(row), id).toBe(expected);
				// The real box agrees with the number.
				expect(
					row.getBoundingClientRect().top - body().getBoundingClientRect().top,
					id
				).toBeCloseTo(expected, 0);
			}
		};
		check();

		await scrollTo(3000);
		await expect.poll(() => ids().includes('row-80')).toBe(true);
		check();
	});

	it('keeps the DOM in list order while it scrolls', async () => {
		await render(DataGridBodyPositionedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);

		const listOrder = (list: string[]) => {
			const key = (id: string) =>
				id.startsWith('group-') ? Number(id.slice(6)) - 0.5 : Number(id.slice(4));
			return list.every((id, index) => index === 0 || key(list[index - 1]) < key(id));
		};
		for (const offset of [200, 900, 1700, 2500, 1900, 600, 4000, 100]) {
			await scrollTo(offset);
			await expect.poll(() => rows().length).toBeGreaterThan(0);
			expect(listOrder(ids()), `at ${offset}`).toBe(true);
		}
	});

	it('moves no node while it scrolls: rows enter and leave at the edges', async () => {
		await render(DataGridBodyPositionedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);

		let moved = 0;
		let changes = 0;
		const observer = new MutationObserver((records) => {
			// A node that is removed and added in the same batch has been moved.
			const removed = new Set<Node>();
			const added = new Set<Node>();
			for (const record of records) {
				for (const node of record.removedNodes) removed.add(node);
				for (const node of record.addedNodes) added.add(node);
			}
			changes += added.size + removed.size;
			for (const node of added) if (removed.has(node)) moved += 1;
		});
		observer.observe(body(), { childList: true });

		for (let offset = 100; offset <= 2500; offset += 100) await scrollTo(offset);
		await expect.poll(() => ids().includes('row-69')).toBe(true);
		await new Promise((resolve) => setTimeout(resolve, 50));
		observer.disconnect();

		expect(changes).toBeGreaterThan(0);
		expect(moved).toBe(0);
	});

	it('keeps the focus on its row when the window moves and the row stays mounted', async () => {
		await render(DataGridBodyPositionedTest);
		await expect.poll(() => rows().length).toBeGreaterThan(0);

		const row = rows().find((element) => element.dataset.itemId === 'row-3')!;
		await userEvent.click(row.querySelector('[role="gridcell"], [role="rowheader"]')!);
		row.focus();
		expect(document.activeElement).toBe(row);

		// Far enough that the window moves, near enough that the row is still inside it.
		await scrollTo(100);
		await expect.poll(() => ids().includes('row-14')).toBe(true);
		expect(row.isConnected).toBe(true);
		expect(document.activeElement).toBe(row);
		expect(row.dataset.itemId).toBe('row-3');
	});

	it('keeps the columns pinned to both sides while the table scrolls sideways', async () => {
		await render(DataGridBodyPositionedPinnedTest);
		await expect.poll(() => document.querySelector('[data-testid="a-row-0"]')).toBeTruthy();

		const edge = scroller();
		edge.scrollLeft = 150;
		edge.dispatchEvent(new Event('scroll'));
		await expect.poll(() => edge.scrollLeft).toBe(150);

		const bounds = edge.getBoundingClientRect();
		const left = document.querySelector('[data-testid="a-row-0"]')!.getBoundingClientRect();
		const right = document.querySelector('[data-testid="d-row-0"]')!.getBoundingClientRect();
		expect(left.left).toBeCloseTo(bounds.left + edge.clientLeft, 0);
		expect(right.right).toBeCloseTo(bounds.left + edge.clientLeft + edge.clientWidth, 0);
	});
});
