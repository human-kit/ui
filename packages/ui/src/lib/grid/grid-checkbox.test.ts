import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import CheckboxTest from './grid-checkbox-test.svelte';

function createRows(count: number) {
	return Array.from({ length: count }, (_, index) => ({
		id: `row-${String(index + 1).padStart(3, '0')}`,
		email: `user${index + 1}@example.com`,
		group: index % 2 === 0 ? 'Developer' : 'Admin'
	}));
}

describe('Grid.Checkbox', () => {
	it('renders header and body checkboxes in multiple mode', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		expect(document.querySelector('[data-grid-header] [data-grid-checkbox]')).toBeTruthy();
		expect(
			document.querySelector('[data-testid="selection-cell-danilo"] [data-grid-checkbox]')
		).toBeTruthy();
	});

	it('enables the header checkbox immediately when selectable rows are present', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		expect(
			document
				.querySelector('[data-grid-header] [data-grid-checkbox]')
				?.getAttribute('aria-disabled')
		).toBeNull();
	});

	it('disables the header checkbox once the body initializes with no selectable rows', async () => {
		render(CheckboxTest, {
			selectionMode: 'multiple',
			rows: []
		});

		await expect
			.poll(() =>
				document
					.querySelector('[data-grid-header] [data-grid-checkbox]')
					?.getAttribute('aria-disabled')
			)
			.toBe('true');
	});

	it('hides all table checkboxes when selectionMode is none', async () => {
		render(CheckboxTest, { selectionMode: 'none' });

		expect(document.querySelector('[data-grid-header] [data-grid-checkbox]')).toBeNull();
		expect(
			document.querySelector('[data-testid="selection-cell-danilo"] [data-grid-checkbox]')
		).toBeNull();
	});

	it('reflects the initial header checkbox state immediately when rows start selected', async () => {
		render(CheckboxTest, {
			selectionMode: 'multiple',
			initialSelectedKeys: ['danilo']
		});

		expect(
			document
				.querySelector('[data-grid-header] [data-grid-checkbox]')
				?.getAttribute('aria-checked')
		).toBe('mixed');
		expect(
			document
				.querySelector('[data-testid="selection-cell-danilo"] [data-grid-checkbox]')
				?.getAttribute('aria-checked')
		).toBe('true');
	});

	it('toggles row selection explicitly even in replace mode', async () => {
		render(CheckboxTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			initialSelectedKeys: ['danilo']
		});

		await userEvent.click(
			document.querySelector<HTMLElement>(
				'[data-testid="selection-cell-zahra"] [data-grid-checkbox]'
			)!
		);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo","zahra"]');
	});

	it('keeps the row checkbox checked when disallowEmptySelection prevents deselection', async () => {
		render(CheckboxTest, {
			selectionMode: 'multiple',
			disallowEmptySelection: true,
			initialSelectedKeys: ['danilo']
		});

		const rowCheckbox = document.querySelector<HTMLElement>(
			'[data-testid="selection-cell-danilo"] [data-grid-checkbox]'
		)!;

		await userEvent.click(rowCheckbox);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
		await expect.poll(() => rowCheckbox.getAttribute('aria-checked')).toBe('true');
	});

	it('selects and deselects all non-disabled rows from the header checkbox', async () => {
		render(CheckboxTest, {
			selectionMode: 'multiple',
			disabledKeys: ['zahra']
		});

		const headerCheckbox = document.querySelector<HTMLElement>(
			'[data-grid-header] [data-grid-checkbox]'
		)!;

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
		render(CheckboxTest, {
			rows: createRows(40),
			selectionMode: 'multiple',
			useItemsMode: true,
			virtualizer: { rowHeight: 32, overscan: 2 }
		});

		const headerCheckbox = document.querySelector<HTMLElement>(
			'[data-grid-header] [data-grid-checkbox]'
		)!;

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
		render(CheckboxTest, { selectionMode: 'multiple' });

		const headerCheckbox = document.querySelector<HTMLElement>(
			'[data-grid-header] [data-grid-checkbox]'
		)!;
		const headerCell = document.querySelector<HTMLElement>(
			'[data-testid="selection-header-cell"]'
		)!;

		expect(headerCheckbox.getAttribute('tabindex')).toBe('0');
		expect(headerCell.getAttribute('tabindex')).toBeNull();
	});

	// Without cell navigation nothing rovingly reaches a body cell, so a row
	// checkbox that kept `tabindex="-1"` would stop being operable by keyboard.
	it('makes row checkboxes their own tab stop when cell navigation is off', async () => {
		render(CheckboxTest, { selectionMode: 'multiple', keyboardNavigation: 'row' });

		await expect
			.poll(() =>
				document
					.querySelector('[data-testid="selection-cell-danilo"] [data-grid-checkbox]')
					?.getAttribute('tabindex')
			)
			.toBe('0');
	});

	it('keeps the roving tab stop on row checkboxes under grid navigation', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		await expect
			.poll(() =>
				document
					.querySelector('[data-testid="selection-cell-danilo"] [data-grid-checkbox]')
					?.getAttribute('tabindex')
			)
			.toBe('-1');
	});

	it('disables row checkboxes for selection-only disabled rows', async () => {
		render(CheckboxTest, {
			selectionMode: 'multiple',
			disabledBehavior: 'selection',
			disabledKeys: ['zahra']
		});

		expect(
			document
				.querySelector('[data-testid="selection-cell-zahra"] [data-grid-checkbox]')
				?.getAttribute('aria-disabled')
		).toBe('true');
		expect(
			document
				.querySelector('[data-testid="selection-cell-danilo"] [data-grid-checkbox]')
				?.getAttribute('aria-disabled')
		).toBeNull();
	});

	it('clears checkbox focus-visible when a pointer click takes over from keyboard interaction', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>(
			'[data-testid="selection-cell-danilo"] [data-grid-checkbox]'
		)!;

		rowCheckbox.focus();
		await userEvent.keyboard('{Space>}');

		await expect.poll(() => rowCheckbox.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard('{/Space}');
		await userEvent.click(rowCheckbox);

		await expect.poll(() => rowCheckbox.getAttribute('data-focus-visible')).toBeNull();
	});

	it('toggles row selection when clicking the checkbox root directly', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>(
			'[data-testid="selection-cell-danilo"] [data-grid-checkbox]'
		)!;

		await userEvent.click(rowCheckbox);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
	});

	it('toggles row selection with Space when the checkbox has focus', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>(
			'[data-testid="selection-cell-danilo"] [data-grid-checkbox]'
		)!;

		rowCheckbox.focus();
		await userEvent.keyboard('{Space}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
	});

	it('does not render an extra presentation wrapper around the checkbox root', async () => {
		render(CheckboxTest, { selectionMode: 'multiple' });

		const rowCheckbox = document.querySelector<HTMLElement>(
			'[data-testid="selection-cell-danilo"] [data-grid-checkbox]'
		)!;

		expect(rowCheckbox.parentElement?.getAttribute('role')).not.toBe('presentation');
	});
});
