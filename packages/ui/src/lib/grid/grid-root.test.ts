import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TableTest from './grid-test.svelte';
import TableReorderTest from './grid-reorder-test.svelte';
import TableDropColumnTest from './grid-drop-column-test.svelte';
import { expectNoFalseFocusAttributes } from '../test-utils/focus-contract.js';

function getHeaderCells(container: HTMLElement) {
	return Array.from(
		container.querySelectorAll<HTMLElement>('[data-grid-header] [role="columnheader"]')
	);
}

function getBodyFirstColumnCells(container: HTMLElement) {
	return Array.from(container.querySelectorAll<HTMLElement>('[data-grid-body] [role="rowheader"]'));
}

function getBodySecondColumnCells(container: HTMLElement) {
	return Array.from(container.querySelectorAll<HTMLElement>('[data-grid-body] [role="gridcell"]'));
}

/** A tap as Chrome on Android sends it: a touch press and its release, with no movement. */
function tap(element: Element, clientX: number, clientY: number) {
	const init = {
		bubbles: true,
		clientX,
		clientY,
		pointerId: 31,
		pointerType: 'touch',
		isPrimary: true
	};
	element.dispatchEvent(new PointerEvent('pointerdown', init));
	element.dispatchEvent(new PointerEvent('pointerup', init));
}

