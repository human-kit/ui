/**
 * A column with the number of each row in the order that shows. Put `rowNumbers()` in `columns`. A grid
 * without it does not load this file.
 */
import type { CellCtx, GridRow, Renderer } from '../core.js';

export type RowNumbersOptions = {
	/** The text of the header. */
	header?: string;
	width?: number;
	/** The locale of the numbers. */
	locale?: string;
	/** The default is `'left'`. With `false`, the column scrolls with the others. */
	pin?: 'left' | 'right' | false;
};

export function rowNumbers(options: RowNumbersOptions = {}) {
	const { header = '#', width, locale, pin = 'left' } = options;
	// One column for rows of each type: the types of the rows come from the other columns.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const cell: Renderer<CellCtx<any>> = (el) => {
		const write = () => {
			const row = el.parentElement as GridRow | null;
			// A row that is not of the items, such as a pinned one, has no number.
			if (row?._p === undefined) return void (el.textContent = '');
			const grid = el.closest<HTMLElement>('[data-grid]');
			// With pages, the count starts at the first row of the page.
			const n = row._p + 1 + Number(grid?.dataset.gridPageStart ?? 0);
			el.textContent = n.toLocaleString(locale);
		};
		write();
		return { update: write, destroy: () => (el.textContent = '') };
	};
	cell.first = ({ index }) => (index < 0 ? '' : (index + 1).toLocaleString(locale));
	const column = {
		id: '#' as const,
		header,
		width,
		defaultWidth: 64,
		resizable: false,
		pin: pin || undefined,
		align: 'right' as const,
		movable: false,
		groupable: false,
		filter: false as const,
		// The column is not a field of the rows.
		accessor: () => undefined,
		cell
	};
	// The number of the last row must fit. Not a part of the type: it is for the grid only.
	return Object.assign(column, {
		fitRows: (rows: number) => Math.max(64, 20 + 9 * rows.toLocaleString(locale).length)
	}) as typeof column;
}
