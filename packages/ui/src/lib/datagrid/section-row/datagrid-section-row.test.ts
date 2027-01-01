import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SectionRowTest from './datagrid-section-row-test.svelte';

function getSectionRow(id: string) {
	return document.querySelector<HTMLElement>(`[data-testid="section-${id}"]`)!;
}

function getSectionCell(id: string) {
	return getSectionRow(id).querySelector<HTMLElement>('[role="gridcell"]')!;
}

function getSelectedKeys() {
	return document.querySelector('[data-testid="selected-keys"]')?.textContent;
}

function createManyItems(groupCount: number, rowsPerGroup: number) {
	return Array.from({ length: groupCount }, (_, groupIndex) => [
		{
			id: `group-${groupIndex}`,
			kind: 'group' as const,
			label: `Group ${groupIndex}`,
			count: rowsPerGroup
		},
		...Array.from({ length: rowsPerGroup }, (_, rowIndex) => ({
			id: `user-${groupIndex}-${rowIndex}`,
			kind: 'user' as const,
			email: `user${groupIndex}-${rowIndex}@example.com`,
			group: `Group ${groupIndex}`
		}))
	]).flat();
}

/** The offset each mounted row is placed at, and the height of the body that holds them. */
function placedRows() {
	return Array.from(
		document.querySelectorAll<HTMLElement>('[data-datagrid-body] [role="row"][data-testid]')
	).map((row) => ({
		top: Number(/translateY\((-?[\d.]+)px\)/.exec(row.style.transform)![1]),
		section: row.hasAttribute('data-section-row'),
		id: row.dataset.testid!
	}));
}

