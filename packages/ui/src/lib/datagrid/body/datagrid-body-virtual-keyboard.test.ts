import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DataGridVirtualKeyboardTest from './datagrid-body-virtual-keyboard-test.svelte';

const scroller = () => document.querySelector<HTMLElement>('[data-testid="scroller"]')!;
const row = (id: string) =>
	document.querySelector<HTMLElement>(`[data-datagrid-body] [role="row"][data-item-id="${id}"]`);
const mountedRows = () =>
	document.querySelectorAll('[data-datagrid-body] [role="row"][data-item-id]').length;

/** The key of the row that holds the focus: the row itself, or the row of the focused cell. */
function focusedRowId() {
	const active = document.activeElement as HTMLElement | null;
	return active?.closest<HTMLElement>('[role="row"][data-item-id]')?.dataset.itemId ?? null;
}

function selectedIds() {
	return Array.from(
		document.querySelectorAll<HTMLElement>(
			'[data-datagrid-body] [role="row"][aria-selected="true"]'
		)
	).map((element) => element.dataset.itemId);
}

/** Whether the row sits inside the scroller, below the sticky header. */
function isInView(id: string) {
	const element = row(id);
	if (!element) return false;
	const bounds = scroller().getBoundingClientRect();
	const rect = element.getBoundingClientRect();
	return rect.top >= bounds.top + 31 && rect.bottom <= bounds.bottom + 0.5;
}

async function scrollTo(index: number) {
	scroller().scrollTop = index * 32;
	scroller().dispatchEvent(new Event('scroll'));
	await expect.poll(() => row(`HC-${String(index + 1).padStart(4, '0')}`)).toBeTruthy();
}

async function setup(props: Record<string, unknown> = {}) {
	await render(DataGridVirtualKeyboardTest, props);
	await expect.poll(() => row('HC-0001')).toBeTruthy();
	await userEvent.click(
		row('HC-0001')!.querySelectorAll(
			'[role="gridcell"], [role="rowheader"], [role="columnheader"]'
		)[1]
	);
	await expect.poll(focusedRowId).toBe('HC-0001');
}

describe('DataGrid keyboard over a virtualized body', () => {
	it('keeps updating after a scroll that does not move the rows', async () => {
		await setup();

		// A horizontal scroll sends the same event.
		scroller().dispatchEvent(new Event('scroll'));
		await userEvent.click(
			row('HC-0003')!.querySelectorAll('[role="gridcell"], [role="rowheader"]')[1]
		);

		await expect.poll(() => selectedIds()).toContain('HC-0003');
	});

	it('reaches the last and first rows with End and Home (row navigation)', async () => {
		await setup();

		await userEvent.keyboard('{End}');
		await expect.poll(focusedRowId).toBe('HC-2000');
		await expect.poll(() => isInView('HC-2000')).toBe(true);
		expect(mountedRows()).toBeLessThan(80);

		await userEvent.keyboard('{Home}');
		await expect.poll(focusedRowId).toBe('HC-0001');
		await expect.poll(() => isInView('HC-0001')).toBe(true);
	});

	it('reaches the last and first rows with Ctrl+End and Ctrl+Home (grid navigation)', async () => {
		await setup({ keyboardNavigation: 'grid' });

		await userEvent.keyboard('{Control>}{End}{/Control}');
		await expect.poll(focusedRowId).toBe('HC-2000');
		// The last cell of the last row.
		expect(document.activeElement?.textContent?.trim()).toBe('Patient 2000');

		await userEvent.keyboard('{Control>}{Home}{/Control}');
		// The grid starts at its header.
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Record');
	});

	it('moves the focus a page with PageDown and PageUp', async () => {
		await setup();

		await userEvent.keyboard('{PageDown}');
		// 320px less the 32px header is nine rows; one page keeps the last row in sight.
		await expect.poll(focusedRowId).toBe('HC-0009');

		for (let press = 0; press < 20; press += 1) {
			await userEvent.keyboard('{PageDown}');
		}
		await expect.poll(focusedRowId).toBe('HC-0169');
		await expect.poll(() => isInView('HC-0169')).toBe(true);

		await userEvent.keyboard('{PageUp}');
		await expect.poll(focusedRowId).toBe('HC-0161');
	});

	it('keeps the column with PageDown under grid navigation', async () => {
		await setup({ keyboardNavigation: 'grid' });

		for (let press = 0; press < 10; press += 1) {
			await userEvent.keyboard('{PageDown}');
		}
		await expect.poll(focusedRowId).toBe('HC-0081');
		expect(document.activeElement?.textContent?.trim()).toBe('Patient 81');
	});

	it('extends a Shift+click range from an anchor that was scrolled away', async () => {
		await setup();
		expect(selectedIds()).toEqual(['HC-0001']);

		// The row with the focus stays in the page: without it, the anchor leaves with the others.
		(document.activeElement as HTMLElement).blur();
		await scrollTo(500);
		expect(row('HC-0001')).toBeNull();

		await userEvent.keyboard('{Shift>}');
		await userEvent.click(
			row('HC-0505')!.querySelectorAll(
				'[role="gridcell"], [role="rowheader"], [role="columnheader"]'
			)[1]
		);
		await userEvent.keyboard('{/Shift}');

		await expect.poll(() => selectedIds()).toContain('HC-0505');
		expect(selectedIds()).not.toContain('HC-0506');

		await scrollTo(200);
		await expect.poll(() => selectedIds()).toContain('HC-0201');
	});

	it('extends the range with Shift+click under the replace behavior too', async () => {
		await setup({ selectionBehavior: 'replace' });

		await scrollTo(300);
		await userEvent.keyboard('{Shift>}');
		await userEvent.click(
			row('HC-0305')!.querySelectorAll(
				'[role="gridcell"], [role="rowheader"], [role="columnheader"]'
			)[1]
		);
		await userEvent.keyboard('{/Shift}');

		await scrollTo(100);
		await expect.poll(() => selectedIds()).toContain('HC-0101');
	});

	it('extends the selection by a page with Shift+PageDown', async () => {
		await setup({ selectionBehavior: 'replace' });

		await userEvent.keyboard('{Shift>}{PageDown}{PageDown}{/Shift}');
		await expect.poll(focusedRowId).toBe('HC-0017');
		await expect.poll(() => selectedIds().length).toBe(17);
	});
});