describe('Grid.Root', () => {
	it('renders a grid with header, body and footer groups', async () => {
		const screen = render(TableTest);
		const grid = screen.getByRole('grid');

		await expect.element(grid).toBeInTheDocument();
		expect(document.querySelector('[data-grid-header]')).toBeTruthy();
		expect(document.querySelector('[data-grid-body]')).toBeTruthy();
		expect(document.querySelector('[data-grid-footer]')).toBeTruthy();
	});

	it('exposes aria row and column counts on the grid', async () => {
		const screen = render(TableTest);
		const grid = screen.getByRole('grid');

		await expect.element(grid).toHaveAttribute('aria-colcount', '2');
		await expect.element(grid).toHaveAttribute('aria-rowcount', '4');
	});

	it('hides configured columns across header, body, and footer while keeping visible column counts accurate', async () => {
		const screen = render(TableTest, {
			defaultHiddenColumns: ['group']
		});
		const grid = screen.getByRole('grid').element() as HTMLElement;

		await expect.element(grid).toHaveAttribute('aria-colcount', '1');
		expect(
			document.querySelector('[role="columnheader"][data-column-index="0"]')?.textContent?.trim()
		).toBe('Email');
		// A hidden column is not in the DOM.
		expect(document.querySelectorAll('[role="columnheader"]')).toHaveLength(1);
		expect(document.querySelector('[data-grid-body]')?.textContent).not.toContain('Developer');
		expect(document.querySelector('[data-grid-footer]')?.textContent).toBe('Total');
	});

	it('updates hidden columns reactively through binding controls', async () => {
		render(TableTest, {
			showHiddenColumnsToggle: true
		});

		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="hide-group-column"]')!
		);

		await expect
			.poll(() => document.querySelector('[data-testid="hidden-columns"]')?.textContent)
			.toBe('["group"]');
		await expect
			.poll(() => document.querySelector('[role="grid"]')?.getAttribute('aria-colcount'))
			.toBe('1');

		await userEvent.click(document.querySelector<HTMLElement>('[data-testid="show-all-columns"]')!);

		await expect
			.poll(() => document.querySelector('[data-testid="hidden-columns"]')?.textContent)
			.toBe('[]');
		await expect
			.poll(() => document.querySelector('[role="grid"]')?.getAttribute('aria-colcount'))
			.toBe('2');
	});

	it('applies hidden columns through the public context API and reports the change', async () => {
		const onHiddenColumnsChange = vi.fn();
		render(TableTest, {
			showContextHiddenColumnsButton: true,
			onHiddenColumnsChange
		});

		await userEvent.click(
			document.querySelector<HTMLElement>('[data-testid="context-hide-group-column"]')!
		);

		await expect
			.poll(() => document.querySelector('[data-testid="hidden-columns"]')?.textContent)
			.toBe('["group"]');
		await expect
			.poll(() => document.querySelector('[role="grid"]')?.getAttribute('aria-colcount'))
			.toBe('1');
		expect(onHiddenColumnsChange).toHaveBeenCalledTimes(1);
		expect(onHiddenColumnsChange).toHaveBeenCalledWith(['group']);
	});

	it('skips hidden columns during horizontal keyboard navigation', async () => {
		render(TableTest, {
			defaultHiddenColumns: ['group']
		});
		const firstHeaderCell = document.querySelector<HTMLElement>(
			'[data-grid-header] [role="columnheader"]'
		);

		firstHeaderCell?.focus();
		await userEvent.keyboard('{ArrowRight}');

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Email');
	});

	it('moves focus to nearest visible cell when the focused column is hidden', async () => {
		render(TableTest, {
			showHiddenColumnsToggle: true
		});

		const groupCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="row"]:first-child [data-column]:nth-child(2)'
		);
		groupCell?.focus();
		await expect.poll(() => document.activeElement).toBe(groupCell);

		// Use pointerdown + click to hide the column without stealing focus permanently
		const hideButton = document.querySelector<HTMLElement>('[data-testid="hide-group-column"]')!;
		hideButton.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		hideButton.click();

		await expect
			.poll(() => {
				const active = document.activeElement;
				if (!active || active === document.body) return null;
				return active.textContent?.trim();
			})
			.toBe('danilo@example.com');
	});

	it('exposes aria-colindex on visible cells (1-indexed)', async () => {
		render(TableTest);

		await expect
			.poll(() => document.querySelector('[role="columnheader"]')?.getAttribute('aria-colindex'))
			.toBe('1');
		await expect
			.poll(() =>
				document.querySelectorAll('[role="columnheader"]')[1]?.getAttribute('aria-colindex')
			)
			.toBe('2');

		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="row"]:first-child [role="rowheader"]'
		);
		expect(firstBodyCell?.getAttribute('aria-colindex')).toBe('1');
	});

	it('excludes footer cells from grid semantics', async () => {
		render(TableTest);

		expect(document.querySelector('[data-grid-footer]')?.getAttribute('role')).toBe('none');
		for (const cell of document.querySelectorAll(
			'[data-grid-footer] [data-column], [data-grid-footer] [data-column]'
		)) {
			expect(cell.getAttribute('role')).toBeNull();
		}
	});

	it('warns in dev when the grid has no accessible name', async () => {
		const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

		try {
			render(TableTest, {
				ariaLabel: '',
				ariaLabelledby: undefined
			});

			await expect
				.poll(() => warnSpy.mock.calls)
				.toContainEqual([
					'[Grid]: Provide either "aria-label" or "aria-labelledby" so the grid has an accessible name.'
				]);
		} finally {
			warnSpy.mockRestore();
		}
	});

	it('makes the first header cell the initial tab stop', async () => {
		render(TableTest);
		const firstHeaderCell = document.querySelector<HTMLElement>(
			'[data-grid-header] [role="columnheader"]'
		);
		expect(firstHeaderCell?.getAttribute('tabindex')).toBe('0');
		expect(firstHeaderCell?.getAttribute('data-focused')).toBeNull();
	});

	it('moves focus horizontally with arrow keys', async () => {
		const screen = render(TableTest);
		const grid = screen.getByRole('grid').element() as HTMLElement;
		const [emailHeader, groupHeader] = getHeaderCells(grid);

		emailHeader.focus();
		await userEvent.keyboard('{ArrowRight}');

		await expect.poll(() => document.activeElement).toBe(groupHeader);
		expect(groupHeader.getAttribute('data-focused')).toBe('true');
	});

	it('inverts horizontal arrow keys in RTL layouts', async () => {
		const previousDir = document.documentElement.dir;
		document.documentElement.dir = 'rtl';

		try {
			const screen = render(TableTest);
			const grid = screen.getByRole('grid').element() as HTMLElement;
			const [emailHeader, groupHeader] = getHeaderCells(grid);

			groupHeader.focus();
			// Visually right in RTL is the previous logical column.
			await userEvent.keyboard('{ArrowRight}');
			await expect.poll(() => document.activeElement).toBe(emailHeader);

			// Visually left in RTL is the next logical column.
			await userEvent.keyboard('{ArrowLeft}');
			await expect.poll(() => document.activeElement).toBe(groupHeader);
		} finally {
			document.documentElement.dir = previousDir;
		}
	});

	it('moves focus vertically from header to body cells', async () => {
		const screen = render(TableTest);
		const grid = screen.getByRole('grid').element() as HTMLElement;
		const [emailHeader] = getHeaderCells(grid);

		emailHeader.focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('danilo@example.com');
	});

	it('updates header and body column indices when keyed columns reorder', async () => {
		render(TableReorderTest);

		expect(
			document.querySelector('[data-testid="email-header"]')?.getAttribute('data-column-index')
		).toBe('0');
		expect(
			document.querySelector('[data-testid="group-header"]')?.getAttribute('data-column-index')
		).toBe('1');
		expect(
			document.querySelector('[data-testid="email-cell-danilo"]')?.getAttribute('data-column-index')
		).toBe('0');
		expect(
			document.querySelector('[data-testid="group-cell-danilo"]')?.getAttribute('data-column-index')
		).toBe('1');
		expect(document.querySelector('[data-testid="email-cell-danilo"]')?.getAttribute('role')).toBe(
			'rowheader'
		);
		expect(document.querySelector('[data-testid="group-cell-danilo"]')?.getAttribute('role')).toBe(
			'gridcell'
		);

		await userEvent.click(document.querySelector<HTMLElement>('[data-testid="toggle-order"]')!);
		await expect
			.poll(() =>
				document.querySelector('[data-testid="group-header"]')?.getAttribute('data-column-index')
			)
			.toBe('0');
		await expect
			.poll(() =>
				document.querySelector('[data-testid="email-header"]')?.getAttribute('data-column-index')
			)
			.toBe('1');
		await expect
			.poll(() =>
				document
					.querySelector('[data-testid="group-cell-danilo"]')
					?.getAttribute('data-column-index')
			)
			.toBe('0');
		await expect
			.poll(() =>
				document
					.querySelector('[data-testid="email-cell-danilo"]')
					?.getAttribute('data-column-index')
			)
			.toBe('1');
		await expect
			.poll(() => document.querySelector('[data-testid="group-cell-danilo"]')?.getAttribute('role'))
			.toBe('gridcell');
		await expect
			.poll(() => document.querySelector('[data-testid="email-cell-danilo"]')?.getAttribute('role'))
			.toBe('rowheader');
	});

	it('moves to row boundaries with Home and End', async () => {
		render(TableTest);
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];

		firstBodyCell.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Developer');

		await userEvent.keyboard('{Home}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('danilo@example.com');

		await userEvent.keyboard('{End}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Developer');
	});

	it('moves focus to the body row when navigating past the last cell and back into the row', async () => {
		render(TableTest);
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];
		const firstRow = document.querySelector<HTMLElement>('[data-grid-body] [role="row"]')!;

		firstBodyCell.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Developer');

		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement).toBe(firstRow);
		await expect.poll(() => firstRow.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => firstRow.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Developer');
	});

	it('loops horizontally from a focused body row edge back to the first or last cell', async () => {
		render(TableTest);
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];

		firstBodyCell.focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await expect
			.poll(() => document.activeElement?.textContent?.trim())
			.toBe('danilo@example.comDeveloper');

		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('danilo@example.com');

		await userEvent.keyboard('{ArrowLeft}');
		await expect
			.poll(() => document.activeElement?.textContent?.trim())
			.toBe('danilo@example.comDeveloper');

		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Developer');
	});

	it('preserves row-edge focus while moving vertically between body rows', async () => {
		render(TableTest, { selectionMode: 'multiple' });
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];
		const rows = Array.from(
			document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')
		);

		firstBodyCell.focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}');
		await expect.poll(() => document.activeElement).toBe(rows[0]);

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement).toBe(rows[1]);
		await expect.poll(() => rows[1].getAttribute('data-focused')).toBe('true');

		await userEvent.keyboard(' ');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('zahra');
	});

	it('moves to the first and last body rows with Home and End while a body row is focused', async () => {
		render(TableTest);
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];
		const rows = Array.from(
			document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')
		);

		firstBodyCell.focus();
		await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}');
		await expect.poll(() => document.activeElement).toBe(rows[1]);

		await userEvent.keyboard('{End}');
		await expect.poll(() => document.activeElement).toBe(rows[2]);

		await userEvent.keyboard('{Home}');
		await expect.poll(() => document.activeElement).toBe(rows[0]);
	});

	it('moves to grid boundaries with Ctrl+Home and Ctrl+End', async () => {
		render(TableTest);
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];

		firstBodyCell.focus();
		await userEvent.keyboard('{Control>}{End}{/Control}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Developer');

		await userEvent.keyboard('{Control>}{Home}{/Control}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Email');
	});

	it('selects a body row with keyboard', async () => {
		render(TableTest, { selectionMode: 'multiple' });
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		);
		firstBodyCell?.focus();

		await userEvent.keyboard(' ');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('danilo');
		expect(
			document.querySelector('[data-grid-body] [role="row"]')?.getAttribute('data-selected')
		).toBe('true');
	});

	it('runs onRowAction on click when selectionMode is none', async () => {
		render(TableTest, {
			selectionMode: 'none',
			onRowAction: vi.fn()
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["danilo"]');
		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('[]');
		expect(firstBodyCell.getAttribute('data-actionable')).toBe('true');
	});

	it('runs onRowAction on click in toggle mode when selection is empty', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'toggle',
			onRowAction: vi.fn()
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["danilo"]');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('[]');
	});

	it('switches row click to selection in toggle mode once an active selection exists', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'toggle',
			initialSelectedKeys: ['danilo'],
			onRowAction: vi.fn()
		});
		const secondBodyCell = getBodyFirstColumnCells(document.body)[1];

		await userEvent.click(secondBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo","zahra"]');
		expect(document.querySelector('[data-testid="row-action-log"]')?.textContent).toBe('[]');
		expect(secondBodyCell.getAttribute('data-actionable')).toBe('true');
	});

	it('keeps running onRowAction on click in checkbox mode while a selection exists', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'checkbox',
			initialSelectedKeys: ['danilo'],
			onRowAction: vi.fn()
		});
		const secondBodyCell = getBodyFirstColumnCells(document.body)[1];

		await userEvent.click(secondBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["zahra"]');
		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('["danilo"]');
	});

	it('leaves the selection alone on click in checkbox mode without a row action', async () => {
		render(TableTest, { selectionMode: 'multiple', selectionBehavior: 'checkbox' });
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);
		firstBodyCell.focus();
		await userEvent.keyboard('{Enter}');

		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('[]');
	});

	it('still selects with Space in checkbox mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'checkbox',
			onRowAction: vi.fn()
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		await userEvent.keyboard(' ');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
		expect(document.querySelector('[data-testid="row-action-log"]')?.textContent).toBe('[]');
	});

	it('uses Enter for action and Space for selection when onRowAction is provided', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'toggle',
			onRowAction: vi.fn()
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		await userEvent.keyboard('{Enter}');

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["danilo"]');
		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('[]');

		await userEvent.keyboard(' ');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
		await expect
			.poll(() => document.querySelector('[data-testid="event-log"]')?.textContent)
			.toBe('["action:danilo","selection:[\\"danilo\\"]"]');
	});

	it('does not run the row action when the two taps of a double click landed on different rows', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			onRowAction: vi.fn()
		});
		const [firstCell, secondCell] = document.querySelectorAll<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		);

		tap(firstCell, 40, 10);
		tap(secondCell, 40, 40);
		secondCell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

		await new Promise((resolve) => requestAnimationFrame(resolve));
		expect(document.querySelector('[data-testid="row-action-log"]')?.textContent).toBe('[]');
	});

	it('runs the row action when both taps of a double click landed on the same row', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			onRowAction: vi.fn()
		});
		const [, secondCell] = document.querySelectorAll<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		);

		tap(secondCell, 40, 40);
		tap(secondCell, 41, 42);
		secondCell.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.not.toBe('[]');
	});

	it('selects on click and runs action on double click in replace mode with callback ordering', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			onRowAction: vi.fn()
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.dblClick(firstBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
		await expect
			.poll(() => document.querySelector('[data-testid="event-log"]')?.textContent)
			.toBe('["selection:[\\"danilo\\"]","action:danilo"]');
	});

	it('toggles off an already selected row when selectionBehavior is toggle', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'toggle',
			initialSelectedKeys: ['danilo']
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('[]');
		expect(
			document.querySelector('[data-grid-body] [role="row"]')?.getAttribute('data-selected')
		).toBeNull();
	});

	it('clears selection when selectionMode changes to none', async () => {
		const screen = render(TableTest, {
			selectionMode: 'multiple',
			initialSelectedKeys: ['danilo', 'zahra'],
			showSelectionModeToggle: true
		});

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo","zahra"]');

		await screen.getByTestId('set-selection-mode-none').click();

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('[]');
		expect(
			document.querySelector('[data-grid-body] [role="row"][data-selected="true"]')
		).toBeNull();
	});

	it('collapses selection to one row when selectionMode changes to single', async () => {
		const screen = render(TableTest, {
			selectionMode: 'multiple',
			initialSelectedKeys: ['danilo', 'zahra'],
			showSingleSelectionModeToggle: true
		});

		await screen.getByTestId('set-selection-mode-single').click();

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
		expect(
			document.querySelectorAll('[data-grid-body] [role="row"][data-selected="true"]')
		).toHaveLength(1);
	});

	it('normalizes the initial selected keys for single selection before hydration sync runs', () => {
		render(TableTest, {
			selectionMode: 'single',
			initialSelectedKeys: ['danilo', 'zahra']
		});

		expect(
			document.querySelectorAll('[data-grid-body] [role="row"][data-selected="true"]')
		).toHaveLength(1);
		expect(
			document.querySelectorAll('[data-grid-body] [role="row"]')[0]?.getAttribute('data-selected')
		).toBe('true');
		expect(
			document.querySelectorAll('[data-grid-body] [role="row"]')[1]?.getAttribute('data-selected')
		).toBeNull();
	});

	it('keeps an already selected row selected when selectionBehavior is replace', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			initialSelectedKeys: ['danilo']
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('danilo');
		expect(
			document.querySelector('[data-grid-body] [role="row"]')?.getAttribute('data-selected')
		).toBe('true');
	});

	it('replaces selection on click when selectionBehavior is replace', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace'
		});
		const firstCell = getBodyFirstColumnCells(document.body)[0];
		const secondCell = getBodyFirstColumnCells(document.body)[1];

		await userEvent.click(firstCell);
		await userEvent.click(secondCell);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.not.toContain('danilo');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('zahra');
	});

	it('adds a non-contiguous row with Ctrl+Space when selectionBehavior is replace', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace'
		});
		const firstCell = getBodyFirstColumnCells(document.body)[0];
		const thirdCell = getBodyFirstColumnCells(document.body)[2];

		await userEvent.click(firstCell);
		thirdCell.focus();
		await userEvent.keyboard('{Control>} {/Control}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('danilo');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('jasper');
	});

	it('moves focus and selection together with vertical arrows in replace mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace'
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('zahra@example.com');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["zahra"]');
	});

	it('extends selection with Shift+ArrowDown in replace mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace'
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);
		await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('zahra@example.com');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('danilo');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('zahra');
	});

	it('extends selection with Shift+Space in replace mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace'
		});
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];
		const thirdBodyCell = getBodyFirstColumnCells(document.body)[2];

		await userEvent.click(firstBodyCell);
		thirdBodyCell.focus();
		await userEvent.keyboard('{Shift>} {/Shift}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo","zahra","jasper"]');
	});

	it('preserves the bottom anchor when extending upward with Shift+ArrowUp in replace mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace'
		});
		const thirdBodyCell = getBodyFirstColumnCells(document.body)[2];

		await userEvent.click(thirdBodyCell);
		await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
		await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('danilo@example.com');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('danilo');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('zahra');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('jasper');
	});

	it('extends selection with Shift+ArrowDown in toggle multiple mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'toggle'
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');

		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('zahra@example.com');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('danilo');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('zahra');
	});

	it('ignores repeated Space keydown when toggling row selection', async () => {
		render(TableTest, { selectionMode: 'multiple', selectionBehavior: 'toggle' });
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		firstBodyCell.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		firstBodyCell.dispatchEvent(
			new KeyboardEvent('keydown', { key: ' ', bubbles: true, repeat: true })
		);

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
	});

	it('allows Space to deselect the current row in replace mode when empty selection is allowed', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			initialSelectedKeys: ['danilo']
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		await userEvent.keyboard(' ');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('[]');
	});

	it('keeps one row selected in replace mode when disallowEmptySelection is true', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			disallowEmptySelection: true,
			initialSelectedKeys: ['danilo']
		});
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		firstBodyCell.focus();
		await userEvent.keyboard(' ');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');
	});

	it('ignores repeated Space keydown when toggling sorting', async () => {
		render(TableTest);
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		groupSortTrigger.focus();
		await userEvent.keyboard(' ');
		groupSortTrigger.dispatchEvent(
			new KeyboardEvent('keydown', { key: ' ', bubbles: true, repeat: true })
		);

		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');
		await expect
			.poll(
				() =>
					document.querySelector<HTMLElement>(
						'[role="status"][aria-live="polite"]:not([data-live-announcer])'
					)?.textContent
			)
			.toBe('Group sorted ascending.');
	});

	it('toggles sorting from a sortable header cell', async () => {
		render(TableTest);
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		await groupSortTrigger.click();
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');

		await groupSortTrigger.click();
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:descending');
	});

	it('does not announce the initial sort state on mount', async () => {
		render(TableTest, {
			initialSortDescriptor: { column: 'group', direction: 'ascending' }
		});

		await expect
			.poll(
				() =>
					document.querySelector<HTMLElement>(
						'[role="status"][aria-live="polite"]:not([data-live-announcer])'
					)?.textContent
			)
			.toBe('');
	});

	it('does not fire onSortChange on mount for a controlled sort descriptor', async () => {
		const onSortChange = vi.fn();
		render(TableTest, {
			initialSortDescriptor: { column: 'group', direction: 'ascending' },
			onSortChange
		});

		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');

		const [, groupHeader] = getHeaderCells(document.body);
		await expect.element(groupHeader).toHaveAttribute('aria-sort', 'ascending');
		expect(onSortChange).not.toHaveBeenCalled();
	});

	it('fires onSortChange exactly once per sort trigger activation', async () => {
		const onSortChange = vi.fn();
		render(TableTest, { onSortChange });
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		await groupSortTrigger.click();
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');
		expect(onSortChange).toHaveBeenCalledTimes(1);
		expect(onSortChange).toHaveBeenLastCalledWith({ column: 'group', direction: 'ascending' });

		await groupSortTrigger.click();
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:descending');
		expect(onSortChange).toHaveBeenCalledTimes(2);
		expect(onSortChange).toHaveBeenLastCalledWith({ column: 'group', direction: 'descending' });
	});

	it('renders visually hidden accessibility nodes with fixed positioning', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			disabledBehavior: 'selection',
			disabledKeys: ['zahra']
		});

		const liveRegion = document.querySelector<HTMLElement>(
			'[role="status"][aria-live="polite"]:not([data-live-announcer])'
		);
		const selectionUnavailableDescription = document.getElementById(
			document
				.querySelector<HTMLElement>('[data-grid-body] [aria-describedby]')
				?.getAttribute('aria-describedby') ?? ''
		);

		expect(liveRegion?.style.position).toBe('fixed');
		expect(liveRegion?.style.top).toBe('0px');
		expect(liveRegion?.style.left).toBe('0px');
		expect(selectionUnavailableDescription?.style.position).toBe('fixed');
		expect(selectionUnavailableDescription?.style.top).toBe('0px');
		expect(selectionUnavailableDescription?.style.left).toBe('0px');
	});

	it('announces sort changes through a polite live region', async () => {
		render(TableTest);
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		await groupSortTrigger.click();
		await expect
			.poll(
				() =>
					document.querySelector<HTMLElement>(
						'[role="status"][aria-live="polite"]:not([data-live-announcer])'
					)?.textContent
			)
			.toBe('Group sorted ascending.');

		await groupSortTrigger.click();
		await expect
			.poll(
				() =>
					document.querySelector<HTMLElement>(
						'[role="status"][aria-live="polite"]:not([data-live-announcer])'
					)?.textContent
			)
			.toBe('Group sorted descending.');
	});

	it('clears controlled sorting when sortDescriptor becomes undefined', async () => {
		const screen = render(TableTest, {
			initialSortDescriptor: { column: 'group', direction: 'ascending' },
			showSortClearButton: true
		});

		const [, groupHeader] = getHeaderCells(document.body);

		await expect.element(groupHeader).toHaveAttribute('aria-sort', 'ascending');
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');

		await screen.getByTestId('clear-sort').click();

		await expect.element(groupHeader).not.toHaveAttribute('aria-sort');
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('');
		await expect
			.poll(
				() =>
					document.querySelector<HTMLElement>(
						'[role="status"][aria-live="polite"]:not([data-live-announcer])'
					)?.textContent
			)
			.toBe('Sorting cleared.');
	});

	it('cycles keyboard sorting between ascending and descending without a clear state', async () => {
		render(TableTest);
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		groupSortTrigger.focus();
		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');

		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:descending');

		await userEvent.keyboard('{Enter}');
		await expect
			.poll(() => document.querySelector('[data-testid="sort-descriptor"]')?.textContent)
			.toBe('group:ascending');
	});

	it('keeps vertical navigation aligned with DOM order after sorting', async () => {
		render(TableTest);
		const grid = document.querySelector<HTMLElement>('[role="grid"]')!;
		const [, groupHeader] = getHeaderCells(grid);
		const groupSortTrigger = document.querySelector<HTMLElement>(
			'[data-column="group"] [data-grid-sort-trigger]'
		)!;

		await groupSortTrigger.click();
		await groupSortTrigger.click();

		const groupCells = getBodySecondColumnCells(grid);
		const visibleOrder = groupCells.map((cell) => cell.textContent?.trim());

		groupHeader.focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(visibleOrder[0]);

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(visibleOrder[1]);

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe(visibleOrder[2]);
	});

	it('keeps sortable header cells reachable with arrow-key grid navigation', async () => {
		render(TableTest);
		const grid = document.querySelector<HTMLElement>('[role="grid"]')!;
		const [emailHeader, groupHeader] = getHeaderCells(grid);

		emailHeader.focus();
		await userEvent.keyboard('{ArrowRight}');

		await expect.poll(() => document.activeElement).toBe(groupHeader);
	});

	it('renders the empty state when there are no body rows', async () => {
		render(TableTest, { rows: [] });
		const emptyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [aria-disabled="true"]'
		);
		expect(emptyCell?.textContent).toContain('No users found.');
		expect(
			document.querySelector('[data-grid-body] [role="row"][data-empty]')?.getAttribute('role')
		).toBe('row');
	});

	it('does not render the empty state alongside body rows', async () => {
		render(TableTest);
		expect(document.querySelector('[data-grid-body] [data-empty]')).toBeNull();
	});

	it('prevents selection on disabled rows', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			disabledKeys: ['zahra']
		});
		const secondBodyFirstColumn = getBodyFirstColumnCells(document.body)[1];
		await secondBodyFirstColumn.click();

		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).not.toContain(
			'zahra'
		);
		expect(
			document.querySelectorAll('[data-grid-body] [role="row"]')[1]?.getAttribute('data-disabled')
		).toBe('true');
	});

	it('allows actions but blocks selection for disabled rows when disabledBehavior is selection', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'toggle',
			disabledBehavior: 'selection',
			disabledKeys: ['zahra'],
			onRowAction: vi.fn()
		});
		const secondBodyCell = getBodyFirstColumnCells(document.body)[1];
		const secondRow = document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')[1];

		await userEvent.click(secondBodyCell);

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["zahra"]');
		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('[]');
		expect(secondRow.getAttribute('data-disabled')).toBeNull();
		expect(secondRow.getAttribute('data-selection-disabled')).toBe('true');
		expect(secondRow.getAttribute('aria-description')).toBeNull();
		expect(secondBodyCell.getAttribute('aria-describedby')).toBeTruthy();
		expect(
			document.getElementById(secondBodyCell.getAttribute('aria-describedby') ?? '')?.textContent
		).toBe('Selection unavailable for this row.');
		expect(secondBodyCell.getAttribute('aria-disabled')).toBeNull();
		expect(document.querySelector('[role="grid"]')?.getAttribute('data-disabled-behavior')).toBe(
			'selection'
		);
	});

	it('allows Enter row actions on selection-disabled rows', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			disabledBehavior: 'selection',
			disabledKeys: ['zahra'],
			onRowAction: vi.fn()
		});
		const secondBodyCell = getBodyFirstColumnCells(document.body)[1];

		secondBodyCell.focus();
		await userEvent.keyboard('{Enter}');

		await expect
			.poll(() => document.querySelector('[data-testid="row-action-log"]')?.textContent)
			.toBe('["zahra"]');
		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('[]');
	});

	it('blocks focus, selection, and actions for disabled rows when disabledBehavior is all', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			disabledBehavior: 'all',
			disabledKeys: ['zahra'],
			onRowAction: vi.fn()
		});
		const secondBodyCell = getBodyFirstColumnCells(document.body)[1];
		const secondRow = document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')[1];

		secondBodyCell.dispatchEvent(new MouseEvent('click', { bubbles: true }));

		expect(document.querySelector('[data-testid="row-action-log"]')?.textContent).toBe('[]');
		expect(document.querySelector('[data-testid="selected-keys"]')?.textContent).toBe('[]');
		expect(secondRow.getAttribute('data-disabled')).toBe('true');
		expect(secondBodyCell.getAttribute('tabindex')).toBeNull();
	});

	it('does not make disabled body cells focusable', async () => {
		render(TableTest, {
			disabledKeys: ['zahra']
		});

		const disabledRowCells = Array.from(
			document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')[1].children
		);
		for (const cell of disabledRowCells) {
			expect(cell.getAttribute('tabindex')).toBeNull();
		}
	});

	it('marks disabled body cells with aria-disabled', async () => {
		render(TableTest, {
			disabledKeys: ['zahra']
		});

		const disabledRowCells = Array.from(
			document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')[1].children
		);

		expect(disabledRowCells).toHaveLength(2);
		for (const cell of disabledRowCells) {
			expect(cell.getAttribute('aria-disabled')).toBe('true');
		}
	});

	it('skips disabled rows when arrow-navigating in replace mode', async () => {
		render(TableTest, {
			selectionMode: 'multiple',
			selectionBehavior: 'replace',
			disabledKeys: ['zahra']
		});
		const firstBodyCell = getBodyFirstColumnCells(document.body)[0];

		await userEvent.click(firstBodyCell);
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["danilo"]');

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('jasper@example.com');
		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toBe('["jasper"]');
	});

	it('does not serialize false focus attributes during keyboard navigation', async () => {
		const screen = render(TableTest);
		const grid = screen.getByRole('grid').element() as HTMLElement;
		const [emailHeader] = getHeaderCells(grid);

		emailHeader.focus();
		await userEvent.keyboard('{ArrowDown}');
		await userEvent.keyboard('{ArrowRight}');

		expectNoFalseFocusAttributes(grid);
	});

	it('does not inject inline outline styles into cells or header cells', async () => {
		render(TableTest);
		const headerCell = document.querySelector<HTMLElement>(
			'[data-grid-header] [role="columnheader"]'
		)!;
		const bodyCell = document.querySelector<HTMLElement>('[data-grid-body] [role="rowheader"]')!;

		headerCell.focus();
		bodyCell.focus();

		const headerStyle = headerCell.getAttribute('style') ?? '';
		const bodyStyle = bodyCell.getAttribute('style') ?? '';
		expect(headerStyle).not.toContain('outline');
		expect(bodyStyle).not.toContain('outline');
	});

	it('shows focus-visible only for keyboard navigation, not pointer clicks', async () => {
		render(TableTest);
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;

		await userEvent.click(firstBodyCell);
		expect(firstBodyCell.getAttribute('data-focused')).toBe('true');
		expect(firstBodyCell.getAttribute('data-focus-visible')).toBeNull();

		await userEvent.keyboard('{ArrowRight}');

		const secondBodyCell = document.activeElement as HTMLElement;
		expect(secondBodyCell.getAttribute('data-focused')).toBe('true');
		expect(secondBodyCell.getAttribute('data-focus-visible')).toBe('true');
	});

	it('clears header focus-visible when a pointer click takes over from keyboard navigation', async () => {
		const screen = render(TableTest);
		const grid = screen.getByRole('grid').element() as HTMLElement;
		const [emailHeader, groupHeader] = getHeaderCells(grid);

		emailHeader.focus();
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => groupHeader.getAttribute('data-focus-visible')).toBe('true');

		await userEvent.click(groupHeader);

		await expect.poll(() => groupHeader.getAttribute('data-focus-visible')).toBeNull();
	});

	it('marks focused rows with focus-within semantics instead of row-focused semantics', async () => {
		render(TableTest);
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;
		const firstRow = document.querySelector<HTMLElement>('[data-grid-body] [role="row"]')!;

		firstBodyCell.focus();

		await expect.poll(() => firstRow.getAttribute('data-focus-within')).toBe('true');
		expect(firstRow.getAttribute('data-focused')).toBeNull();

		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => firstRow.getAttribute('data-focus-visible-within')).toBe('true');
		expect(firstRow.getAttribute('data-focus-visible')).toBeNull();
	});

	it('clears focused cell state when focus leaves the table', async () => {
		render(TableTest);
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		)!;
		const firstRow = document.querySelector<HTMLElement>('[data-grid-body] [role="row"]')!;
		const outsideButton = document.createElement('button');
		outsideButton.textContent = 'Outside';
		document.body.appendChild(outsideButton);

		try {
			firstBodyCell.focus();
			await expect.poll(() => firstBodyCell.getAttribute('data-focused')).toBe('true');
			await expect.poll(() => firstRow.getAttribute('data-focus-within')).toBe('true');

			outsideButton.focus();

			await expect.poll(() => firstBodyCell.getAttribute('data-focused')).toBeNull();
			await expect.poll(() => firstRow.getAttribute('data-focus-within')).toBeNull();
		} finally {
			outsideButton.remove();
		}
	});

	it('supports Ctrl+A for multiple row selection', async () => {
		render(TableTest, { selectionMode: 'multiple' });
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		);
		firstBodyCell?.focus();

		await userEvent.keyboard('{Control>}a{/Control}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('jasper');
	});

	it('does not emit a selection change when Ctrl+A repeats with all rows already selected', async () => {
		const onSelectionChange = vi.fn();
		render(TableTest, { selectionMode: 'multiple', onSelectionChange });
		const firstBodyCell = document.querySelector<HTMLElement>(
			'[data-grid-body] [role="rowheader"]'
		);
		firstBodyCell?.focus();

		await userEvent.keyboard('{Control>}a{/Control}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('jasper');
		expect(onSelectionChange).toHaveBeenCalledTimes(1);

		await userEvent.keyboard('{Control>}a{/Control}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected-keys"]')?.textContent)
			.toContain('jasper');
		expect(onSelectionChange).toHaveBeenCalledTimes(1);
	});

	it('renders body value cells as gridcells', async () => {
		render(TableTest);
		expect(
			getBodySecondColumnCells(document.body).map((cell) => cell.textContent?.trim())
		).toContain('Admin');
	});

	// A row keeps the order of its cells in plain arrays, announced by an epoch: a cell that
	// leaves from the middle has to move the ones after it down, in the header and the body.
	it('moves the cells after a removed one down a column', async () => {
		render(TableDropColumnTest);
		const index = (testId: string) =>
			document.querySelector(`[data-testid="${testId}"]`)?.getAttribute('data-column-index');

		expect(index('role-header')).toBe('2');
		expect(index('role-cell-danilo')).toBe('2');

		document.querySelector<HTMLElement>('[data-testid="drop-group"]')?.click();

		await expect.poll(() => index('role-header')).toBe('1');
		await expect.poll(() => index('role-cell-danilo')).toBe('1');
		await expect.poll(() => index('role-cell-zahra')).toBe('1');
	});
});
