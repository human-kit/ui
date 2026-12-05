import type { Component, Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes } from 'svelte/elements';
import type {
	DataGridColumnPin,
	DataGridColumnWidth,
	DataGridContext,
	DataGridDisabledBehavior,
	DataGridKeyboardNavigation,
	DataGridRowActionHandler,
	DataGridRowItem,
	DataGridSelectionBehavior,
	DataGridSelectionKey,
	DataGridSelectionMode,
	DataGridSortDirection,
	DataGridSortDescriptor
} from './root/context.svelte.js';

export type { DataGridColumnPin } from './root/context.svelte.js';

export type DataGridColumnProps = {
	id: string;
	rowHeader?: boolean;
	textValue?: string;
	width?: DataGridColumnWidth;
	defaultWidth?: DataGridColumnWidth;
	minWidth?: number;
	maxWidth?: number;
	/**
	 * Keeps the column at an edge of the horizontal scroll: `'left'` at the start, and `'right'` at
	 * the end. More than one column can go to the same side. They go in the sequence of the document.
	 * The table calculates the position of each one from the widths of the columns already at that
	 * side.
	 */
	pin?: DataGridColumnPin;
	children?: Snippet;
};

export type RowData = Record<string, unknown> & {
	id: DataGridSelectionKey;
};

export type Row<T extends RowData = RowData> = {
	id: T['id'];
	original: T;
};

export type ColumnDef<T extends RowData = RowData, TValue = unknown> = {
	id: string;
	header?: string;
	textValue?: string;
	accessorKey?: Extract<keyof T, string>;
	accessor?: (row: T) => TValue;
	sortValue?: (row: T) => string | number | boolean | Date | null | undefined;
	align?: 'left' | 'center' | 'right';
	rowHeader?: boolean;
	resizable?: boolean;
	width?: DataGridColumnWidth;
	defaultWidth?: DataGridColumnWidth;
	minWidth?: number;
	maxWidth?: number;
	pin?: DataGridColumnPin;
	cellComponent?: Component<CellProps<T, TValue>>;
	renderCell?: CellRenderer<T, TValue>;
};

export type CellContext<T extends RowData = RowData, TValue = unknown> = {
	row: Row<T>;
	value: TValue;
	column: ColumnDef<T, TValue>;
};

export type CellProps<T extends RowData = RowData, TValue = unknown> = CellContext<T, TValue>;

export type CellRenderer<T extends RowData = RowData, TValue = unknown> = Snippet<
	[CellContext<T, TValue>]
>;

export type DataGridHeaderProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	children?: Snippet;
	class?: string;
};

export type DataGridBodyVirtualizer<T extends DataGridRowItem = DataGridRowItem> = {
	rowHeight: number;
	/**
	 * Height, in px, of a section row, when it differs from `rowHeight`. It needs `isSectionItem` on
	 * `DataGrid.Body` to know which items are section rows. Without it, each item is `rowHeight` high.
	 *
	 * A function sizes each section row on its own, for a body whose section rows are not all
	 * alike — a group's header beside the header of an open row's children, say. It is only
	 * called for the items `isSectionItem` accepts.
	 */
	sectionRowHeight?: number | ((item: T) => number);
	/**
	 * Extra rows rendered above and below the viewport, defaulting to 18. It
	 * buffers against row render cost: while the main thread builds rows, the
	 * compositor keeps scrolling, and anything past the last rendered row shows
	 * as blank. Raise it for expensive rows or very fast scrolling.
	 */
	overscan?: number;
	/**
	 * Reuse the mounted rows. When the window moves, a row that leaves it is given to an item that
	 * enters, and the body does not destroy that row to build another. Building a row of a wide
	 * table is most of the cost of a scroll, and updating one costs much less. Whatever a cell
	 * keeps in its own state stays after the item changes, so a cell that keeps state must reset
	 * it when its item changes.
	 */
	recycle?: boolean;
};

type DataGridBodyBaseProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	class?: string;
};

export type DataGridBodyManualProps = DataGridBodyBaseProps & {
	items?: undefined;
	virtualizer?: undefined;
	isSectionItem?: undefined;
	children?: Snippet;
	empty?: undefined;
};

export type DataGridBodyItemsProps<T extends DataGridRowItem = DataGridRowItem> =
	DataGridBodyBaseProps & {
		items: readonly T[];
		virtualizer?: DataGridBodyVirtualizer<T>;
		/**
		 * Tells which items render a `DataGrid.SectionRow`. A section row that is mounted declares itself,
		 * so this is optional without a virtualizer. With one, pass it: it keeps the section rows that
		 * are not mounted out of select-all and range selection, and it lets `sectionRowHeight` apply.
		 */
		isSectionItem?: (item: T) => boolean;
		children?: Snippet<[T]>;
		empty?: Snippet;
	};

export type DataGridBodyProps<T extends DataGridRowItem = DataGridRowItem> =
	DataGridBodyManualProps | DataGridBodyItemsProps<T>;

export type DataGridFooterProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	children?: Snippet;
	class?: string;
};

