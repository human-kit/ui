import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CheckboxTest from './datagrid-checkbox-test.svelte';

function createRows(count: number) {
	return Array.from({ length: count }, (_, index) => ({
		id: `row-${String(index + 1).padStart(3, '0')}`,
		email: `user${index + 1}@example.com`,
		group: index % 2 === 0 ? 'Developer' : 'Admin'
	}));
}

describe('DataGrid.Checkbox', () => {
	it('renders header and body checkboxes in multiple mode', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		expect(document.querySelector('[data-testid="header-checkbox"]')).toBeTruthy();
		expect(document.querySelector('[data-testid="row-checkbox-danilo"]')).toBeTruthy();
	});

	it('enables the header checkbox immediately when selectable rows are present', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		expect(
			document.querySelector('[data-testid="header-checkbox"]')?.getAttribute('aria-disabled')
		).toBeNull();
	});

	it('disables the header checkbox once the body initializes with no selectable rows', async () => {
		await render(CheckboxTest, {
			selectionMode: 'multiple',
			rows: []
		});

		await expect
			.poll(() =>
				document.querySelector('[data-testid="header-checkbox"]')?.getAttribute('aria-disabled')
			)
			.toBe('true');
	});

	it('hides all table checkboxes when selectionMode is none', async () => {
		await render(CheckboxTest, { selectionMode: 'none' });

		expect(document.querySelector('[data-testid="header-checkbox"]')).toBeNull();
		expect(document.querySelector('[data-testid="row-checkbox-danilo"]')).toBeNull();
	});

	it('reflects the initial header checkbox state immediately when rows start selected', async () => {
		await render(CheckboxTest, {
			selectionMode: 'multiple',
			initialSelectedKeys: ['danilo']
		});

		expect(
			document.querySelector('[data-testid="header-checkbox"]')?.getAttribute('aria-checked')
		).toBe('mixed');
		expect(
			document.querySelector('[data-testid="row-checkbox-danilo"]')?.getAttribute('aria-checked')
		).toBe('true');
	});

	it('toggles row selection explicitly even in replace mode', async () => {
		await render(CheckboxTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			initialSelectedKeys: ['danilo']
		});

		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="row-checkbox-zahra"]')!
		);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo","zahra"]');
	});

	it('keeps the row checkbox checked when disallowEmptySelection prevents deselection', async () => {
		await render(CheckboxTest, {
			selectionMode: 'multiple',
			disallowEmptySelection: true,
			initialSelectedKeys: ['danilo']
		});

		const rowCheckbox = document.querySelector<HTMLElement>('[data-testid="row-checkbox-danilo"]')!;

		await userEvent.click(rowCheckbox);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
		await expect.poll(() => rowCheckbox.getAttribute('aria-checked')).toBe('true');
	});

	it('selects and deselects all non-disabled rows from the header checkbox', async () => {
		await render(CheckboxTest, {
			selectionMode: 'multiple',
			disabledKeys: ['zahra']
		});

		const headerCheckbox = document.querySelector<HTMLElement>('[data-testid="header-checkbox"]')!;

		await userEvent.click(headerCheckbox);
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo","jasper"]');

		await userEvent.click(headerCheckbox);
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('[]');
	});

	it('selects and deselects all logical rows from the header checkbox in virtualized mode', async () => {
		await render(CheckboxTest, {
			rows: createRows(40),
			selectionMode: 'multiple',
			useItemsMode: true,
			virtualizer: { rowHeight: 32, overscan: 2 }
		});

		const headerCheckbox = document.querySelector<HTMLElement>('[data-testid="header-checkbox"]')!;

		await userEvent.click(headerCheckbox);
		await expect
			.poll(
				() =>
					JSON.parse(document.querySelector('[data-testid="selected-keys"]')?.textContent ?? '[]')
						.length
			)
			.toBe(40);
		await expect.poll(() => headerCheckbox.getAttribute('aria-checked')).toBe('true');

		await userEvent.click(headerCheckbox);
		await expect
			.poll(
				() =>
					JSON.parse(document.querySelector('[data-testid="selected-keys"]')?.textContent ?? '[]')
						.length
			)
			.toBe(0);
		await expect.poll(() => headerCheckbox.getAttribute('aria-checked')).toBe('false');
	});

	it('uses the checkbox as the cell tab stop when rendered', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		const headerCheckbox = document.querySelector<HTMLElement>('[data-testid="header-checkbox"]')!;
		const headerCell = document.querySelector<HTMLElement>(
			'[data-testid="selection-header-cell"]'
		)!;

		expect(headerCheckbox.getAttribute('tabindex')).toBe('0');
		expect(headerCell.getAttribute('tabindex')).toBeNull();
	});

	// Without cell navigation nothing rovingly reaches a body cell, so a row
	// checkbox that kept `tabindex="-1"` would stop being operable by keyboard.
	it('makes row checkboxes their own tab stop when cell navigation is off', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple', keyboardNavigation: 'row' });

		await expect
			.poll(() =>
				document.querySelector('[data-testid="row-checkbox-danilo"]')?.getAttribute('tabindex')
			)
			.toBe('0');
	});

	it('keeps the roving tab stop on row checkboxes under grid navigation', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		await expect
			.poll(() =>
				document.querySelector('[data-testid="row-checkbox-danilo"]')?.getAttribute('tabindex')
			)
			.toBe('-1');
	});

	it('disables row checkboxes for selection-only disabled rows', async () => {
		await render(CheckboxTest, {
			selectionMode: 'multiple',
			disabledBehavior: 'selection',
			disabledKeys: ['zahra']
		});

		expect(
			document.querySelector('[data-testid="row-checkbox-zahra"]')?.getAttribute('aria-disabled')
		).toBe('true');
		expect(
			document.querySelector('[data-testid="row-checkbox-danilo"]')?.getAttribute('aria-disabled')
		).toBeNull();
	});

	it('clears checkbox focus-visible when a pointer click takes over from keyboard interaction', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>('[data-testid="row-checkbox-danilo"]')!;

		rowCheckbox.focus();
		await userEvent.keyboard('{Space>}');

		await expect.poll(() => rowCheckbox.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard('{/Space}');
		await userEvent.click(rowCheckbox);

		await expect.poll(() => rowCheckbox.getAttribute('data-focus-visible')).toBeNull();
	});

	it('toggles row selection when clicking the checkbox root directly', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>('[data-testid="row-checkbox-danilo"]')!;

		await userEvent.click(rowCheckbox);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
	});

	it('toggles row selection with Space when the checkbox has focus', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>('[data-testid="row-checkbox-danilo"]')!;

		rowCheckbox.focus();
		await userEvent.keyboard('{Space}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
	});

	it('does not render an extra presentation wrapper around the checkbox root', async () => {
		await render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>('[data-testid="row-checkbox-danilo"]')!;

		expect(rowCheckbox.parentElement?.getAttribute('role')).not.toBe('presentation');
	});

	it('names the checkbox of a row with the text of the row', async () => {
		const screen = await render(CheckboxTest, { namesRows: true });
		const box = document.querySelector('[data-testid="row-checkbox-danilo"]')!;
		expect(box.getAttribute('aria-label')).toBe('Select row danilo@example.com');
		expect(document.querySelector('[textvalue]')).toBeNull();

		// Without it, the id is the best name that there is.
		await screen.rerender({ namesRows: false });
		await expect.poll(() => box.getAttribute('aria-label')).toBe('Select row danilo');
	});
});