describe('DataGrid.SectionRow', () => {
	it('renders a single full-width cell that covers every column, the selection column included', async () => {
		await render(SectionRowTest);

		const row = getSectionRow('group-developer');
		expect(row.getAttribute('role')).toBe('row');
		expect(row.hasAttribute('data-section-row')).toBe(true);
		const cells = row.querySelectorAll('[role="gridcell"]');
		expect(cells.length).toBe(1);
		expect(cells[0].getAttribute('role')).toBe('gridcell');
		await expect
			.poll(() => getSectionCell('group-developer').getAttribute('aria-colspan'))
			.toBe('3');
	});

	it('narrows its column span to the visible columns', async () => {
		await render(SectionRowTest, { hiddenColumns: ['group'] });

		await expect
			.poll(() => getSectionCell('group-developer').getAttribute('aria-colspan'))
			.toBe('2');
	});

	it('passes extra attributes through to the row', async () => {
		await render(SectionRowTest);

		expect(getSectionRow('group-developer').getAttribute('aria-expanded')).toBe('true');
	});

	it('never renders a selection checkbox', async () => {
		await render(SectionRowTest);

		expect(getSectionRow('group-developer').querySelector('[role="checkbox"]')).toBeNull();
		expect(getSectionRow('group-developer').hasAttribute('aria-selected')).toBe(false);
		expect(document.querySelector('[data-testid="row-checkbox-danilo"]')).toBeTruthy();
	});

	it('keeps section rows out of select-all and of the header checkbox state', async () => {
		await render(SectionRowTest);
		const headerCheckbox = document.querySelector<HTMLElement>('[data-testid="header-checkbox"]')!;

		await userEvent.click(headerCheckbox);
		await expect.poll(getSelectedKeys).toBe('["danilo","jasper","zahra"]');
		await expect.poll(() => headerCheckbox.getAttribute('aria-checked')).toBe('true');

		await userEvent.click(headerCheckbox);
		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="row-checkbox-danilo"]')!
		);
		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="row-checkbox-jasper"]')!
		);
		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="row-checkbox-zahra"]')!
		);
		await expect.poll(getSelectedKeys).toBe('["danilo","jasper","zahra"]');
		await expect.poll(() => headerCheckbox.getAttribute('aria-checked')).toBe('true');
	});

	it('leaves a section row out of a shift range that crosses it', async () => {
		await render(SectionRowTest);

		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="row-checkbox-jasper"]')!
		);
		document.querySelector<HTMLElement>('[data-testid="email-cell-jasper"]')!.focus();
		await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');

		await expect.poll(getSelectedKeys).toBe('["jasper","zahra"]');
	});

	it('keeps unmounted section rows out of select-all when the body declares them', async () => {
		await render(SectionRowTest, {
			items: createManyItems(20, 5),
			declareSections: true,
			virtualizer: { rowHeight: 32, sectionRowHeight: 24, overscan: 2 }
		});

		await userEvent.click(document.querySelector<HTMLElement>('[data-testid="header-checkbox"]')!);
		await expect.poll(() => JSON.parse(getSelectedKeys() ?? '[]') as string[]).toHaveLength(100);
		const keys = JSON.parse(getSelectedKeys() ?? '[]') as string[];
		expect(keys.some((key) => key.startsWith('group-'))).toBe(false);
	});

	it('fires onAction on click and on Enter, and never onRowAction', async () => {
		const onRowAction = vi.fn();
		const onSectionAction = vi.fn();
		await render(SectionRowTest, { onRowAction, onSectionAction });

		await userEvent.click(getSectionCell('group-admin'));
		expect(onSectionAction).toHaveBeenCalledTimes(1);
		expect(onSectionAction).toHaveBeenLastCalledWith('group-admin');
		await expect.poll(() => document.activeElement).toBe(getSectionCell('group-admin'));
		expect(getSectionRow('group-admin').getAttribute('aria-expanded')).toBe('false');

		await userEvent.keyboard('{Enter}');
		expect(onSectionAction).toHaveBeenCalledTimes(2);
		await userEvent.keyboard(' ');
		expect(onSectionAction).toHaveBeenCalledTimes(3);

		expect(onRowAction).not.toHaveBeenCalled();
		expect(getSelectedKeys()).toBe('[]');
	});

	it('walks into and out of a section row with the vertical arrows under grid navigation', async () => {
		await render(SectionRowTest);

		document.querySelector<HTMLElement>('[data-testid="email-cell-jasper"]')!.focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement).toBe(getSectionCell('group-admin'));
		await expect
			.poll(() => getSectionCell('group-admin').getAttribute('data-focus-visible'))
			.toBe('true');
		expect(getSectionRow('group-admin').getAttribute('data-focus-visible-within')).toBe('true');

		await userEvent.keyboard('{ArrowDown}');
		await expect
			.poll(() => document.activeElement?.closest('[role="row"]')?.getAttribute('data-testid'))
			.toBe('row-zahra');

		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(() => document.activeElement).toBe(getSectionCell('group-admin'));
		await userEvent.keyboard('{ArrowUp}');
		await expect
			.poll(() => document.activeElement?.closest('[role="row"]')?.getAttribute('data-testid'))
			.toBe('row-jasper');
	});

	it('keeps the focus on its single cell with Home, End and the horizontal arrows', async () => {
		await render(SectionRowTest);
		const cell = getSectionCell('group-admin');

		cell.focus();
		for (const key of ['{ArrowLeft}', '{ArrowRight}', '{Home}', '{End}', '{ArrowRight}']) {
			await userEvent.keyboard(key);
			expect(document.activeElement).toBe(cell);
		}
	});

	it('is a row stop like any other under row navigation', async () => {
		const onSectionAction = vi.fn();
		await render(SectionRowTest, { keyboardNavigation: 'row', onSectionAction });

		document
			.querySelectorAll<HTMLElement>('[data-datagrid-header] [role="columnheader"]')[1]
			.focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement).toBe(getSectionRow('group-developer'));
		await userEvent.keyboard('{ArrowDown}');
		await expect
			.poll(() => document.activeElement)
			.toBe(getSectionRow('group-developer').nextElementSibling);
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect.poll(() => document.activeElement).toBe(getSectionRow('group-admin'));
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(getSectionRow('group-admin'));

		await userEvent.keyboard('{Enter}');
		expect(onSectionAction).toHaveBeenCalledWith('group-admin');
		expect(getSelectedKeys()).toBe('[]');
	});

	it('sizes the body and places the rows with the section row height', async () => {
		const items = createManyItems(20, 5);
		await render(SectionRowTest, {
			items,
			declareSections: true,
			virtualizer: { rowHeight: 32, sectionRowHeight: 24, overscan: 0 }
		});

		await expect
			.poll(() => document.querySelector<HTMLElement>('[data-datagrid-body]')?.style.height)
			.toBeTruthy();

		// 20 groups x (24 + 5 x 32) = 3680px in all, and each row begins where the one before ends.
		expect(document.querySelector<HTMLElement>('[data-datagrid-body]')!.style.height).toBe(
			'3680px'
		);
		const placed = placedRows();
		for (let index = 1; index < placed.length; index += 1) {
			expect(placed[index].top - placed[index - 1].top).toBe(placed[index - 1].section ? 24 : 32);
		}

		const scroller = document.querySelector('[role="grid"]')!.parentElement!;
		// Group 10 starts at 10 x 184 = 1840px.
		scroller.scrollTop = 1840;
		scroller.dispatchEvent(new Event('scroll'));
		await expect.poll(() => Boolean(getSectionRow('group-10'))).toBe(true);
	});

	it('sizes each section row on its own when the height is a function', async () => {
		const items = createManyItems(20, 5);
		// Even groups are 24px high, odd ones 40px.
		const heightOf = (id: string) => (Number(id.split('-')[1]) % 2 === 0 ? 24 : 40);
		await render(SectionRowTest, {
			items,
			declareSections: true,
			virtualizer: {
				rowHeight: 32,
				sectionRowHeight: (item) => heightOf(item.id),
				overscan: 0
			}
		});

		await expect
			.poll(() => document.querySelector<HTMLElement>('[data-datagrid-body]')?.style.height)
			.toBeTruthy();

		// 10 x 24 + 10 x 40 + 100 x 32 = 3840px in all, and each row begins where the one before ends.
		expect(document.querySelector<HTMLElement>('[data-datagrid-body]')!.style.height).toBe(
			'3840px'
		);
		const placed = placedRows();
		for (let index = 1; index < placed.length; index += 1) {
			const before = placed[index - 1];
			const height = before.section ? heightOf(before.id.replace('section-', '')) : 32;
			expect(placed[index].top - before.top).toBe(height);
		}

		const scroller = document.querySelector('[role="grid"]')!.parentElement!;
		// Group 10 starts at 5 x 24 + 5 x 40 + 10 x 160 = 1920px.
		scroller.scrollTop = 1920;
		scroller.dispatchEvent(new Event('scroll'));
		await expect.poll(() => Boolean(getSectionRow('group-10'))).toBe(true);
	});
});
