import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import KeptRowTest from './datagrid-body-kept-row-test.svelte';

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const row = (id: number) => document.querySelector<HTMLElement>(`[data-item-id="${id}"]`);
const mounted = () =>
	Array.from(document.querySelectorAll<HTMLElement>('[data-item-id]')).map((element) =>
		Number(element.dataset.itemId)
	);

/** Where a row is, in rows from the top of the list. */
function placeOf(id: number) {
	const body = document.querySelector('[data-datagrid-body]')!.getBoundingClientRect();
	return Math.round((row(id)!.getBoundingClientRect().top - body.top) / 32);
}

async function scrollTo(index: number) {
	get('scroller').scrollTop = index * 32;
	await expect.poll(() => row(index + 2)).toBeTruthy();
	await new Promise((resolve) => setTimeout(resolve, 50));
}

describe.each([false, true])('DataGrid.Body row with the focus (recycle: %s)', (recycle) => {
	it('stays in the page, at its place, when the user scrolls away from it', async () => {
		await render(KeptRowTest, { recycle });
		await userEvent.click(get('name-3'));
		const cell = get('name-3');
		const rowsBefore = mounted().length;

		for (const index of [200, 600, 980, 300]) {
			await scrollTo(index);
			expect(document.activeElement).toBe(cell);
			expect(cell.textContent).toBe('Row 3');
			expect(placeOf(3)).toBe(3);
			expect(placeOf(index + 2)).toBe(index + 2);
			expect(mounted().length).toBeLessThan(rowsBefore + 15);
		}

		await scrollTo(0);
		expect(document.activeElement).toBe(cell);
		expect(mounted()).toEqual([...mounted()].sort((a, b) => a - b));

		// Without the focus, the row goes out with the others.
		cell.blur();
		await scrollTo(600);
		await expect.poll(() => row(3)).toBeNull();
	});

	it('keeps the text of a field that the user edits in a cell', async () => {
		await render(KeptRowTest, { recycle });
		await userEvent.click(get('note-5'));
		await userEvent.keyboard('draft');

		await scrollTo(600);
		expect(document.activeElement).toBe(get('note-5'));
		await scrollTo(0);
		expect((get('note-5') as HTMLInputElement).value).toBe('draft');
	});
});

describe('DataGrid.Body keyboard after the user scrolled away', () => {
	it.each(['grid', 'row'] as const)('goes on from the row with the focus (%s)', async (nav) => {
		const onSelectionChange = vi.fn();
		await render(KeptRowTest, { keyboardNavigation: nav, onSelectionChange });
		const focusedRow = () =>
			document.activeElement?.closest<HTMLElement>('[data-item-id]')?.dataset.itemId;
		await userEvent.click(get('name-3'));
		expect(focusedRow()).toBe('3');

		await scrollTo(600);
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(focusedRow).toBe('4');
		await expect.poll(() => onSelectionChange.mock.lastCall?.[0]).toEqual(new Set([4]));
		const view = get('scroller').getBoundingClientRect();
		const rect = row(4)!.getBoundingClientRect();
		expect(rect.top).toBeGreaterThanOrEqual(view.top);
		expect(rect.bottom).toBeLessThanOrEqual(view.bottom);

		// And up, to a row above the window.
		await scrollTo(600);
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(focusedRow).toBe('3');
	});

	it('keeps the focus when new items push its row out of the window', async () => {
		await render(KeptRowTest);
		await userEvent.click(get('name-3'));
		const cell = get('name-3');

		get('add-first').click();
		await expect.poll(() => row(2000)).toBeTruthy();
		await expect.poll(() => cell.parentElement!.getAttribute('aria-rowindex')).toBe('105');
		expect(document.activeElement).toBe(cell);
		expect(placeOf(3)).toBe(103);
	});
});
