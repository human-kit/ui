import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TransferListMovedTest from './transfer-list-moved-test.svelte';
import type { TransferListKey } from './types.js';

type Side = 'source' | 'target';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const list = (side: Side) => document.querySelector<HTMLElement>(`[data-side="${side}"]`)!;
const row = (side: Side, name: string) =>
	[...list(side).querySelectorAll<HTMLElement>('[role="option"]')].find(
		(option) => option.textContent?.trim() === name
	);
const button = (name: string) =>
	[...document.querySelectorAll('button')].find((node) => node.textContent?.trim() === name)!;
const moved = () =>
	[...document.querySelectorAll('[data-moved]')].map((node) => node.textContent?.trim());

/** Whether all of the row is in the visible part of its list. */
function isInView(side: Side, name: string) {
	const box = list(side).getBoundingClientRect();
	const rect = row(side, name)?.getBoundingClientRect();
	return !!rect && rect.top >= box.top - 1 && rect.bottom <= box.bottom + 1;
}

const ids = (from: number, to: number) =>
	Array.from({ length: to - from }, (_, index) => `r${from + index}`);

describe('TransferList: the rows of the last move', () => {
	afterEach(() => window.scrollTo(0, 0));

	it('marks the rows that arrived, until the next move', async () => {
		await render(TransferListMovedTest);
		expect(moved()).toEqual([]);

		await userEvent.click(row('source', 'Row 1')!);
		await userEvent.click(row('source', 'Row 2')!);
		await userEvent.click(button('Add'));
		await expect.poll(moved).toEqual(['Row 1', 'Row 2']);
		// A mark is not a selection: the opposite button has nothing to move back.
		expect(list('target').querySelector('[data-selected]')).toBeNull();
		expect(button('Remove').getAttribute('aria-disabled')).toBe('true');

		await userEvent.dblClick(row('source', 'Row 3')!);
		await expect.poll(moved).toEqual(['Row 3']);
	});

	it('removes the mark when the selection changes, and when the sequence changes', async () => {
		await render(TransferListMovedTest, { value: ids(10, 12) });
		await userEvent.dblClick(row('source', 'Row 1')!);
		await expect.poll(moved).toEqual(['Row 1']);

		await userEvent.click(row('target', 'Row 11')!);
		await expect.poll(moved).toEqual([]);

		await userEvent.dblClick(row('source', 'Row 2')!);
		await expect.poll(moved).toEqual(['Row 2']);
		await userEvent.click(button('Up'));
		await expect.poll(moved).toEqual([]);
	});

	it('marks nothing when the parent refuses the move', async () => {
		await render(TransferListMovedTest, { value: ['r9'], controlledValue: true });
		await userEvent.click(row('source', 'Row 1')!);
		await userEvent.click(button('Add'));
		await wait(50);

		expect(row('source', 'Row 1')).toBeTruthy();
		expect(moved()).toEqual([]);
	});

	it('marks the rows when the parent accepts the move later', async () => {
		let accept = () => {};
		const screen = await render(TransferListMovedTest, {
			value: ids(10, 40),
			controlledValue: true,
			onChange: (value: TransferListKey[]) => {
				accept = () => void screen.rerender({ value });
			}
		});
		await userEvent.click(row('source', 'Row 1')!);
		await userEvent.click(button('Add'));
		await wait(50);
		expect(moved()).toEqual([]);

		accept();
		await expect.poll(moved).toEqual(['Row 1']);
		await expect.poll(() => isInView('target', 'Row 1')).toBe(true);
	});

	describe.each([false, true])('scroll, virtualized: %s', (virtualized) => {
		let outer: HTMLElement;

		async function setup(value: TransferListKey[]) {
			await render(TransferListMovedTest, { value, virtualized });
			outer = document.querySelector<HTMLElement>('[data-testid="outer"]')!;
			await expect.poll(() => row('source', 'Row 0')).toBeTruthy();
			window.scrollTo(0, 20);
			outer.scrollTop = 40;
		}

		beforeEach(() => window.scrollTo(0, 0));

		it('brings the first row into view, and moves nothing else', async () => {
			await setup(ids(10, 50));
			row('source', 'Row 1')!.click();
			row('source', 'Row 2')!.click();
			const target = button('Add');
			target.focus({ preventScroll: true });
			await expect.poll(() => target.getAttribute('aria-disabled')).toBeNull();
			outer.scrollTop = 40;
			target.click();

			await expect.poll(() => isInView('target', 'Row 1')).toBe(true);
			expect(moved()).toContain('Row 1');
			await wait(100);
			expect(outer.scrollTop).toBeCloseTo(40, 0);
			expect(window.scrollY).toBeCloseTo(20, 0);
			expect(document.activeElement).toBe(target);
		});

		it('brings a row into view that goes back to its place in the left list', async () => {
			await setup(ids(40, 43));
			row('target', 'Row 41')!.click();
			await expect.poll(() => button('Remove').getAttribute('aria-disabled')).toBeNull();
			button('Remove').click();

			await expect.poll(() => isInView('source', 'Row 41')).toBe(true);
			expect(moved()).toEqual(['Row 41']);
		});

		it('does not scroll when the first row is visible', async () => {
			await setup(ids(41, 60));
			list('source').scrollTo({ top: 10, behavior: 'instant' });
			list('target').scrollTo({ top: 0, behavior: 'instant' });
			// Row 41 goes back below the fold, and Row 2 comes back in the visible part.
			await expect.poll(() => list('source').scrollTop).toBeCloseTo(10, 0);
			row('source', 'Row 2')!.click();
			await expect.poll(() => button('Add').getAttribute('aria-disabled')).toBeNull();
			button('Add').click();
			await expect.poll(() => isInView('target', 'Row 2')).toBe(true);

			row('target', 'Row 2')!.click();
			await expect.poll(() => button('Remove').getAttribute('aria-disabled')).toBeNull();
			const before = list('source').scrollTop;
			button('Remove').click();
			await expect.poll(moved).toEqual(['Row 2']);
			await wait(100);
			expect(list('source').scrollTop).toBe(before);
		});
	});
});