export type DataGridRootProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	selectionMode?: DataGridSelectionMode;
	/**
	 * How far the roving tab stop goes into the body. The default is `'grid'`.
	 *
	 * The cell navigation has a cost. Each body cell registers itself and calculates its own focus
	 * state. A virtualized table does this again for each block of rows that it makes while the user
	 * scrolls.
	 *
	 * With `'row'`, the keyboard still reaches the body, at one focus target for each row. With
	 * `'none'`, the body takes no focus. Use `'none'` only when nothing in the body does an action.
	 * In each mode, the header keeps its own navigation, and with it the sort control and the width
	 * control.
	 */
	keyboardNavigation?: DataGridKeyboardNavigation;
	selectionBehavior?: DataGridSelectionBehavior;
	disabledBehavior?: DataGridDisabledBehavior;
	disallowEmptySelection?: boolean;
	hiddenColumns?: Iterable<string>;
	defaultHiddenColumns?: Iterable<string>;
	selectedKeys?: Iterable<DataGridSelectionKey>;
	defaultSelectedKeys?: Iterable<DataGridSelectionKey>;
	sortDescriptor?: DataGridSortDescriptor;
	defaultSortDescriptor?: DataGridSortDescriptor;
	columnWidths?: Map<string, DataGridColumnWidth>;
	defaultColumnWidths?: Iterable<readonly [string, DataGridColumnWidth]>;
	/**
	 * The width that the table keeps with `min-width` on the server, in px, before the columns
	 * register their own widths.
	 *
	 * On the server, the root element goes to the output before the column children register.
	 * Thus the table does not know its own minimum width, and it takes the width of its container. At
	 * the hydration, the column widths can make the table wider, and the layout moves.
	 *
	 * Set this prop to the sum of the column widths to keep that space from the start. On the client,
	 * the component ignores it after the columns register.
	 */
	ssrMinDataGridWidth?: number;
	disabledKeys?: Iterable<DataGridSelectionKey>;
	onRowAction?: DataGridRowActionHandler;
	onSelectionChange?: (keys: Set<DataGridSelectionKey>) => void;
	onSortChange?: (descriptor: DataGridSortDescriptor | undefined) => void;
	onColumnWidthsChange?: (widths: Map<string, DataGridColumnWidth>) => void;
	onHiddenColumnsChange?: (columnIds: string[]) => void;
	onColumnResizeStart?: (columnId: string) => void;
	onColumnResizeEnd?: (widths: Map<string, DataGridColumnWidth>) => void;
	children?: Snippet;
	class?: string;
	context?: DataGridContext;
	element?: HTMLDivElement;
};

export type DataGridRowProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'id'> & {
	id?: DataGridSelectionKey;
	disabled?: boolean;
	textValue?: string;
	children?: Snippet;
	class?: string;
};

export type DataGridSectionRowProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'id'> & {
	/**
	 * Key of the item this section row stands for. It takes a place in the logical rows (and in
	 * `aria-rowindex`) like any row, but it is never selected and never passed to `onRowAction`.
	 */
	id?: DataGridSelectionKey;
	/**
	 * Called when the section row is pressed: on click, and on `Enter` or `Space` while it has the
	 * focus. This is where a group collapses or expands. The table's `onRowAction` is not called.
	 */
	onAction?: () => void;
	children?: Snippet;
	class?: string;
};

export type DataGridColumnHeaderCellProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	children?: Snippet;
	class?: string;
};

export type DataGridSortTriggerRenderState = {
	sortDirection: DataGridSortDirection | undefined;
};

export type DataGridSortTriggerProps = Omit<HTMLButtonAttributes, 'children' | 'class' | 'type'> & {
	children?: Snippet<[DataGridSortTriggerRenderState]> | Snippet;
	class?: string;
	element?: HTMLButtonElement | null;
};

export type DataGridColumnResizerProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	step?: number;
	shiftStep?: number;
	children?: Snippet;
	class?: string;
};

export type DataGridCellProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
	children?: Snippet;
	class?: string;
	/**
	 * Index of the column this cell belongs to. By default the cell takes the index from its place
	 * among the cells of its row. Set it when the row skips columns, for example with one wide filler element
	 * in place of several cells.
	 */
	columnIndex?: number;
	/**
	 * Makes the cell a filler for this many columns, starting at `columnIndex`: one element in
	 * place of a cell each, for the columns a row does not draw. It is as wide as those columns
	 * are together, and stays so while one of them is resized. It is hidden from assistive
	 * technology, takes no focus and has no content. Read once: key it by its columns.
	 */
	span?: number;
};

export type DataGridInteractiveCellProps = Omit<DataGridCellProps, 'span'>;

export type DataGridEmptyStateProps = {
	children?: Snippet;
	class?: string;
};

export type DataGridCheckboxProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	| 'children'
	| 'class'
	| 'id'
	| 'role'
	| 'tabindex'
	| 'aria-checked'
	| 'aria-disabled'
	| 'onclick'
	| 'onkeydown'
> & {
	id?: string;
	title?: string;
	children?: Snippet;
	class?: string;
	'aria-label'?: string;
	'aria-labelledby'?: string;
};

export type DataGridCheckboxIndicatorProps = Omit<
	HTMLAttributes<HTMLSpanElement>,
	'children' | 'class'
> & {
	forceMount?: boolean;
	children?: Snippet;
	class?: string;
};
