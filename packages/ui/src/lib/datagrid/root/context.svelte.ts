import { flushSync, getContext, setContext, tick } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { getActiveElement } from '../../internal/element-focus.js';
import { asCommand } from '../../internal/as-command.js';
import { browser } from '../../internal/environment.js';
import { isRtl, trackDirection } from '../../internal/rtl.js';

const DATAGRID_KEY = Symbol('datagrid');
const DATAGRID_SECTION_KEY = Symbol('datagrid-section');
const DATAGRID_ROW_KEY = Symbol('datagrid-row');
const DATAGRID_COLUMN_KEY = Symbol('datagrid-column');
const DATAGRID_CELL_KEY = Symbol('datagrid-cell');
const IS_BROWSER = typeof window !== 'undefined';

export type DataGridSelectionKey = string | number;
export type DataGridRowItem = Record<string, unknown> & { id: DataGridSelectionKey };
export type DataGridSelectionMode = 'none' | 'single' | 'multiple';
/**
 * How far the roving tab stop reaches into the body.
 *
 * `'grid'` is the full ARIA grid pattern: every body cell is a focus target,
 * which costs a registration plus focus-derived state per cell — with a
 * virtualizer that is paid again on every scroll block. `'row'` keeps the body
 * reachable (arrows walk rows, Enter/Space press one) at one focus target per
 * row instead of one per cell. `'none'` drops body focus entirely; use it only
 * when nothing in the body is actionable.
 *
 * The header keeps its own cell navigation in every mode — it is a single row,
 * so it costs nothing, and it is where sorting and resizing live.
 */
export type DataGridKeyboardNavigation = 'grid' | 'row' | 'none';
/**
 * How a press on a row relates to the selection.
 *
 * - `'toggle'`: a press toggles the row, checkbox-style. With `onRowAction`, a press performs the
 *   action while nothing is selected and toggles once something is.
 * - `'replace'`: a press replaces the selection with the row; the arrows move it.
 * - `'checkbox'`: a press never touches the selection. The row performs its action (if there is
 *   one), and only the selection checkbox, `Space` or the select-all shortcut select. Use it when
 *   the rows open something and selecting is a deliberate, secondary act.
 */
export type DataGridSelectionBehavior = 'toggle' | 'replace' | 'checkbox';
export type DataGridDisabledBehavior = 'selection' | 'all';
export type DataGridSortDirection = 'ascending' | 'descending';
export type DataGridSectionKind = 'header' | 'body' | 'footer';
export type DataGridRowActionHandler = (id: DataGridSelectionKey) => void;

type DataGridSelectionInteraction = {
	shiftKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
	altKey?: boolean;
};

type DataGridRowPressSource = 'pointer' | 'pointer-double' | 'keyboard-enter' | 'keyboard-space';

export type DataGridSortDescriptor = {
	column: string;
	direction: DataGridSortDirection;
};

export type DataGridColumnWidth = number | `${number}px` | `${number}%` | `${number}fr`;

export type DataGridColumnPin = 'left' | 'right';

/**
 * Resolved sticky placement for a pinned column. `offset` is the distance (px)
 * from the pinned edge, accumulated from the resolved widths of the columns
 * already pinned to the same side ahead of this one. `isEdge` marks the inner
 * column of a pinned group (the rightmost left-pinned / leftmost right-pinned
 * one) so consumers can render the divider against the scrolling content.
 */
export type DataGridColumnPinState = {
	side: DataGridColumnPin;
	offset: number;
	isEdge: boolean;
};

export const DEFAULT_DATAGRID_COLUMN_MIN_WIDTH = 60;

const CELL_SELECTOR = '[role="columnheader"], [role="rowheader"], [role="gridcell"], [role="cell"]';

type ParsedDataGridColumnWidth = {
	unit: 'px' | '%' | 'fr';
	value: number;
};

type RelativeColumnWidthAllocation = {
	columnId: string;
	index: number;
	exactWidth: number;
	width: number;
	minWidth: number;
	maxWidth?: number;
	remainder: number;
};

export type RoundedWidthDistributionEntry = {
	columnId: string;
	index: number;
	exactWidth: number;
	width: number;
	minWidth: number;
	maxWidth?: number;
	remainder: number;
};

export function distributeRoundedWidths(
	entries: RoundedWidthDistributionEntry[],
	targetTotal: number
) {
	let delta = targetTotal - entries.reduce((total, entry) => total + entry.width, 0);
	if (delta === 0) return entries;

	const prioritizedEntries = [...entries].sort((left, right) => {
		if (delta > 0) {
			if (right.remainder !== left.remainder) return right.remainder - left.remainder;
			return right.index - left.index;
		}

		if (left.remainder !== right.remainder) return left.remainder - right.remainder;
		return left.index - right.index;
	});

	while (delta !== 0) {
		let updated = false;

		for (const entry of prioritizedEntries) {
			if (delta > 0) {
				if (entry.maxWidth !== undefined && entry.width >= entry.maxWidth) continue;
				entry.width += 1;
				delta -= 1;
				updated = true;
			} else {
				if (entry.width <= entry.minWidth) continue;
				entry.width -= 1;
				delta += 1;
				updated = true;
			}

			if (delta === 0) break;
		}

		if (!updated) break;
	}

	return entries;
}

export type DataGridGridCoord = {
	row: number;
	col: number;
};

export type DataGridRowFocusEdge = 'start' | 'end';

/** What takes the focus in a body row: the cell of a visible column, or with no `col`, the row. */
type DataGridFocusTarget = { edge?: DataGridRowFocusEdge; col?: number };

type DataGridColumnMetadata = {
	token: string;
	id: string;
	isRowHeader: boolean;
	textValue?: string;
	width?: DataGridColumnWidth;
	defaultWidth?: DataGridColumnWidth;
	minWidth?: number;
	maxWidth?: number;
	pin?: DataGridColumnPin;
};

/**
 * What a cell needs to know about its column, worked out once per column and layout: a cell reads
 * these fields instead of deriving them again, once per cell.
 */
export type DataGridColumnLayoutEntry = {
	column: DataGridColumnMetadata | undefined;
	isHidden: boolean;
	visibleColumnIndex: number;
	isRowHeader: boolean;
	/** The role of a body cell of this column. */
	role: 'rowheader' | 'gridcell' | undefined;
	/** What a cell carries so the table's width rules find it: the column's token. */
	token: string | undefined;
	/**
	 * The pin of the column. A cell that is not pinned reads nothing, so a column drag does not
	 * reach it; a pinned one follows the widths, as its offset is made of them.
	 */
	readonly pin: DataGridColumnPinState | null;
};

/** What the table keeps of a cell to resolve a delegated event to it. */
export type DataGridCellHandle = {
	key: string;
	/** An interactive cell answers only the events whose target is the cell itself. */
	interactive: boolean;
	element: HTMLElement;
	row: DataGridRowContext;
};

export type DataGridSelectionCheckboxState = 'none' | 'some' | 'all';

/**
 * What `DataGrid.Body` tells the table about its scroller, for the keys that move past the rows
 * in the DOM. A virtualized body mounts a window of rows, thus a key that lands on a row
 * outside it has to scroll there first.
 */
export type DataGridBodyScroller = {
	/** Scrolls the row into view and resolves once it is mounted. */
	scrollToRow: (id: DataGridSelectionKey) => Promise<void>;
	/** How many rows one `PageUp` or `PageDown` moves: the rows the viewport shows. */
	getPageSize: () => number;
	/** The height of a header that stays on top of the rows, or 0. */
	getHeaderHeight?: () => number;
};

type DataGridRowRegistration = {
	token: string;
	section: DataGridSectionKind;
	id?: DataGridSelectionKey;
	disabled: boolean;
	/**
	 * Marks a `DataGrid.SectionRow`: a full-width group header that takes part in
	 * focus navigation but never in selection or in `onRowAction`.
	 */
	isSection?: boolean;
	/** Tells the row that one of its cells is the tab stop of the table, or no longer. */
	setHoldsTabStop?: (holds: boolean) => void;
	element?: HTMLDivElement;
};

type DataGridCellRegistration = {
	key: string;
	rowToken: string;
	section: Extract<DataGridSectionKind, 'header' | 'body'>;
	columnIndex?: number;
	columnToken?: string;
	element?: HTMLElement;
	focusDelegate?: () => HTMLElement | undefined;
	/**
	 * The single cell of a `DataGrid.SectionRow`. It spans every column, so it
	 * belongs to no column: it sits at the first visible column for navigation
	 * and never takes part in column measurement or column hiding.
	 */
	spansRow?: boolean;
};

export type CreateDataGridContextOptions = {
	/** An id of the page for this table. The ids that the table writes start with it. */
	instanceId?: string;
	selectionMode?: DataGridSelectionMode;
	keyboardNavigation?: DataGridKeyboardNavigation;
	selectionBehavior?: DataGridSelectionBehavior;
	disabledBehavior?: DataGridDisabledBehavior;
	disallowEmptySelection?: boolean;
	initialSelectedKeys?: Iterable<DataGridSelectionKey>;
	initialSortDescriptor?: DataGridSortDescriptor;
	initialColumnWidths?: Iterable<readonly [string, DataGridColumnWidth]>;
	initialHiddenColumns?: Iterable<string>;
	disabledKeys?: Iterable<DataGridSelectionKey>;
	onRowAction?: DataGridRowActionHandler;
	onSelectionChange?: (keys: Set<DataGridSelectionKey>) => void;
	onSortChange?: (descriptor: DataGridSortDescriptor | undefined) => void;
	onColumnWidthsChange?: (widths: Map<string, DataGridColumnWidth>) => void;
	onHiddenColumnsChange?: (columnIds: string[]) => void;
	onColumnResizeStart?: (columnId: string) => void;
	onColumnResizeEnd?: (widths: Map<string, DataGridColumnWidth>) => void;
};

export type DataGridContext = {
	/**
	 * Counter bumped when the column/row layout is (re)built or its plain
	 * caches are invalidated (registration order, hidden columns, DOM
	 * mutations reported via `notifyLayoutChange`). Deliberately kept
	 * counter-based: the ordered-token/navigable-cell caches are plain
	 * (non-reactive, performance-critical), so cache-mediated reads must do
	 * `void ctx.layoutEpoch` to re-run.
	 */
	layoutEpoch: number;
	/**
	 * Structural selection epoch. Selection values (`selectedKeys`, anchor,
	 * mode…) are fine-grained `$state`, but select-all/checkbox state also
	 * depends on the plain row registries (row order, logical rows,
	 * selectable-row count). Those structural changes bump this counter with
	 * the same dedupe guards the old `selectionVersion` store used.
	 */
	selectionEpoch: number;
	/**
	 * Counter for DOM-measurement-driven width invalidation (container
	 * resizes, header measurements, resize sessions). Resolved widths live in
	 * plain caches, so width consumers read `void ctx.widthEpoch`.
	 */
	widthEpoch: number;
	createInstanceToken: (prefix: string) => string;
	selectionMode: DataGridSelectionMode;
	keyboardNavigation: DataGridKeyboardNavigation;
	selectionBehavior: DataGridSelectionBehavior;
	disabledBehavior: DataGridDisabledBehavior;
	disallowEmptySelection: boolean;
	selectionUnavailableDescriptionId: string;
	disabledKeys: Set<DataGridSelectionKey>;
	focusedCellKey: string | null;
	focusVisible: boolean;
	sortDescriptor: DataGridSortDescriptor | undefined;
	resizingColumnId: string | null;
	/** Whether the table is in a right-to-left context. It follows a `dir` that changes. */
	isRightToLeft: boolean;
	registerColumn: (column: DataGridColumnMetadata) => void;
	unregisterColumn: (token: string) => void;
	registerColumnResizer: (columnToken: string) => void;
	unregisterColumnResizer: (columnToken: string) => void;
	getColumnCount: () => number;
	getVisibleColumnCount: () => number;
	getColumnAt: (index: number) => DataGridColumnMetadata | undefined;
	getColumnLayoutAt: (index: number) => DataGridColumnLayoutEntry;
	getColumnIndexByToken: (token: string) => number;
	getVisibleColumnIndexByToken: (token: string) => number;
	getColumnTextValue: (columnId: string) => string | undefined;
	getColumnWidth: (columnId: string) => number | undefined;
	getColumnWidthStyle: (columnId: string) => string | undefined;
	/** One width rule per visible column, matching the header and body cells that carry its token. */
	/** Names the table on the page; set once by `DataGrid.Root` before its columns register. */
	setInstanceId: (id: string) => void;
	/** What a cell of the column carries so the table's width rules find it, and no other table's. */
	getColumnKey: (token: string) => string;
	getColumnWidthRules: () => string;
	/** The declaration block of each visible column's width rule, by the key its cells carry. */
	getColumnWidthDeclarations: () => Map<string, string>;
	/** The inline width of a cell that stands in for `count` columns from `first` (`DataGrid.Cell`'s `span`). */
	getColumnSpanStyle: (first: number, count: number) => string;
	hasAuthoredColumnWidthSpec: (columnId: string) => boolean;
	getColumnMinWidth: (columnId: string) => number | undefined;
	getColumnMaxWidth: (columnId: string) => number | undefined;
	getColumnPin: (columnId: string) => DataGridColumnPin | undefined;
	getColumnPinState: (columnId: string) => DataGridColumnPinState | null;
	/**
	 * Body cells hand the table their element, and the table answers their events from one listener
	 * (see `findCellHandle`) instead of each cell holding handlers of its own.
	 */
	registerCellHandle: (element: HTMLElement, handle: DataGridCellHandle) => void;
	unregisterCellHandle: (element: HTMLElement) => void;
	findCellHandle: (target: EventTarget | null) => DataGridCellHandle | undefined;
	registerColumnSortTrigger: (columnToken: string) => void;
	unregisterColumnSortTrigger: (columnToken: string) => void;
	isColumnHidden: (columnId: string) => boolean;
	isColumnResizable: (columnId: string) => boolean;
	getColumnWidths: () => Map<string, DataGridColumnWidth>;
	getVisibleColumnWidths: () => Map<string, DataGridColumnWidth>;
	getResolvedVisibleColumnWidths: () => Map<string, number>;
	hasRelativeVisibleColumnWidths: () => boolean;
	refreshMeasuredLayout: () => void;
	notifyLayoutChange: () => void;
	setColumnWidths: (widths?: Iterable<readonly [string, DataGridColumnWidth]>) => void;
	setColumnWidth: (columnId: string, width: number) => void;
	setHiddenColumns: (columnIds?: Iterable<string>) => void;
	measureColumnContentWidth: (columnId: string) => number | undefined;
	startColumnResize: (columnId: string) => void;
	/** With `restore`, the widths go back to what they were before the resize. */
	endColumnResize: (restore?: boolean) => void;
	suppressHeaderClickOnce: () => void;
	consumeHeaderClickSuppression: () => boolean;
	hasResizableColumns: () => boolean;
	registerRow: (row: DataGridRowRegistration) => void;
	unregisterRow: (token: string) => void;
	/**
	 * Calls `callback` when the children of `element` (the body or a row) change, and returns the
	 * function that stops it. The table has one `MutationObserver` for all of them.
	 */
	observeRowChildren: (element: HTMLElement, callback: () => void) => () => void;
	/** The rows of a body without `items` changed their order, which registers nothing. */
	notifyBodyRowsMoved: () => void;
	/** Notes the element that has the focus. `null` when the focus is not in the table. */
	setFocusedElement: (element: HTMLElement | null) => void;
	/**
	 * The key of the body row with the focus, or with a control that has it. A virtualized body
	 * keeps this row in the page.
	 */
	readonly focusedBodyRowId: DataGridSelectionKey | undefined;
	/** Gives the focus back when the rows or the columns that just changed took it. */
	settleFocus: () => void;
	/**
	 * Presses the body row that holds `target` as a double click does. `DataGrid.Root` listens once
	 * for `dblclick` and passes what it hit here, instead of every cell carrying a listener.
	 */
	pressRowFromDoubleClick: (target: Element) => void;
	setLogicalBodyRows: (ids?: Iterable<DataGridSelectionKey>) => void;
	/**
	 * Declares which logical body rows are section rows. `DataGrid.Body` calls it
	 * from `isSectionItem`, so section rows a virtualizer has not mounted are
	 * still kept out of select-all and range selection.
	 */
	setSectionRowKeys: (ids?: Iterable<DataGridSelectionKey>) => void;
	isSectionRowKey: (id: DataGridSelectionKey | undefined) => boolean;
	markBodyRowsInitialized: () => void;
	getHeaderRowCount: () => number;
	getBodyRowCount: () => number;
	getLogicalBodyRowCount: () => number;
	/** `id` is the key of the row now: with `recycle`, the registration gets it a moment later. */
	getRowAriaIndex: (token: string, id?: DataGridSelectionKey) => number | undefined;
	/** The place of a key in the `items` of the body, or `-1`. */
	getLogicalBodyRowIndex: (id: DataGridSelectionKey) => number;
	isRowSelected: (id: DataGridSelectionKey | undefined) => boolean;
	isRowFocused: (token: string) => boolean;
	isRowFocusTarget: (token: string) => boolean;
	getRowFocusEdge: (token: string) => DataGridRowFocusEdge | null;
	isRowDisabled: (id: DataGridSelectionKey | undefined, localDisabled?: boolean) => boolean;
	isRowSelectionDisabled: (
		id: DataGridSelectionKey | undefined,
		localDisabled?: boolean
	) => boolean;
	isRowActionDisabled: (id: DataGridSelectionKey | undefined, localDisabled?: boolean) => boolean;
	isRowActionable: (id: DataGridSelectionKey | undefined, localDisabled?: boolean) => boolean;
	hasSelectableRows: () => boolean;
	getSelectionCheckboxState: () => DataGridSelectionCheckboxState;
	registerCell: (cell: DataGridCellRegistration) => void;
	unregisterCell: (key: string) => void;
	isCellFocused: (key: string) => boolean;
	isCellTabStop: (key: string) => boolean;
	/** Whether the cell is the tab stop of a table that does not have the focus. */
	isDefaultTabStop: (key: string) => boolean;
	isRowTabStop: (token: string) => boolean;
	focusCellByKey: (key: string | null) => void;
	focusRowByToken: (token: string, edge: DataGridRowFocusEdge) => void;
	pressRow: (
		id: DataGridSelectionKey | undefined,
		source: DataGridRowPressSource,
		interaction?: DataGridSelectionInteraction,
		localDisabled?: boolean
	) => void;
	setFocusedCell: (key: string | null) => void;
	setFocusedRow: (token: string | null, edge?: DataGridRowFocusEdge) => void;
	setFocusVisible: (visible: boolean) => void;
	moveFocus: (
		direction: 'up' | 'down' | 'left' | 'right',
		interaction?: DataGridSelectionInteraction
	) => void;
	moveToRowStart: () => void;
	moveToRowEnd: () => void;
	moveToBodyRowStart: () => void;
	moveToBodyRowEnd: () => void;
	moveToGridStart: () => void;
	moveToGridEnd: () => void;
	/** Moves the focus one page of rows up or down, over every body row, mounted or not. */
	moveFocusByPage: (direction: 'up' | 'down', interaction?: DataGridSelectionInteraction) => void;
	/** Registers the scroller of the body. `null` when the body leaves. */
	setBodyScroller: (scroller: DataGridBodyScroller | null) => void;
	toggleRowSelection: (id: DataGridSelectionKey | undefined) => void;
	selectAllRows: () => void;
	deselectAllRows: () => void;
	setSelection: (keys: Iterable<DataGridSelectionKey>) => void;
	setSelectionMode: (mode: DataGridSelectionMode) => void;
	setKeyboardNavigation: (navigation: DataGridKeyboardNavigation) => void;
	setSelectionBehavior: (behavior: DataGridSelectionBehavior) => void;
	setDisabledBehavior: (behavior: DataGridDisabledBehavior) => void;
	setDisallowEmptySelection: (disallow: boolean) => void;
	setDisabledKeys: (keys?: Iterable<DataGridSelectionKey>) => void;
	setRowActionHandler: (handler?: DataGridRowActionHandler) => void;
	setSortDescriptor: (descriptor: DataGridSortDescriptor | undefined) => void;
	toggleSort: (columnId: string) => void;
	isColumnSortable: (columnId: string) => boolean;
	getSortDirection: (columnId: string) => DataGridSortDirection | undefined;
};

export type DataGridSectionContext = {
	section: DataGridSectionKind;
	/** The offset, in px, of a virtualized body row from the top of the body, by its id. */
	rowTop?: (id: DataGridSelectionKey | undefined) => number | undefined;
};

export type DataGridRowContext = {
	rowToken: string;
	section: DataGridSectionKind;
	rowId?: DataGridSelectionKey;
	isDisabled: boolean;
	/** The text that names the row for assistive technology. */
	textValue?: string;
	rowState: {
		readonly isSelected: boolean;
		readonly isAriaDisabled: boolean;
		readonly isSelectionDisabled: boolean;
		readonly isActionable: boolean;
		/**
		 * A cell asks the table for its focus only in the row that holds it. When each cell asked, a
		 * move of the focus ran again in all the cells of the table. In a row that does not say it,
		 * the cells always ask.
		 */
		readonly holdsTabStop?: boolean;
		/** Selection is on, the row is not disabled, but this row cannot be selected. */
		readonly isSelectionUnavailable: boolean;
	};
	/**
	 * Counter bumped when the row's cell order changes (cells register /
	 * unregister or the row's DOM children are reordered). Cell indexes are
	 * resolved against the live DOM, so index reads stay epoch-mediated.
	 */
	cellOrderEpoch: number;
	registerCellToken: (token: string, getElement?: () => HTMLElement | undefined) => void;
	unregisterCellToken: (token: string) => void;
	getCellIndex: (token: string) => number;
};

export type DataGridColumnContext = {
	token: string;
	id: string;
	isHidden: boolean;
	isRowHeader: boolean;
	textValue?: string;
	width?: DataGridColumnWidth;
	defaultWidth?: DataGridColumnWidth;
	minWidth?: number;
	maxWidth?: number;
	pin?: DataGridColumnPin;
};

export type DataGridCellContext = {
	cellKey: string;
	registerFocusDelegate: (getElement: () => HTMLElement | undefined) => void;
	unregisterFocusDelegate: () => void;
	notifyResizerPresent?: () => void;
	notifyResizerRemoved?: () => void;
};

export function createDataGridContext(options: CreateDataGridContextOptions = {}): DataGridContext {
	// Fine-grained reactive state. `selectedKeys` is always replaced (never
	// mutated in place), so a plain `Set` inside `$state` is enough; the
	// in-place-mutated collections use SvelteSet/SvelteMap instead.
	let selectionMode = $state(options.selectionMode ?? 'none');
	let keyboardNavigation = $state(options.keyboardNavigation ?? 'grid');
	let selectionBehavior = $state(options.selectionBehavior ?? 'toggle');
	let disabledBehavior = $state(options.disabledBehavior ?? 'all');
	let disallowEmptySelection = $state(options.disallowEmptySelection ?? false);
	let onRowAction = $state(options.onRowAction);
	let sortDescriptor = $state.raw(options.initialSortDescriptor);
	let focusedCellKey = $state<string | null>(null);
	let focusedRowTarget = $state<{ rowToken: string; edge: DataGridRowFocusEdge } | null>(null);
	let focusVisible = $state(false);
	let selectedKeys = $state.raw<ReadonlySet<DataGridSelectionKey>>(
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see above
		new Set(options.initialSelectedKeys)
	);
	let selectionAnchorKey = $state<DataGridSelectionKey | null>(null);
	const disabledKeys = new SvelteSet<DataGridSelectionKey>(options.disabledKeys ?? []);
	const hiddenColumnIds = new SvelteSet<string>(options.initialHiddenColumns ?? []);
	let resizingColumnId = $state<string | null>(null);
	let resizeSession: {
		activeColumnId: string;
		flexibleTailColumnId?: string;
		flexibleTailRestoreWidth?: DataGridColumnWidth;
		baselineWidths: Map<string, number>;
		baselineAvailableDataGridWidth: number;
		baselineTotalWidth: number;
	} | null = null;
	let widthsBeforeResize: Iterable<readonly [string, DataGridColumnWidth]> = [];
	let suppressNextHeaderClick = false;

	const columns = new SvelteMap<string, DataGridColumnMetadata>();
	const columnIds = new SvelteMap<string, string>();
	const columnOrder: string[] = [];
	const columnsWithSortTriggers = new SvelteSet<string>();
	const columnsWithResizers = new SvelteSet<string>();
	let resizerLayoutReady = false;
	const columnWidths = new SvelteMap<string, DataGridColumnWidth>(
		options.initialColumnWidths ?? []
	);
	// Plain, not reactive: the epochs below say that a row or a cell came, changed or left. As
	// reactive maps, each registration marked every part of the table that had read one, thus the
	// time to mount a table grew with the square of its cells.
	/* eslint-disable svelte/prefer-svelte-reactivity */
	const rows = new Map<string, DataGridRowRegistration>();
	const headerRowOrder = new Set<string>();
	const bodyRowOrder = new Set<string>();
	const cells = new Map<string, DataGridCellRegistration>();
	// Cell keys grouped by row, so dropping a row does not have to scan every
	// registered cell. Virtualized scrolling unmounts rows continuously, and a
	// full scan there costs (rows unmounted x total cells) per frame.
	const cellKeysByRowToken = new Map<string, Set<string>>();
	/* eslint-enable svelte/prefer-svelte-reactivity */
	let bodyRowsInitialized = false;
	let selectableBodyRowCount = 0;
	let logicalBodyRowIds: DataGridSelectionKey[] | null = null;
	let logicalBodyRowIndexCache: Map<DataGridSelectionKey, number> | null = null;
	// Section row keys come from two places: the section rows that registered
	// (kept after they unmount, so a virtualizer scrolling them away does not
	// make them selectable again) and the keys `DataGrid.Body` declares up front.
	const registeredSectionRowKeys = new SvelteSet<DataGridSelectionKey>();
	const declaredSectionRowKeys = new SvelteSet<DataGridSelectionKey>();
	let orderedRowTokensCache: { header: string[] | null; body: string[] | null } = {
		header: null,
		body: null
	};
	/** The place of each row, the header rows first. */
	let rowIndexCache: Map<string, number> | null = null;
	let orderedColumnTokensCache: string[] | null = null;
	let visibleOrderedColumnTokensCache: string[] | null = null;
	let visibleColumnIndexByTokenCache: Map<string, number> | null = null;
	let columnLayoutByIndexCache: DataGridColumnLayoutEntry[] | null = null;
	let columnWidthsCache: Map<string, DataGridColumnWidth> | null = null;
	let visibleColumnWidthsCache: Map<string, DataGridColumnWidth> | null = null;
	let resolvedVisibleColumnWidthsCache: Map<string, number> | null = null;
	let measuredDataGridWidthCache: number | undefined;
	let hasMeasuredDataGridWidthCache = false;
	let navigableCellsCache: Array<{
		cell: DataGridCellRegistration;
		coord: DataGridGridCoord;
	}> | null = null;
	let rowsWithCellsCache: Map<number, { col: number; key: string; element: HTMLElement }[]> | null =
		null;
	// The tab stop of a table that does not have the focus: a cell, or with row navigation and no
	// header, a row. State, so that only the two parts that it goes from and to follow it.
	let defaultFocusKey = $state<string | null>(null);
	let defaultFocusRow = $state<string | null>(null);

	// Counter-based epochs (deliberately NOT fine-grained): they broadcast that
	// the plain, performance-critical caches above were invalidated. Layout and
	// width are driven by event-like sources (registration/DOM order,
	// MutationObserver, container-resize measurements); selection keeps a
	// structural epoch because select-all state depends on the plain row
	// registries. Focus, sort and resize state are fine-grained `$state` and
	// need no counters.
	let layoutEpoch = $state(0);
	let selectionEpoch = $state(0);
	let widthEpoch = $state(0);
	// Plain Map on purpose. These counters only ever mint unique tokens; nothing
	// reads them reactively. As a SvelteMap every row and every cell created a
	// reactive source on mount — hundreds per scroll tick — and in dev each of
	// those costs a stack capture (`get_stack` was 58% of mount in the profile).
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see the note above: reactive here cost 58% of mount time.
	const instanceCounters = new Map<string, number>();
	const selectionUnavailableDescriptionId = `${options.instanceId ?? createInstanceToken('root')}-selection-unavailable`;
	setSelectedKeys(selectedKeys);

	function createInstanceToken(prefix: string) {
		const nextCount = (instanceCounters.get(prefix) ?? 0) + 1;
		instanceCounters.set(prefix, nextCount);
		return `datagrid-${prefix}-${nextCount}`;
	}

	function invalidateLayoutCaches() {
		orderedRowTokensCache = { header: null, body: null };
		rowIndexCache = null;
		orderedColumnTokensCache = null;
		visibleOrderedColumnTokensCache = null;
		visibleColumnIndexByTokenCache = null;
		columnLayoutByIndexCache = null;
		columnWidthsCache = null;
		visibleColumnWidthsCache = null;
		resolvedVisibleColumnWidthsCache = null;
		measuredDataGridWidthCache = undefined;
		hasMeasuredDataGridWidthCache = false;
		navigableCellsCache = null;
		rowsWithCellsCache = null;
	}

	function invalidateBodyStructureCaches() {
		orderedRowTokensCache = {
			header: orderedRowTokensCache.header,
			body: null
		};
		rowIndexCache = null;
		navigableCellsCache = null;
		rowsWithCellsCache = null;
	}

	let layoutNotifyScheduled = false;
	let selectionNotifyScheduled = false;
	let widthNotifyScheduled = false;
	let bodyStructureInvalidationScheduled = false;

	function scheduleBodyStructureCacheInvalidation() {
		if (bodyStructureInvalidationScheduled) return;
		bodyStructureInvalidationScheduled = true;
		queueMicrotask(() => {
			bodyStructureInvalidationScheduled = false;
			invalidateBodyStructureCaches();
			syncDefaultFocus();
		});
	}

	function syncResizerLayoutReady(nextReady: boolean) {
		if (resizerLayoutReady === nextReady) return;
		resizerLayoutReady = nextReady;
		invalidateLayoutCaches();
		layoutEpoch += 1;
		notifyWidth();
	}

	function scheduleLayoutEpoch() {
		if (layoutNotifyScheduled) return;
		layoutNotifyScheduled = true;
		queueMicrotask(() => {
			layoutNotifyScheduled = false;
			syncDefaultFocus();
			layoutEpoch += 1;
		});
	}

	function notifyLayout() {
		invalidateLayoutCaches();
		scheduleLayoutEpoch();
	}

	/**
	 * The body's rows changed (one added, one removed, the order of the items), and nothing about
	 * the columns did. Only the caches built from the rows go, so their aria indexes and the
	 * navigation are worked out again; the column layout and the widths stay.
	 *
	 * `notifyLayout` threw those away too, and the next read of a width re-measured the table:
	 * a `getBoundingClientRect` that forced a synchronous layout of every row on each line added
	 * to an editable sheet, which grew with the sheet. The container's own size still reaches the
	 * widths through `refreshMeasuredLayout`, which the root's `ResizeObserver` calls — including
	 * when a vertical scrollbar appears because the rows outgrew the box.
	 */
	function notifyBodyLayout() {
		invalidateBodyStructureCaches();
		scheduleLayoutEpoch();
	}

	function notifySelection() {
		if (!selectionNotifyScheduled) {
			selectionNotifyScheduled = true;
			queueMicrotask(() => {
				selectionNotifyScheduled = false;
				selectionEpoch += 1;
			});
		}
	}

	function notifyWidth() {
		columnWidthsCache = null;
		visibleColumnWidthsCache = null;
		resolvedVisibleColumnWidthsCache = null;
		// The measured *container* width is deliberately NOT invalidated here.
		// It is the stable reference fr/% resolution is built on (see
		// `getMeasuredDataGridWidth`), and setting a column width cannot change it —
		// only a real container/window resize can, which arrives through
		// `refreshMeasuredLayout`. Clearing it on every width write made each
		// resize frame re-run `getBoundingClientRect` + `getComputedStyle`
		// immediately after writing new widths: a forced synchronous layout per
		// frame, which profiled as ~87% of the column-drag cost.
		if (!widthNotifyScheduled) {
			widthNotifyScheduled = true;
			queueMicrotask(() => {
				widthNotifyScheduled = false;
				widthEpoch += 1;
			});
		}
	}

	function notifyWidthImmediately() {
		columnWidthsCache = null;
		visibleColumnWidthsCache = null;
		resolvedVisibleColumnWidthsCache = null;
		measuredDataGridWidthCache = undefined;
		hasMeasuredDataGridWidthCache = false;
		widthEpoch += 1;
		// Not `flushSync(fn)`: see `updateMetrics` in the body.
		flushSync();
	}

	function refreshMeasuredLayout() {
		notifyWidthImmediately();
	}

	function notifyLayoutChange() {
		notifyLayout();
	}

	function parseColumnWidth(
		width: DataGridColumnWidth | undefined
	): ParsedDataGridColumnWidth | undefined {
		if (typeof width === 'number') {
			return Number.isFinite(width) ? { unit: 'px', value: width } : undefined;
		}

		if (typeof width === 'string') {
			const match = width.trim().match(/^(\d+(?:\.\d+)?)(px|%|fr)$/i);
			if (!match) return undefined;
			const next = Number(match[1]);
			if (!Number.isFinite(next)) return undefined;
			const unit = match[2].toLowerCase() as ParsedDataGridColumnWidth['unit'];
			return { unit, value: next };
		}

		return undefined;
	}

	function normalizeColumnWidth(width: DataGridColumnWidth | undefined) {
		const parsed = parseColumnWidth(width);
		if (!parsed) return undefined;
		if (parsed.unit === 'px') {
			return typeof width === 'number' ? width : (`${parsed.value}px` as const);
		}
		if (parsed.unit === '%') {
			return `${parsed.value}%` as const;
		}
		return `${parsed.value}fr` as const;
	}

	function isRelativeColumnWidth(width: DataGridColumnWidth | undefined) {
		const parsed = parseColumnWidth(width);
		return parsed ? parsed.unit !== 'px' : false;
	}

	function getColumnRegistrationById(columnId: string) {
		const token = columnIds.get(columnId);
		return token ? columns.get(token) : undefined;
	}

	function isColumnHidden(columnId: string) {
		return hiddenColumnIds.has(columnId);
	}

	function getColumnMinWidth(columnId: string) {
		const registration = getColumnRegistrationById(columnId);
		if (!registration) return undefined;
		if (registration.minWidth !== undefined) return registration.minWidth;
		if (
			!isColumnResizable(columnId) &&
			!isRelativeColumnWidth(getEffectiveColumnWidthSpec(columnId))
		) {
			return undefined;
		}
		return getColumnWidthBounds(columnId).minWidth;
	}

	function getColumnMaxWidth(columnId: string) {
		return getColumnRegistrationById(columnId)?.maxWidth;
	}

	function getColumnPin(columnId: string) {
		return getColumnRegistrationById(columnId)?.pin;
	}

	function getColumnPinState(columnId: string): DataGridColumnPinState | null {
		const side = getColumnPin(columnId);
		if (!side || isColumnHidden(columnId)) return null;

		const resolvedWidths = getResolvedVisibleColumnWidths();
		const visibleColumns = getVisibleOrderedColumnTokens()
			.map((token) => columns.get(token))
			.filter((column): column is DataGridColumnMetadata => column !== undefined);
		const targetIndex = visibleColumns.findIndex((column) => column.id === columnId);
		if (targetIndex < 0) return null;

		let offset = 0;
		let isEdge = true;
		for (let index = 0; index < visibleColumns.length; index += 1) {
			if (index === targetIndex) continue;
			if (getColumnPin(visibleColumns[index].id) !== side) continue;
			// Columns pinned to the same side that sit *between* this column and its
			// edge contribute their resolved width to the offset; any same-side pin on
			// the inner flank means this column is not the group's edge.
			const isAhead = side === 'left' ? index < targetIndex : index > targetIndex;
			if (isAhead) {
				offset += resolvedWidths.get(visibleColumns[index].id) ?? 0;
			} else {
				isEdge = false;
			}
		}

		return { side, offset, isEdge };
	}

	// A cache per column, valid for one layout and one width epoch. Without it a pinned cell asks
	// for the offset at each attribute it sets, and every ask walks the columns.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a cache, not state: the epochs announce change
	const cellPinStates = new Map<string, DataGridColumnPinState | null>();
	let cellPinStatesEpoch = '';

	function getCellPinState(column: DataGridColumnLayoutEntry): DataGridColumnPinState | null {
		const columnId = column.column?.id;
		if (!columnId || !column.column?.pin) return null;
		void widthEpoch;
		const epoch = `${layoutEpoch}:${widthEpoch}`;
		if (cellPinStatesEpoch !== epoch) {
			cellPinStates.clear();
			cellPinStatesEpoch = epoch;
		}
		if (!cellPinStates.has(columnId)) cellPinStates.set(columnId, getColumnPinState(columnId));
		return cellPinStates.get(columnId) ?? null;
	}

	// Plain map: it is a lookup from an element to its cell, not state.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup index, not state
	const cellHandles = new Map<Node, DataGridCellHandle>();

	function registerCellHandle(element: HTMLElement, handle: DataGridCellHandle) {
		cellHandles.set(element, handle);
	}

	function unregisterCellHandle(element: HTMLElement) {
		cellHandles.delete(element);
	}

	function findCellHandle(target: EventTarget | null) {
		let node = target instanceof Node ? target : null;
		while (node) {
			const handle = cellHandles.get(node);
			if (handle) return handle;
			node = node.parentNode;
		}
		return undefined;
	}

	function getFixedColumnWidthSpec(columnId: string) {
		return normalizeColumnWidth(getColumnRegistrationById(columnId)?.width);
	}

	function getManagedColumnWidthSpec(columnId: string) {
		return normalizeColumnWidth(columnWidths.get(columnId));
	}

	function getDefaultColumnWidthSpec(columnId: string) {
		return normalizeColumnWidth(getColumnRegistrationById(columnId)?.defaultWidth);
	}

	function hasAuthoredColumnWidthSpec(columnId: string) {
		return (
			getFixedColumnWidthSpec(columnId) !== undefined ||
			getManagedColumnWidthSpec(columnId) !== undefined ||
			getDefaultColumnWidthSpec(columnId) !== undefined
		);
	}

	function getEffectiveColumnWidthSpec(columnId: string) {
		const fixedWidth = getFixedColumnWidthSpec(columnId);
		if (fixedWidth !== undefined) {
			return fixedWidth;
		}

		const managedWidth = getManagedColumnWidthSpec(columnId);
		if (managedWidth !== undefined) {
			return managedWidth;
		}

		const defaultWidth = getDefaultColumnWidthSpec(columnId);
		if (defaultWidth !== undefined) {
			return defaultWidth;
		}

		// The server resolves an implicit column the way the browser will (see
		// `getMeasuredDataGridWidth`), so it reads the resizers registered so far as ready.
		return (resizerLayoutReady || !IS_BROWSER) && columnsWithResizers.size > 0
			? ('1fr' as const)
			: undefined;
	}

	function getMeasuredDataGridWidth() {
		// The server has no box to measure. It resolves `%` columns as if the table had no room
		// left for them, which puts each one at its `minWidth`: that is where the browser
		// settles them for a table wider than its box, and it does not depend on the columns
		// that have not registered yet when an early header cell serializes. An `fr` column is
		// not resolved there: its rule is the `calc()` the browser writes once it measures (see
		// `getColumnWidthStyle`), so it fills its box from the first paint.
		if (!IS_BROWSER) return 0;

		if (hasMeasuredDataGridWidthCache) {
			return measuredDataGridWidthCache;
		}

		const tableCell = getCellElement();
		const tableElement = tableCell?.closest<HTMLElement>('[role="grid"]');
		const tableWidth = tableElement?.getBoundingClientRect().width;
		const containerElement = tableElement?.parentElement;
		const containerClientWidth = containerElement?.clientWidth;
		const containerStyle = containerElement ? getComputedStyle(containerElement) : undefined;
		const containerPaddingLeft = Number.parseFloat(containerStyle?.paddingLeft ?? '0');
		const containerPaddingRight = Number.parseFloat(containerStyle?.paddingRight ?? '0');
		const containerWidth =
			containerClientWidth !== undefined && Number.isFinite(containerClientWidth)
				? containerClientWidth - containerPaddingLeft - containerPaddingRight
				: undefined;
		// Use the container width as the stable reference for fr/% resolution.
		// Using Math.max(table, container) causes a feedback loop during resize:
		// the table grows → measurement returns more → fr columns get more space →
		// the table grows further. The container width is stable and represents
		// the actual available space the table should fill.
		const width = containerWidth ?? tableWidth;
		if (width === undefined || width <= 0 || !Number.isFinite(width)) {
			hasMeasuredDataGridWidthCache = true;
			measuredDataGridWidthCache = undefined;
			return undefined;
		}

		measuredDataGridWidthCache = Math.round(width);
		hasMeasuredDataGridWidthCache = true;
		return measuredDataGridWidthCache;
	}

	function getColumnWidthBounds(columnId: string) {
		const registration = getColumnRegistrationById(columnId);
		const fixedWidth = parseColumnWidth(registration?.width);
		const minWidth =
			registration?.minWidth ??
			(fixedWidth?.unit === 'px'
				? Math.min(fixedWidth.value, DEFAULT_DATAGRID_COLUMN_MIN_WIDTH)
				: DEFAULT_DATAGRID_COLUMN_MIN_WIDTH);

		return {
			minWidth,
			maxWidth: registration?.maxWidth
		};
	}

	function clampColumnWidth(columnId: string, width: number) {
		const { minWidth, maxWidth } = getColumnWidthBounds(columnId);
		let next = Math.round(width);
		if (Number.isNaN(next) || !Number.isFinite(next)) {
			next = minWidth;
		}
		next = Math.max(minWidth, next);
		if (maxWidth !== undefined) {
			next = Math.min(maxWidth, next);
		}
		return next;
	}

	function resolveRelativeColumnWidthAllocations(
		entries: Array<{ columnId: string; index: number; exactWidth: number }>,
		targetTotal: number
	) {
		const allocations: RelativeColumnWidthAllocation[] = entries.map((entry) => {
			const { minWidth, maxWidth } = getColumnWidthBounds(entry.columnId);
			return {
				...entry,
				width: clampColumnWidth(entry.columnId, entry.exactWidth),
				minWidth,
				maxWidth,
				remainder: entry.exactWidth - Math.floor(entry.exactWidth)
			};
		});

		return distributeRoundedWidths(allocations, targetTotal);
	}

	function hasResizableColumns() {
		for (const column of columns.values()) {
			if (isColumnResizable(column.id)) return true;
		}
		return false;
	}

	function registerColumnResizer(columnToken: string) {
		if (columnsWithResizers.has(columnToken)) return;
		columnsWithResizers.add(columnToken);
		if (IS_BROWSER) {
			syncResizerLayoutReady(true);
			return;
		}
		resizerLayoutReady = false;
		invalidateLayoutCaches();
		layoutEpoch += 1;
		notifyWidth();
	}

	function unregisterColumnResizer(columnToken: string) {
		if (!columnsWithResizers.delete(columnToken)) return;
		if (IS_BROWSER) {
			syncResizerLayoutReady(columnsWithResizers.size > 0);
			return;
		}
		resizerLayoutReady = false;
		invalidateLayoutCaches();
		layoutEpoch += 1;
		notifyWidth();
	}

	function sameColumnMetadata(left: DataGridColumnMetadata, right: DataGridColumnMetadata) {
		return (
			left.token === right.token &&
			left.id === right.id &&
			left.isRowHeader === right.isRowHeader &&
			left.textValue === right.textValue &&
			left.width === right.width &&
			left.defaultWidth === right.defaultWidth &&
			left.minWidth === right.minWidth &&
			left.maxWidth === right.maxWidth &&
			left.pin === right.pin
		);
	}

	function sameRowRegistration(left: DataGridRowRegistration, right: DataGridRowRegistration) {
		return (
			left.token === right.token &&
			left.section === right.section &&
			left.id === right.id &&
			left.disabled === right.disabled &&
			left.isSection === right.isSection &&
			left.element === right.element
		);
	}

	function sameCellRegistration(left: DataGridCellRegistration, right: DataGridCellRegistration) {
		return (
			left.key === right.key &&
			left.rowToken === right.rowToken &&
			left.section === right.section &&
			left.columnIndex === right.columnIndex &&
			left.columnToken === right.columnToken &&
			left.element === right.element &&
			left.focusDelegate === right.focusDelegate &&
			left.spansRow === right.spansRow
		);
	}

	type ResolvedCellTarget = DataGridCellRegistration;

	function resolveCellTargetByKey(key: string | null) {
		return key ? (cells.get(key) ?? null) : null;
	}

	function getRowCells(rowToken: string) {
		const rowCells: ResolvedCellTarget[] = [];
		for (const key of cellKeysByRowToken.get(rowToken) ?? []) {
			const cell = cells.get(key);
			if (cell) rowCells.push(cell);
		}
		return rowCells;
	}

	/** The element of any cell: it is the way to the element of the table. */
	function getCellElement() {
		for (const { element } of cells.values()) {
			if (element) return element;
		}
		return undefined;
	}

	function registerColumn(column: DataGridColumnMetadata) {
		const existing = columns.get(column.token);
		const alreadyOrdered = columnOrder.includes(column.token);
		if (existing && sameColumnMetadata(existing, column) && alreadyOrdered) return;
		if (existing && existing.id !== column.id && columnIds.get(existing.id) === column.token) {
			columnIds.delete(existing.id);
		}
		columns.set(column.token, column);
		columnIds.set(column.id, column.token);
		if (!alreadyOrdered) {
			columnOrder.push(column.token);
		}
		notifyLayout();
	}

	function unregisterColumn(token: string) {
		const column = columns.get(token);
		if (column && columnIds.get(column.id) === token) {
			columnIds.delete(column.id);
		}
		columns.delete(token);
		columnsWithSortTriggers.delete(token);
		columnsWithResizers.delete(token);
		const index = columnOrder.indexOf(token);
		if (index >= 0) {
			columnOrder.splice(index, 1);
		}
		notifyLayout();
	}

	function registerColumnSortTrigger(columnToken: string) {
		if (columnsWithSortTriggers.has(columnToken)) return;
		columnsWithSortTriggers.add(columnToken);
		notifyLayout();
	}

	function unregisterColumnSortTrigger(columnToken: string) {
		if (!columnsWithSortTriggers.delete(columnToken)) return;
		notifyLayout();
	}

	function getHeaderCells() {
		return [...headerRowOrder].flatMap(getRowCells);
	}

	function getOrderedColumnTokens() {
		if (orderedColumnTokensCache) return orderedColumnTokensCache;

		// Pre-build a lookup from columnToken → header cell element to avoid
		// O(columns × cells) scanning inside the comparator.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see `getRowsWithCells`.
		const headerElementByToken = new Map<string, HTMLElement>();
		for (const cell of getHeaderCells()) {
			if (cell.columnToken && cell.element) {
				headerElementByToken.set(cell.columnToken, cell.element);
			}
		}

		const orderedColumnTokens = [...columnOrder].sort((leftToken, rightToken) => {
			const leftCell = headerElementByToken.get(leftToken);
			const rightCell = headerElementByToken.get(rightToken);

			if (!leftCell || !rightCell) {
				return columnOrder.indexOf(leftToken) - columnOrder.indexOf(rightToken);
			}

			if (leftCell === rightCell) return 0;
			const position = leftCell.compareDocumentPosition(rightCell);
			if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
			if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
			return columnOrder.indexOf(leftToken) - columnOrder.indexOf(rightToken);
		});

		orderedColumnTokensCache = orderedColumnTokens;

		return orderedColumnTokens;
	}

	function getColumnCount() {
		return getOrderedColumnTokens().length;
	}

	function getVisibleOrderedColumnTokens() {
		if (visibleOrderedColumnTokensCache) return visibleOrderedColumnTokensCache;
		const visibleOrderedColumnTokens = getOrderedColumnTokens().filter((token) => {
			const column = columns.get(token);
			return column ? !isColumnHidden(column.id) : false;
		});

		visibleOrderedColumnTokensCache = visibleOrderedColumnTokens;

		return visibleOrderedColumnTokens;
	}

	function getVisibleColumnCount() {
		return getVisibleOrderedColumnTokens().length;
	}

	function getVisibleColumnIndexByTokenMap() {
		if (visibleColumnIndexByTokenCache) return visibleColumnIndexByTokenCache;

		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see `getRowsWithCells`.
		const visibleColumnIndexByToken = new Map(
			getVisibleOrderedColumnTokens().map((token, index) => [token, index])
		);

		visibleColumnIndexByTokenCache = visibleColumnIndexByToken;

		return visibleColumnIndexByToken;
	}

	function getColumnAt(index: number) {
		const token = getOrderedColumnTokens()[index];
		return token ? columns.get(token) : undefined;
	}

	// The width of a column is one rule, which its header cell and its body cells match by their
	// `data-column-token`. A resize then changes the rules of the columns that moved: the cells of
	// the others do not match them again. A column without a declared width shares what is left, and
	// with no floor of its own it may shrink under its content, as a fixed table layout did.
	// The key holds the table's id, so the rule does not depend on where the cell sits: two tables
	// on a page, or a table inside a cell of another, keep each its own widths.
	let instanceId = '';

	function getColumnKey(token: string) {
		return `${instanceId}:${token}`;
	}

	// One declaration block per visible column, keyed by the selector of its rule, and the one that
	// publishes the column widths for the fillers.
	function getColumnWidthDeclarations() {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a snapshot built per call, not state
		const declarations = new Map<string, string>();
		for (const token of getOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column || isColumnHidden(column.id)) continue;
			const width = getColumnWidthStyle(column.id);
			const minWidth = getColumnMinWidth(column.id);
			const maxWidth = getColumnMaxWidth(column.id);
			let block = width !== undefined ? `flex:0 0 auto;width:${width};` : 'flex:1 1 0%;';
			block += `min-width:${minWidth !== undefined ? `${minWidth}px` : '0'};`;
			if (maxWidth !== undefined) block += `max-width:${maxWidth}px;`;
			declarations.set(`[data-column-token="${getColumnKey(token)}"]`, block);
		}
		return declarations;
	}

	// Running totals of the column widths, in one derived for the table: a filler's width is the
	// difference of two of them, however many columns it spans, and no cell sums anything. A column
	// without a resolved width (fr or % before it is measured) shares what is left, as its rule
	// does: `grow` counts those, and `floor` is the width the filler keeps so it is never narrower
	// than the cells it replaces would have been.
	const columnTotals = $derived.by(measureColumnTotals);
	// A server of Svelte before 5.52 computes a `$derived` where it is declared, thus before the
	// columns register. A server makes the totals at the first filler instead.
	let serverTotals: ReturnType<typeof measureColumnTotals> | undefined;

	function measureColumnTotals() {
		void layoutEpoch;
		void widthEpoch;
		const resolved = getResolvedVisibleColumnWidths();
		const tokens = getOrderedColumnTokens();
		const width = [0];
		const grow = [0];
		const floor = [0];
		for (const token of tokens) {
			const column = columns.get(token);
			let w = 0;
			let g = 0;
			let f = 0;
			if (column && !isColumnHidden(column.id)) {
				const px = resolved.get(column.id);
				if (px !== undefined) {
					w = px;
					f = px;
				} else {
					g = 1;
					f = getColumnMinWidth(column.id) ?? 0;
				}
			}
			width.push(width[width.length - 1] + w);
			grow.push(grow[grow.length - 1] + g);
			floor.push(floor[floor.length - 1] + f);
		}
		return { width, grow, floor };
	}

	// The style of a cell standing in for `count` columns from `first`.
	function getColumnSpanStyle(first: number, count: number) {
		const { width, grow, floor } = browser
			? columnTotals
			: (serverTotals ??= measureColumnTotals());
		const end = Math.min(first + count, width.length - 1);
		const start = Math.min(first, end);
		return `box-sizing:border-box;flex:${grow[end] - grow[start]} 0 ${width[end] - width[start]}px;min-width:${floor[end] - floor[start]}px`;
	}

	function getColumnWidthRules() {
		let rules = '';
		for (const [key, block] of getColumnWidthDeclarations()) {
			rules += `${key}{${block}}`;
		}
		return rules;
	}

	function createLayoutEntry(
		column: DataGridColumnMetadata | undefined,
		isHidden: boolean,
		visibleColumnIndex: number
	): DataGridColumnLayoutEntry {
		const isRowHeader = column?.isRowHeader === true;
		const entry: DataGridColumnLayoutEntry = {
			column,
			isHidden,
			visibleColumnIndex,
			isRowHeader,
			role: isRowHeader ? 'rowheader' : 'gridcell',
			token: column ? getColumnKey(column.token) : undefined,
			get pin() {
				return getCellPinState(entry);
			}
		};
		return entry;
	}

	function getColumnLayoutAt(index: number) {
		if (!columnLayoutByIndexCache) {
			const visibleColumnIndexByToken = getVisibleColumnIndexByTokenMap();
			columnLayoutByIndexCache = getOrderedColumnTokens().map((token) => {
				const column = columns.get(token);
				if (!column) return createLayoutEntry(undefined, false, -1);
				return createLayoutEntry(
					column,
					isColumnHidden(column.id),
					visibleColumnIndexByToken.get(column.token) ?? -1
				);
			});
		}

		return columnLayoutByIndexCache[index] ?? createLayoutEntry(undefined, false, -1);
	}

	function getColumnIndexByToken(token: string) {
		return getOrderedColumnTokens().indexOf(token);
	}

	function getVisibleColumnIndexByToken(token: string) {
		return getVisibleColumnIndexByTokenMap().get(token) ?? -1;
	}

	function getColumnTextValue(columnId: string) {
		return getColumnRegistrationById(columnId)?.textValue;
	}

	function getColumnWidth(columnId: string) {
		const parsed = parseColumnWidth(getEffectiveColumnWidthSpec(columnId));
		if (!parsed) return undefined;

		if (!isColumnHidden(columnId)) {
			if (parsed.unit !== 'px') {
				return undefined;
			}
			return getResolvedVisibleColumnWidths().get(columnId);
		}

		return parsed?.unit === 'px' ? clampColumnWidth(columnId, parsed.value) : undefined;
	}

	function formatCssLength(length: number) {
		const rounded = Math.round(length * 1000) / 1000;
		return Number.isInteger(rounded) ? `${rounded}` : `${rounded}`;
	}

	type ColumnSpecTotals = {
		widths: Map<string, number>;
		fixedPxTotal: number;
		percentTotal: number;
		totalFr: number;
		/** What the `fr` and `%` columns take together, once they are in px. */
		actualRelativeTotal: number;
	};
	let columnSpecTotalsCache: ColumnSpecTotals | undefined;

	// The sums that each `fr` column needs for its `calc()`, made one time for a set of widths: each
	// column went through all the others for them.
	function getColumnSpecTotals() {
		const widths = getResolvedVisibleColumnWidths();
		if (columnSpecTotalsCache?.widths === widths) return columnSpecTotalsCache;

		const totals = { widths, fixedPxTotal: 0, percentTotal: 0, totalFr: 0, actualRelativeTotal: 0 };
		for (const token of getVisibleOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column) continue;
			const spec = parseColumnWidth(getEffectiveColumnWidthSpec(column.id));
			if (!spec) continue;
			if (spec.unit === 'px') {
				totals.fixedPxTotal += clampColumnWidth(column.id, spec.value);
				continue;
			}
			totals.actualRelativeTotal += widths.get(column.id) ?? 0;
			if (spec.unit === '%') {
				// The server holds a `%` column at its px width, so the `calc()` takes that off.
				const serverWidth = IS_BROWSER ? undefined : widths.get(column.id);
				if (serverWidth !== undefined) totals.fixedPxTotal += serverWidth;
				else totals.percentTotal += spec.value;
				continue;
			}
			totals.totalFr += spec.value;
		}
		columnSpecTotalsCache = totals;
		return totals;
	}

	function getColumnWidthStyle(columnId: string) {
		// On the server a px or `%` column already has its px width (see
		// `getMeasuredDataGridWidth`). A bare `%` would resolve against a table whose width the
		// browser decides, and moved on hydration. An `fr` column has none: it falls through
		// to the same `calc()` the browser writes, which fills the box before any script runs.
		if (!IS_BROWSER && !isColumnHidden(columnId)) {
			const serverWidth = getResolvedVisibleColumnWidths().get(columnId);
			if (serverWidth !== undefined) return `${serverWidth}px`;
		}

		const resolvedWidth = getColumnWidth(columnId);
		if (resolvedWidth !== undefined) {
			return `${resolvedWidth}px`;
		}

		const parsed = parseColumnWidth(getEffectiveColumnWidthSpec(columnId));
		if (!parsed) return undefined;
		if (parsed.unit === 'px') {
			return `${clampColumnWidth(columnId, parsed.value)}px`;
		}
		if (parsed.unit === '%') {
			// Once resolved, the px width: it already holds each column at its `minWidth`. A
			// bare `%` is shared out again by the browser, which ignores those floors and splits
			// what is left between the `%` columns by their ratio.
			const resolvedPercent = isColumnHidden(columnId)
				? undefined
				: getResolvedVisibleColumnWidths().get(columnId);
			return resolvedPercent === undefined ? `${parsed.value}%` : `${resolvedPercent}px`;
		}

		const { fixedPxTotal, percentTotal, totalFr, actualRelativeTotal } = getColumnSpecTotals();
		const resolvedVisibleWidths = getResolvedVisibleColumnWidths();
		const tableWidth = getMeasuredDataGridWidth();
		if (totalFr <= 0) return undefined;
		const frShare = parsed.value / totalFr;
		const availableWidthTerms: string[] = ['100%'];
		if (fixedPxTotal > 0) {
			availableWidthTerms.push(`${formatCssLength(fixedPxTotal)}px`);
		}
		if (percentTotal > 0) {
			availableWidthTerms.push(`${formatCssLength(percentTotal)}%`);
		}

		const availableWidthExpression =
			availableWidthTerms.length === 1
				? availableWidthTerms[0]
				: `(${availableWidthTerms.join(' - ')})`;
		if (IS_BROWSER && tableWidth !== undefined) {
			const targetRelativeTotal = Math.max(tableWidth - fixedPxTotal, 0);
			if (Math.abs(actualRelativeTotal - targetRelativeTotal) > 1) {
				const constrainedWidth = resolvedVisibleWidths.get(columnId);
				if (constrainedWidth !== undefined) {
					return `${constrainedWidth}px`;
				}
			}
		}
		if (frShare === 1) {
			return `calc(${availableWidthExpression})`;
		}
		return `calc(${availableWidthExpression} * ${formatCssLength(frShare)})`;
	}

	function isColumnResizable(columnId: string) {
		const column = getColumnRegistrationById(columnId);
		if (!column) return false;
		if (isColumnHidden(columnId)) return false;
		return columnsWithResizers.has(column.token);
	}

	function getColumnWidths() {
		if (columnWidthsCache) return columnWidthsCache;
		const entries: [string, DataGridColumnWidth][] = [];
		for (const token of getOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column) continue;
			const width = getManagedColumnWidthSpec(column.id);
			if (width !== undefined) {
				entries.push([column.id, width]);
			}
		}
		// The map gets its entries when it is made: see `getRowsWithCells`.
		columnWidthsCache = new SvelteMap(entries);
		return columnWidthsCache;
	}

	function getVisibleColumnWidths() {
		if (visibleColumnWidthsCache) return visibleColumnWidthsCache;
		visibleColumnWidthsCache = new SvelteMap(
			[...getColumnWidths()].filter(([columnId]) => !isColumnHidden(columnId))
		);
		return visibleColumnWidthsCache;
	}

	function hasRelativeVisibleColumnWidths() {
		for (const token of getVisibleOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column) continue;
			if (isRelativeColumnWidth(getEffectiveColumnWidthSpec(column.id))) {
				return true;
			}
		}
		return false;
	}

	function getResolvedVisibleColumnWidths() {
		if (resolvedVisibleColumnWidthsCache) return resolvedVisibleColumnWidthsCache;

		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see `getRowsWithCells`.
		const widths = new Map<string, number>();
		const flexibleColumns: Array<{ columnId: string; fr: number; index: number }> = [];
		const relativeColumns: Array<{ columnId: string; index: number; exactWidth: number }> = [];
		const tableWidth = getMeasuredDataGridWidth();
		let fixedWidthTotal = 0;
		let exactRelativeWidthTotal = 0;
		let totalFr = 0;

		for (const [index, token] of getVisibleOrderedColumnTokens().entries()) {
			const column = columns.get(token);
			if (!column) continue;

			const parsed = parseColumnWidth(getEffectiveColumnWidthSpec(column.id));
			if (!parsed) continue;

			if (parsed.unit === 'px') {
				const nextWidth = clampColumnWidth(column.id, parsed.value);
				widths.set(column.id, nextWidth);
				fixedWidthTotal += nextWidth;
				continue;
			}

			if (parsed.unit === '%') {
				if (tableWidth === undefined) continue;
				const exactWidth = (tableWidth * parsed.value) / 100;
				relativeColumns.push({ columnId: column.id, index, exactWidth });
				exactRelativeWidthTotal += exactWidth;
				continue;
			}

			flexibleColumns.push({ columnId: column.id, fr: parsed.value, index });
			totalFr += parsed.value;
		}

		// On the server an `fr` column stays unresolved: the CSS shares out what is left.
		if (IS_BROWSER && tableWidth !== undefined && flexibleColumns.length > 0 && totalFr > 0) {
			const distributableWidth = Math.max(
				tableWidth - fixedWidthTotal - exactRelativeWidthTotal,
				0
			);
			for (const entry of flexibleColumns) {
				relativeColumns.push({
					columnId: entry.columnId,
					index: entry.index,
					exactWidth: (distributableWidth * entry.fr) / totalFr
				});
			}
		}

		if (tableWidth !== undefined && relativeColumns.length > 0) {
			const targetRelativeTotal = Math.max(tableWidth - fixedWidthTotal, 0);
			for (const entry of resolveRelativeColumnWidthAllocations(
				relativeColumns,
				targetRelativeTotal
			)) {
				widths.set(entry.columnId, entry.width);
			}
		}

		resolvedVisibleColumnWidthsCache = widths;
		return widths;
	}

	function getMeasuredHeaderWidth(columnToken: string) {
		const headerCell = getHeaderCells().find(
			(cell) => cell.columnToken === columnToken && cell.element
		);
		const width = headerCell?.element?.getBoundingClientRect().width;
		if (width === undefined || width <= 0 || !Number.isFinite(width)) {
			return undefined;
		}
		return Math.round(width);
	}

	function getFixedVisibleColumnWidthTotal() {
		let total = 0;

		for (const token of getVisibleOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column) continue;
			if (getFixedColumnWidthSpec(column.id) === undefined) continue;

			const measuredWidth = getMeasuredHeaderWidth(token);
			const resolvedWidth = getColumnWidth(column.id) ?? measuredWidth;
			if (resolvedWidth === undefined) continue;

			total += clampColumnWidth(column.id, resolvedWidth);
		}

		return total;
	}

	function getResizableRelativeTailColumnId(activeColumnId: string) {
		return getVisibleOrderedColumnTokens()
			.map((token) => columns.get(token))
			.filter((column): column is DataGridColumnMetadata => !!column)
			.filter((column) => {
				if (column.id === activeColumnId) return false;
				if (getFixedColumnWidthSpec(column.id) !== undefined) return false;
				return isRelativeColumnWidth(getEffectiveColumnWidthSpec(column.id));
			})
			.at(-1)?.id;
	}

	// The column whose drag already found nothing to freeze.
	let preparedResizeColumnId: string | null = null;

	function prepareColumnWidthsForResize(activeColumnId: string) {
		const next = new SvelteMap<string, DataGridColumnWidth>(columnWidths);
		const baselineWidths = new SvelteMap<string, number>();
		const preservedFlexibleColumnId = getResizableRelativeTailColumnId(activeColumnId);
		const preservedFlexibleEffectiveWidth = preservedFlexibleColumnId
			? normalizeColumnWidth(getEffectiveColumnWidthSpec(preservedFlexibleColumnId))
			: undefined;
		const measuredDataGridWidth = getMeasuredDataGridWidth();
		const fixedVisibleColumnWidthTotal = getFixedVisibleColumnWidthTotal();

		for (const token of getVisibleOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column) continue;
			if (getFixedColumnWidthSpec(column.id) !== undefined) continue;

			const measuredWidth = getMeasuredHeaderWidth(token);
			const resolvedWidth = getColumnWidth(column.id) ?? measuredWidth;
			if (resolvedWidth === undefined) continue;

			const frozenWidth = clampColumnWidth(column.id, resolvedWidth);
			next.set(column.id, frozenWidth);
			baselineWidths.set(column.id, frozenWidth);
		}

		let changed = next.size !== columnWidths.size;
		if (!changed) {
			for (const [columnId, width] of next) {
				if (columnWidths.get(columnId) !== width) {
					changed = true;
					break;
				}
			}
		}

		if (!changed) {
			// Nothing to freeze: the widths are already the ones the drag starts from. Said once, or
			// every move of the drag measured every header again.
			preparedResizeColumnId = activeColumnId;
			return;
		}

		columnWidths.clear();
		for (const [columnId, width] of next) {
			columnWidths.set(columnId, width);
		}

		columnWidthsCache = null;
		visibleColumnWidthsCache = null;
		const baselineTotalWidth = Array.from(baselineWidths.values()).reduce(
			(total, current) => total + current,
			0
		);
		resizeSession = {
			activeColumnId: activeColumnId,
			flexibleTailColumnId: preservedFlexibleColumnId,
			flexibleTailRestoreWidth:
				preservedFlexibleColumnId && isRelativeColumnWidth(preservedFlexibleEffectiveWidth)
					? preservedFlexibleEffectiveWidth
					: undefined,
			baselineWidths,
			baselineAvailableDataGridWidth:
				measuredDataGridWidth !== undefined
					? Math.max(measuredDataGridWidth - fixedVisibleColumnWidthTotal, 0)
					: baselineTotalWidth,
			baselineTotalWidth
		};
		options.onColumnWidthsChange?.(getColumnWidths());
		notifyWidth();
	}

	function shouldPrepareColumnWidthsForResize(columnId: string) {
		if (getFixedColumnWidthSpec(columnId) !== undefined) return false;
		if (!hasRelativeVisibleColumnWidths()) return false;
		if (preparedResizeColumnId === columnId) return false;
		return resizeSession?.activeColumnId !== columnId;
	}

	function setColumnWidths(widths?: Iterable<readonly [string, DataGridColumnWidth]>) {
		const next = new SvelteMap<string, DataGridColumnWidth>();
		const incomingWidths = widths ? new SvelteMap<string, DataGridColumnWidth>(widths) : undefined;
		for (const token of columnOrder) {
			const column = columns.get(token);
			if (!column) continue;
			if (getFixedColumnWidthSpec(column.id) !== undefined) continue;
			const incomingWidth = normalizeColumnWidth(incomingWidths?.get(column.id));
			if (incomingWidth !== undefined) {
				next.set(column.id, incomingWidth);
			}
		}

		columnWidths.clear();
		for (const [columnId, width] of next) {
			columnWidths.set(columnId, width);
		}
		notifyWidth();
	}

	function setColumnWidth(columnId: string, width: number) {
		if (getFixedColumnWidthSpec(columnId) !== undefined) return;
		if (!isColumnResizable(columnId)) return;
		if (shouldPrepareColumnWidthsForResize(columnId)) {
			prepareColumnWidthsForResize(columnId);
		}
		const nextWidth = clampColumnWidth(columnId, width);
		const currentWidth = columnWidths.get(columnId);
		if (
			resizeSession?.activeColumnId === columnId &&
			resizeSession.flexibleTailColumnId !== undefined
		) {
			const baselineActiveWidth = resizeSession.baselineWidths.get(columnId);
			const baselineTailWidth = resizeSession.baselineWidths.get(
				resizeSession.flexibleTailColumnId
			);
			if (baselineActiveWidth !== undefined && baselineTailWidth !== undefined) {
				const widthDelta = nextWidth - baselineActiveWidth;
				const overflowWidth = Math.max(
					resizeSession.baselineTotalWidth - resizeSession.baselineAvailableDataGridWidth,
					0
				);
				const tailTargetWidth =
					widthDelta >= 0
						? baselineTailWidth - widthDelta
						: baselineTailWidth + Math.max(-widthDelta - overflowWidth, 0);
				const tailWidth = clampColumnWidth(resizeSession.flexibleTailColumnId, tailTargetWidth);
				if (columnWidths.get(resizeSession.flexibleTailColumnId) !== tailWidth) {
					columnWidths.set(resizeSession.flexibleTailColumnId, tailWidth);
				}
			}
		}
		if (currentWidth === nextWidth) return;
		columnWidths.set(columnId, nextWidth);
		columnWidthsCache = null;
		visibleColumnWidthsCache = null;
		options.onColumnWidthsChange?.(getColumnWidths());
		notifyWidth();
	}

	function getCellColumn(cell: ResolvedCellTarget) {
		if (cell.spansRow) return undefined;
		if (cell.section === 'header' && cell.columnToken) {
			return columns.get(cell.columnToken);
		}
		return cell.columnIndex !== undefined ? getColumnAt(cell.columnIndex) : undefined;
	}

	function isCellColumnHidden(cell: ResolvedCellTarget) {
		const column = getCellColumn(cell);
		return column ? isColumnHidden(column.id) : false;
	}

	function getNearestVisibleCellKey(targetCell: ResolvedCellTarget) {
		const targetPhysicalIndex =
			targetCell.section === 'header'
				? targetCell.columnToken
					? getColumnIndexByToken(targetCell.columnToken)
					: -1
				: (targetCell.columnIndex ?? -1);

		const siblingCells = getRowCells(targetCell.rowToken)
			.filter((candidate) => {
				if (candidate.key === targetCell.key) return false;
				if (!candidate.element) return false;
				if (isCellColumnHidden(candidate)) return false;
				if (
					candidate.section === 'body' &&
					isRowDisabled(rows.get(candidate.rowToken)?.id, rows.get(candidate.rowToken)?.disabled)
				) {
					return false;
				}
				return true;
			})
			.map((candidate) => {
				const physicalIndex =
					candidate.section === 'header'
						? candidate.columnToken
							? getColumnIndexByToken(candidate.columnToken)
							: -1
						: (candidate.columnIndex ?? -1);
				const candidateColumn = getCellColumn(candidate);
				return { candidate, physicalIndex, candidateColumn };
			})
			.filter((entry) => entry.physicalIndex >= 0 && entry.candidateColumn);

		if (siblingCells.length === 0) return null;

		siblingCells.sort((left, right) => {
			const leftDistance = Math.abs(left.physicalIndex - targetPhysicalIndex);
			const rightDistance = Math.abs(right.physicalIndex - targetPhysicalIndex);
			if (leftDistance !== rightDistance) return leftDistance - rightDistance;
			return left.physicalIndex - right.physicalIndex;
		});

		return siblingCells[0]?.candidate.key ?? null;
	}

	function reconcileFocusAfterHiddenColumnsChange() {
		if (resizingColumnId && isColumnHidden(resizingColumnId)) {
			endColumnResize();
		}

		if (!focusedCellKey) return;
		const focusedCell = resolveCellTargetByKey(focusedCellKey);
		if (!focusedCell || !isCellColumnHidden(focusedCell)) return;

		const replacementKey = getNearestVisibleCellKey(focusedCell);
		if (replacementKey) {
			focusCellByKey(replacementKey);
			return;
		}

		setFocus(null);
	}

	/** A row that becomes disabled takes no focus: it goes to the next one that does. */
	function reconcileFocusAfterDisabledStateChange() {
		const cell = resolveCellTargetByKey(focusedCellKey);
		const token = focusedRowTarget?.rowToken ?? cell?.rowToken;
		const row = token ? rows.get(token) : undefined;
		if (!token || row?.section !== 'body' || !isRowDisabled(row.id, row.disabled)) return;
		// A control of the consumer in the row keeps the focus that it has.
		// The browser can already have taken the focus from a row that lost its `tabindex`.
		const active = focusedElement ?? (row.element && getActiveElement(row.element));
		if (![row.element, cell?.element, cell?.focusDelegate?.()].includes(active || undefined))
			return;
		const place = getRowAriaIndex(token, row.id);
		if (place !== undefined) focusPlace(place - 1, getFocusTarget());
	}

	function setHiddenColumns(columnIds?: Iterable<string>) {
		const next = new SvelteSet(columnIds ?? []);
		let changed = next.size !== hiddenColumnIds.size;
		if (!changed) {
			for (const columnId of hiddenColumnIds) {
				if (!next.has(columnId)) {
					changed = true;
					break;
				}
			}
		}

		if (!changed) return;

		hiddenColumnIds.clear();
		for (const columnId of next) {
			hiddenColumnIds.add(columnId);
		}

		options.onHiddenColumnsChange?.([...hiddenColumnIds]);
		reconcileFocusAfterHiddenColumnsChange();
		notifyLayout();
		notifyWidth();
	}

	/** A copy of a cell that takes the width of its content, for a place out of the table. */
	function cloneForMeasure(cell: HTMLElement) {
		const clone = cell.cloneNode(true) as HTMLElement;
		for (const separator of clone.querySelectorAll('[role="separator"]')) {
			separator.remove();
		}

		// Copy the cell's computed font so the clone inherits correct text metrics
		// (the clone goes at the end of the page, which may have different font styles)
		const cellFont = getComputedStyle(cell);
		clone.style.font = cellFont.font;
		clone.style.letterSpacing = cellFont.letterSpacing;
		clone.style.wordSpacing = cellFont.wordSpacing;

		clone.style.position = 'absolute';
		clone.style.visibility = 'hidden';
		clone.style.pointerEvents = 'none';
		clone.style.left = '-99999px';
		clone.style.top = '0';
		clone.style.width = 'max-content';
		clone.style.maxWidth = 'none';
		clone.style.minWidth = '0';
		clone.style.overflow = 'visible';
		clone.style.whiteSpace = 'nowrap';
		return clone;
	}

	function measureColumnContentWidth(columnId: string) {
		const registration = getColumnRegistrationById(columnId);
		if (!registration) return undefined;

		const columnIndex = getColumnIndexByToken(registration.token);
		if (columnIndex < 0) return undefined;

		const elements: HTMLElement[] = [];
		for (const cell of cells.values()) {
			const isInColumn =
				cell.section === 'header'
					? cell.columnToken === registration.token
					: cell.columnIndex === columnIndex;
			if (isInColumn && cell.element) elements.push(cell.element);
		}
		if (elements.length === 0) return undefined;

		const edges = elements.map((element) => {
			const style = getComputedStyle(element);
			return [
				style.paddingLeft,
				style.paddingRight,
				style.borderLeftWidth,
				style.borderRightWidth
			].reduce((total, edge) => total + parseFloat(edge || '0'), 0);
		});
		// All the copies go in the page before the first read. With a read after each of them, the
		// browser laid out the page once for each row.
		const clones = elements.map(cloneForMeasure);
		const root = elements[0].getRootNode();
		const host = root instanceof ShadowRoot ? root : elements[0].ownerDocument.body;
		host.append(...clones);
		const widths = clones.map((clone) => Math.ceil(clone.getBoundingClientRect().width));
		for (const clone of clones) clone.remove();

		const widest = widths.reduce(
			(max, width, index) => (width > 0 ? Math.max(max, Math.ceil(width + edges[index])) : max),
			0
		);
		return widest > 0 ? clampColumnWidth(columnId, widest) : undefined;
	}

	function startColumnResize(columnId: string) {
		if (!isColumnResizable(columnId) || resizingColumnId === columnId) return;
		resizeSession = null;
		preparedResizeColumnId = null;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a copy, not state
		widthsBeforeResize = new Map(columnWidths);
		resizingColumnId = columnId;
		options.onColumnResizeStart?.(columnId);
	}

	function endColumnResize(restore = false) {
		if (!resizingColumnId) return;
		if (restore) {
			// All of them: a resize also freezes the `fr` and `%` columns at their width in px, and they
			// did not follow the width of the table any more.
			columnWidths.clear();
			for (const [columnId, width] of widthsBeforeResize) columnWidths.set(columnId, width);
			columnWidthsCache = null;
			resizeSession = null;
			options.onColumnWidthsChange?.(getColumnWidths());
		}
		let restoredFlexibleTail = false;
		if (
			resizeSession?.flexibleTailColumnId !== undefined &&
			resizeSession.activeColumnId !== resizeSession.flexibleTailColumnId &&
			resizeSession.flexibleTailRestoreWidth !== undefined
		) {
			const tailColumnId = resizeSession.flexibleTailColumnId;
			columnWidths.set(tailColumnId, resizeSession.flexibleTailRestoreWidth);
			columnWidthsCache = null;
			visibleColumnWidthsCache = null;
			resolvedVisibleColumnWidthsCache = null;
			restoredFlexibleTail = true;
		}
		resizingColumnId = null;
		preparedResizeColumnId = null;
		if (restoredFlexibleTail) {
			options.onColumnWidthsChange?.(getColumnWidths());
		}
		resizeSession = null;
		options.onColumnResizeEnd?.(getColumnWidths());
		notifyWidthImmediately();
	}

	function suppressHeaderClickOnce() {
		suppressNextHeaderClick = true;
		// That click comes at once or not at all: the handle can take it, and then the flag took the
		// next click of the user.
		setTimeout(() => (suppressNextHeaderClick = false));
	}

	function consumeHeaderClickSuppression() {
		const shouldSuppress = suppressNextHeaderClick;
		suppressNextHeaderClick = false;
		return shouldSuppress;
	}

	function registerRow(row: DataGridRowRegistration) {
		const existing = rows.get(row.token);
		const previousSelectableBodyRowCount = selectableBodyRowCount;
		if (existing && sameRowRegistration(existing, row)) return;
		const previousSelectableBodyRow = isSelectableBodyRow(existing);
		const sectionKeysChanged = syncRegisteredSectionRowKey(row);
		rows.set(row.token, row);
		if (row.section === 'header') headerRowOrder.add(row.token);
		else if (row.section === 'body') bodyRowOrder.add(row.token);
		const nextSelectableBodyRow = isSelectableBodyRow(row);
		if (sectionKeysChanged) {
			recomputeSelectableBodyRowCount();
		} else if (previousSelectableBodyRow !== nextSelectableBodyRow) {
			selectableBodyRowCount += nextSelectableBodyRow ? 1 : -1;
		}
		if (
			sectionKeysChanged ||
			(selectedKeys.size > 0 &&
				logicalBodyRowIds === null &&
				(existing?.section === 'body' || row.section === 'body')) ||
			(bodyRowsInitialized &&
				(previousSelectableBodyRowCount === 0) !== (selectableBodyRowCount === 0))
		) {
			notifySelection();
		}
		if (row.section !== 'body') {
			notifyLayout();
			return;
		}
		if (
			keyboardNavigation === 'row' &&
			defaultFocusKey === null &&
			defaultFocusRow === null &&
			!isRowDisabled(row.id, row.disabled)
		) {
			defaultFocusRow = row.token;
		}
		if (logicalBodyRowIds !== null) {
			scheduleBodyStructureCacheInvalidation();
		} else if (!existing && !row.element && orderedRowTokensCache.body && rowIndexCache) {
			// A new row goes last until its element tells its place. It asks for its index as it is
			// made: to sort the rows again for each new one took the square of their number.
			orderedRowTokensCache.body.push(row.token);
			rowIndexCache.set(row.token, rowIndexCache.size);
			scheduleLayoutEpoch();
		} else {
			notifyBodyLayout();
		}
		if (row.disabled && existing && !existing.disabled) reconcileFocusAfterDisabledStateChange();
	}

	function hasSameLogicalBodyRows(nextIds: DataGridSelectionKey[] | null) {
		if (logicalBodyRowIds === nextIds) return true;
		if (logicalBodyRowIds === null || nextIds === null) return false;
		if (logicalBodyRowIds.length !== nextIds.length) return false;
		for (let index = 0; index < logicalBodyRowIds.length; index += 1) {
			if (logicalBodyRowIds[index] !== nextIds[index]) return false;
		}
		return true;
	}

	function setLogicalBodyRows(ids?: Iterable<DataGridSelectionKey>) {
		const nextIds = ids ? [...ids] : null;
		if (hasSameLogicalBodyRows(nextIds)) return;
		logicalBodyRowIds = nextIds;
		logicalBodyRowIndexCache = null;
		pruneRegisteredSectionRowKeys();
		notifyBodyLayout();
		notifySelection();
	}

	/**
	 * Records a section row's key, or forgets it when a regular row now owns
	 * that key. Returns whether the set of section keys changed.
	 */
	function syncRegisteredSectionRowKey(row: DataGridRowRegistration) {
		if (row.section !== 'body' || row.id === undefined) return false;
		if (row.isSection) {
			if (registeredSectionRowKeys.has(row.id)) return false;
			registeredSectionRowKeys.add(row.id);
			return true;
		}
		return registeredSectionRowKeys.delete(row.id);
	}

	// A registered section key outlives its row, so that an unmounted
	// (virtualized) section stays out of the selection. Once the key leaves the
	// logical rows altogether it no longer names a section of this table.
	function pruneRegisteredSectionRowKeys() {
		if (registeredSectionRowKeys.size === 0 || logicalBodyRowIds === null) return;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a throwaway lookup, not state.
		const logicalKeys = new Set(logicalBodyRowIds);
		for (const key of [...registeredSectionRowKeys]) {
			if (!logicalKeys.has(key)) registeredSectionRowKeys.delete(key);
		}
	}

	function setSectionRowKeys(ids?: Iterable<DataGridSelectionKey>) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a throwaway comparison, not state.
		const next = new Set(ids ?? []);
		if (hasSameSelection(declaredSectionRowKeys, next)) return;
		declaredSectionRowKeys.clear();
		for (const key of next) {
			declaredSectionRowKeys.add(key);
		}
		recomputeSelectableBodyRowCount();
		// Which rows are sections changes the rows only: a group's loading row comes and goes with
		// every page a grouped list loads. Throwing the column layout away with it re-measured the
		// table in the middle of the update, a synchronous layout of every row, and rewrote every
		// column's width rule, which restyled every cell.
		notifyBodyLayout();
		notifySelection();
	}

	function isSectionRowKey(id: DataGridSelectionKey | undefined) {
		if (id === undefined) return false;
		return declaredSectionRowKeys.has(id) || registeredSectionRowKeys.has(id);
	}

	let childrenObserver: MutationObserver | undefined;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- plain bookkeeping, not state
	const childrenCallbacks = new Map<Node, () => void>();

	function observeRowChildren(element: HTMLElement, callback: () => void) {
		childrenObserver ??= new MutationObserver(handleChildrenRecords);
		childrenCallbacks.set(element, callback);
		childrenObserver.observe(element, { childList: true });

		return () => {
			childrenCallbacks.delete(element);
			// An observer cannot let go of one node, only of all: a gone row has no callback, so the
			// records it still queues are dropped, and the observer ends with the last row.
			if (childrenCallbacks.size === 0) {
				childrenObserver?.disconnect();
				childrenObserver = undefined;
			}
		};
	}

	function handleChildrenRecords(records: MutationRecord[]) {
		// A row that changed several times in one batch is told once.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a throwaway set, not state
		for (const target of new Set(records.map((record) => record.target))) {
			childrenCallbacks.get(target)?.();
		}
		keepFocus(records);
	}

	function notifyBodyRowsMoved() {
		if (logicalBodyRowIds === null) notifyBodyLayout();
	}

	/** The element of the table with the focus, also just after it left the page. */
	let focusedElement: HTMLElement | null = null;
	/** The key of the body row that holds it. */
	let focusedBodyRowId = $state.raw<DataGridSelectionKey>();

	function setFocusedElement(element: HTMLElement | null) {
		focusedElement = element;
		let id: DataGridSelectionKey | undefined;
		for (const row of element ? rows.values() : []) {
			if (row.section === 'body' && row.element?.contains(element)) id = row.id;
		}
		focusedBodyRowId = id;
	}

	// A `focusout` comes before or after the observer, or not at all: it depends on the browser.
	function settleFocus() {
		handleChildrenRecords(childrenObserver?.takeRecords() ?? []);
	}

	/**
	 * A row or a cell that changes its place leaves the page for a moment, and the browser then moves
	 * the focus to the page. It gets the focus back. When it does not come back, the focus goes to
	 * the row that took its place.
	 */
	function keepFocus(records: MutationRecord[]) {
		const lost = focusedElement;
		if (!lost) return;
		const record = records.find(({ removedNodes }) =>
			Array.from(removedNodes).some((node) => node.contains(lost))
		);
		if (!record) return;
		// The application can already have put the focus in a different place.
		const isFocusLost = () => {
			const active = getActiveElement(record.target as Element);
			return !active || active === active.ownerDocument.body;
		};
		if (!isFocusLost()) return;

		if (lost.isConnected) {
			lost.focus({ preventScroll: true });
			return;
		}

		focusedElement = null;
		const removedRow = lost.closest('[role="row"]');
		// A virtualized body took the row away, and its item is still in the list.
		const isScrolledAway =
			focusedBodyRowId !== undefined && getLogicalBodyRowIndex(focusedBodyRowId) >= 0;
		if (removedRow && isScrolledAway) return;
		const row = removedRow ?? (record.target as Element);
		const cell = lost.closest('[data-column-index]');
		const focusNearest = () =>
			focusPlace(
				Number(row.getAttribute('aria-rowindex')) - 1,
				lost === row ? { edge: 'start' } : { col: Number(cell?.getAttribute('data-column-index')) }
			);
		if (removedRow) focusNearest();
		// The cells that stay in the row get their new column with the next update.
		else void tick().then(() => isFocusLost() && focusNearest());
	}

	/** Focuses the row in a place of the table, or the nearest one that takes the focus. */
	function focusPlace(index: number, target: DataGridFocusTarget) {
		invalidateBodyStructureCaches();
		const first = getHeaderRowCount();
		if (index < first) {
			focusCellByKey(getClosestCellKey(index, target.col ?? 0));
			return;
		}
		if (keyboardNavigation === 'none') return;
		if (keyboardNavigation === 'row') target = { edge: 'start' };

		const places: unknown[] = logicalBodyRowIds ?? getOrderedRowTokens('body');
		const canFocus = (place: unknown) => {
			const token = logicalBodyRowIds ? findBodyRowTokenById(place as DataGridSelectionKey) : place;
			const row = rows.get(token as string);
			return row
				? !isRowDisabled(row.id, row.disabled)
				: !isRowDisabled(place as DataGridSelectionKey);
		};
		const next =
			places.slice(index - first).find(canFocus) ??
			places
				.slice(0, index - first)
				.reverse()
				.find(canFocus);
		if (next === undefined) focusCellByKey(defaultFocusKey);
		else if (logicalBodyRowIds) void focusBodyRowById(next as DataGridSelectionKey, target);
		else focusBodyRow(next as string, target);
	}

	function pressRowFromDoubleClick(target: Element) {
		const cellElement = target.closest(CELL_SELECTOR);
		// An interactive cell answers its own double click, and only when it is the target.
		if (cellElement?.hasAttribute('data-datagrid-interactive-cell') && cellElement !== target)
			return;

		const rowElement = target.closest('[role="row"]');
		if (!rowElement) return;

		let found: DataGridRowRegistration | undefined;
		for (const row of rows.values()) {
			if (row.element === rowElement) {
				found = row;
				break;
			}
		}
		if (!found || found.section !== 'body' || found.isSection) return;
		if (isRowDisabled(found.id, found.disabled)) return;

		// What a press on the cell did first: the focus goes where the keyboard carries on from.
		if (keyboardNavigation === 'grid') {
			for (const cell of cells.values()) {
				if (cell.element === cellElement) {
					focusCellByKey(cell.key);
					break;
				}
			}
		} else if (keyboardNavigation === 'row') {
			focusRowByToken(found.token, 'start');
		}
		pressRow(found.id, 'pointer-double', {}, found.disabled);
	}

	function unregisterRow(token: string) {
		const row = rows.get(token);
		const previousSelectableBodyRowCount = selectableBodyRowCount;
		rows.delete(token);
		if (isSelectableBodyRow(row)) {
			selectableBodyRowCount = Math.max(0, selectableBodyRowCount - 1);
		}
		// Without logical rows nothing else can tell the key apart, so a manual
		// section row that unmounts takes its key with it.
		if (row?.isSection && row.id !== undefined && logicalBodyRowIds === null) {
			registeredSectionRowKeys.delete(row.id);
		}
		if (focusedRowTarget?.rowToken === token) setFocus(focusedCellKey);
		headerRowOrder.delete(token);
		bodyRowOrder.delete(token);
		for (const key of cellKeysByRowToken.get(token) ?? []) cells.delete(key);
		cellKeysByRowToken.delete(token);
		if (row && focusedCellKey) {
			const focusedCell = resolveCellTargetByKey(focusedCellKey);
			if (!focusedCell || focusedCell.rowToken === token) setFocus(null, focusedRowTarget);
		}
		if (
			(selectedKeys.size > 0 && logicalBodyRowIds === null && row?.section === 'body') ||
			(bodyRowsInitialized &&
				(previousSelectableBodyRowCount === 0) !== (selectableBodyRowCount === 0))
		) {
			notifySelection();
		}
		if (row?.section !== 'body') {
			notifyLayout();
		} else if (logicalBodyRowIds !== null) {
			scheduleBodyStructureCacheInvalidation();
		} else {
			notifyBodyLayout();
		}
	}

	function markBodyRowsInitialized() {
		if (bodyRowsInitialized) return;
		const optimisticHasSelectableRows = selectionMode === 'multiple' || selectedKeys.size > 0;
		bodyRowsInitialized = true;
		const actualHasSelectableRows = hasSelectableRows();
		if (optimisticHasSelectableRows !== actualHasSelectableRows) {
			notifySelection();
		}
	}

	function getBodyRowCount() {
		return getOrderedRowTokens('body').length;
	}

	function getLogicalBodyRowCount() {
		return logicalBodyRowIds?.length ?? getBodyRowCount();
	}

	function getHeaderRowCount() {
		return getOrderedRowTokens('header').length;
	}

	function getLogicalBodyRowIndex(id: DataGridSelectionKey) {
		if (!logicalBodyRowIds) return -1;
		if (!logicalBodyRowIndexCache) {
			// A plain map: a cache rebuilt when the rows change and read through `layoutEpoch`,
			// like the other layout caches. Reactive, it set up a signal per row on every rebuild.
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- epoch-driven cache, not state.
			logicalBodyRowIndexCache = new Map();
			for (let index = 0; index < logicalBodyRowIds.length; index += 1) {
				const rowId = logicalBodyRowIds[index];
				if (!logicalBodyRowIndexCache.has(rowId)) {
					logicalBodyRowIndexCache.set(rowId, index);
				}
			}
		}
		return logicalBodyRowIndexCache.get(id) ?? -1;
	}

	function getRowAriaIndex(token: string, id = rows.get(token)?.id) {
		if (logicalBodyRowIds !== null && bodyRowOrder.has(token)) {
			const logicalIndex = id === undefined ? -1 : getLogicalBodyRowIndex(id);
			return logicalIndex >= 0 ? getHeaderRowCount() + logicalIndex + 1 : undefined;
		}
		const index = getGlobalRowIndex(token);
		return index >= 0 ? index + 1 : undefined;
	}

	/** `0` keeps the order of the registration. */
	function compareRowsByDocumentOrder(leftToken: string, rightToken: string) {
		const leftRow = rows.get(leftToken)?.element;
		const rightRow = rows.get(rightToken)?.element;
		if (!leftRow || !rightRow) return 0;

		const position = leftRow.compareDocumentPosition(rightRow);
		if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
		if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1;
		return 0;
	}

	function getOrderedRowTokens(section: 'header' | 'body') {
		const cached = orderedRowTokensCache[section];
		if (cached) return cached;
		const sorted = [...(section === 'header' ? headerRowOrder : bodyRowOrder)].sort(
			compareRowsByDocumentOrder
		);
		orderedRowTokensCache[section] = sorted;
		return sorted;
	}

	/**
	 * `isRowSelectionDisabled` for a pass over all the `items`. It reads the keys of the disabled
	 * rows and of the sections one time, and not once for each item.
	 */
	function createSelectableCheck() {
		const excluded = [disabledKeys, declaredSectionRowKeys, registeredSectionRowKeys].flatMap(
			(keys) => [...keys]
		);
		if (excluded.length === 0) return () => true;
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a throwaway lookup, not state
		const lookup = new Set(excluded);
		return (id: DataGridSelectionKey) => !lookup.has(id);
	}

	function getOrderedSelectableRowIds() {
		if (logicalBodyRowIds) return logicalBodyRowIds.filter(createSelectableCheck());

		const rowIds: DataGridSelectionKey[] = [];
		for (const token of getOrderedRowTokens('body')) {
			const row = rows.get(token);
			if (row?.id === undefined) continue;
			if (isRowSelectionDisabled(row.id, row.disabled)) continue;
			rowIds.push(row.id);
		}
		return rowIds;
	}

	function isRowKeyDisabled(id: DataGridSelectionKey | undefined, localDisabled = false) {
		if (localDisabled) return true;
		if (id === undefined) return false;
		return disabledKeys.has(id);
	}

	// A section row is never selectable, but it is not disabled either: it stays
	// focusable and keeps its own action. That is why this check, and not
	// `isRowKeyDisabled`, is the one that knows about sections.
	function isRowSelectionDisabled(id: DataGridSelectionKey | undefined, localDisabled = false) {
		return isRowKeyDisabled(id, localDisabled) || isSectionRowKey(id);
	}

	function isSelectableBodyRow(row: DataGridRowRegistration | undefined) {
		return (
			row?.section === 'body' &&
			row.id !== undefined &&
			!isRowSelectionDisabled(row.id, row.disabled)
		);
	}

	function recomputeSelectableBodyRowCount() {
		let nextSelectableBodyRowCount = 0;
		for (const token of bodyRowOrder) {
			if (isSelectableBodyRow(rows.get(token))) {
				nextSelectableBodyRowCount += 1;
			}
		}
		selectableBodyRowCount = nextSelectableBodyRowCount;
	}

	function isRowDisabled(id: DataGridSelectionKey | undefined, localDisabled = false) {
		return disabledBehavior === 'all' && isRowKeyDisabled(id, localDisabled);
	}

	function isRowActionDisabled(id: DataGridSelectionKey | undefined, localDisabled = false) {
		return disabledBehavior === 'all' && isRowKeyDisabled(id, localDisabled);
	}

	function isRowActionable(id: DataGridSelectionKey | undefined, localDisabled = false) {
		return (
			Boolean(onRowAction) &&
			id !== undefined &&
			!isSectionRowKey(id) &&
			!isRowActionDisabled(id, localDisabled)
		);
	}

	function isRowSelected(id: DataGridSelectionKey | undefined) {
		if (id === undefined) return false;
		return selectedKeys.has(id);
	}

	function getSelectionCheckboxState(): DataGridSelectionCheckboxState {
		const orderedIds = getOrderedSelectableRowIds();
		if (orderedIds.length === 0) return selectedKeys.size > 0 ? 'some' : 'none';
		if (selectedKeys.size === 0) return 'none';

		// Up to the first two rows that differ: after them the answer is `some`.
		const isFirstSelected = selectedKeys.has(orderedIds[0]);
		if (orderedIds.some((id) => selectedKeys.has(id) !== isFirstSelected)) return 'some';
		return isFirstSelected ? 'all' : 'none';
	}

	function hasSelectableRows() {
		if (!bodyRowsInitialized) {
			return selectionMode === 'multiple' || selectedKeys.size > 0;
		}
		if (logicalBodyRowIds) {
			return selectedKeys.size > 0 || logicalBodyRowIds.some(createSelectableCheck());
		}
		return selectableBodyRowCount > 0 || selectedKeys.size > 0;
	}

	function isRowFocused(token: string) {
		if (focusedRowTarget?.rowToken === token) return true;
		if (!focusedCellKey) return false;
		return resolveCellTargetByKey(focusedCellKey)?.rowToken === token;
	}

	function isRowFocusTarget(token: string) {
		return focusedRowTarget?.rowToken === token;
	}

	function getRowFocusEdge(token: string) {
		return focusedRowTarget?.rowToken === token ? focusedRowTarget.edge : null;
	}

	function registerCell(cell: DataGridCellRegistration) {
		const existing = cells.get(cell.key);
		if (existing && sameCellRegistration(existing, cell)) {
			if (cell.section === 'header') {
				notifyLayout();
				notifyWidth();
			}
			return;
		}
		cells.set(cell.key, cell);
		indexCellByRow(cell);
		if (defaultFocusKey === null && !isCellColumnHidden(cell)) {
			const row = rows.get(cell.rowToken);
			if (cell.section === 'header' || (row && !isRowDisabled(row.id, row.disabled))) {
				defaultFocusKey = cell.key;
				syncTabStopRow();
			}
		}
		if (cell.section === 'header') {
			notifyLayout();
			notifyWidth();
		} else {
			scheduleBodyStructureCacheInvalidation();
		}
	}

	function indexCellByRow(cell: DataGridCellRegistration) {
		const existing = cellKeysByRowToken.get(cell.rowToken);
		if (existing) {
			existing.add(cell.key);
			return;
		}
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a bucket inside a plain index
		cellKeysByRowToken.set(cell.rowToken, new Set([cell.key]));
	}

	function unindexCellByRow(cell: DataGridCellRegistration | undefined) {
		if (!cell) return;
		const keys = cellKeysByRowToken.get(cell.rowToken);
		if (!keys) return;
		keys.delete(cell.key);
		if (keys.size === 0) {
			cellKeysByRowToken.delete(cell.rowToken);
		}
	}

	function unregisterCell(key: string) {
		const cell = cells.get(key);
		unindexCellByRow(cell);
		cells.delete(key);
		if (focusedCellKey === key) setFocus(null, focusedRowTarget);
		if (cell?.section === 'header') {
			notifyLayout();
			notifyWidth();
		} else {
			scheduleBodyStructureCacheInvalidation();
		}
	}

	function isCellFocused(key: string) {
		return focusedCellKey === key;
	}

	function findDefaultFocusKey() {
		for (const rowToken of [...getOrderedRowTokens('header'), ...getOrderedRowTokens('body')]) {
			const row = rows.get(rowToken);
			const isHeader = row?.section === 'header';
			if (!isHeader && isRowDisabled(row?.id, row?.disabled)) continue;
			const [first] = getRowCells(rowToken)
				.filter((cell) => (isHeader || cell.element) && getColumnIndex(cell) >= 0)
				.sort((left, right) => getColumnIndex(left) - getColumnIndex(right));
			if (first) return first.key;
		}
		return null;
	}

	function syncDefaultFocus() {
		defaultFocusKey = findDefaultFocusKey();
		syncTabStopRow();
		// Row navigation needs its own way into the body, but only when the header does not
		// already provide the grid's single tab stop.
		defaultFocusRow =
			defaultFocusKey === null && keyboardNavigation === 'row'
				? getFocusableBodyRowToken('start')
				: null;
	}

	function isCellTabStop(key: string) {
		if (focusedCellKey) return focusedCellKey === key;
		return focusedRowTarget === null && defaultFocusKey === key;
	}

	function setFocus(cellKey: string | null, rowTarget: typeof focusedRowTarget = null) {
		focusedCellKey = cellKey;
		focusedRowTarget = rowTarget;
		syncTabStopRow();
	}

	/** The row with the cell that has the focus, or that is the tab stop of a table without it. */
	let tabStopRow: string | undefined;

	// Told to the two rows that change, and not asked by each of them: a signal that all the rows read
	// marks all the cells of the table for each move of the focus.
	function syncTabStopRow() {
		const key = focusedCellKey ?? (focusedRowTarget ? null : defaultFocusKey);
		const next = resolveCellTargetByKey(key)?.rowToken;
		if (next === tabStopRow) return;
		if (tabStopRow) rows.get(tabStopRow)?.setHoldsTabStop?.(false);
		if (next) rows.get(next)?.setHoldsTabStop?.(true);
		tabStopRow = next;
	}

	function isDefaultTabStop(key: string) {
		return defaultFocusKey === key;
	}

	function isRowTabStop(token: string) {
		if (focusedRowTarget) return focusedRowTarget.rowToken === token;
		if (keyboardNavigation !== 'row' || focusedCellKey) return false;
		return defaultFocusRow === token;
	}

	function getGlobalRowIndex(rowToken: string) {
		if (!rowIndexCache) {
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- see `getRowsWithCells`.
			rowIndexCache = new Map();
			for (const token of [...getOrderedRowTokens('header'), ...getOrderedRowTokens('body')]) {
				rowIndexCache.set(token, rowIndexCache.size);
			}
		}
		return rowIndexCache.get(rowToken) ?? -1;
	}

	function getColumnIndex(cell: DataGridCellRegistration) {
		if (cell.spansRow) {
			return getVisibleColumnCount() > 0 ? 0 : -1;
		}
		if (cell.section === 'header' && cell.columnToken) {
			return getVisibleColumnIndexByToken(cell.columnToken);
		}

		const column = cell.columnIndex !== undefined ? getColumnAt(cell.columnIndex) : undefined;
		if (!column || isColumnHidden(column.id)) return -1;
		return getVisibleColumnIndexByToken(column.token);
	}

	function getCellCoord(cell: ResolvedCellTarget): DataGridGridCoord | null {
		const row = getGlobalRowIndex(cell.rowToken);
		const col = getColumnIndex(cell);
		if (row < 0 || col < 0) return null;
		return { row, col };
	}

	function getNavigableCells() {
		if (navigableCellsCache) return navigableCellsCache;
		navigableCellsCache = Array.from(cells.values())
			.map((cell) => ({ cell, coord: getCellCoord(cell) }))
			.filter((entry): entry is { cell: DataGridCellRegistration; coord: DataGridGridCoord } =>
				Boolean(
					entry.coord &&
					!isCellColumnHidden(entry.cell) &&
					entry.cell.element &&
					(entry.cell.section !== 'body' ||
						!isRowDisabled(
							rows.get(entry.cell.rowToken)?.id,
							rows.get(entry.cell.rowToken)?.disabled
						))
				)
			)
			.sort((left, right) =>
				left.coord.row === right.coord.row
					? left.coord.col - right.coord.col
					: left.coord.row - right.coord.row
			);
		return navigableCellsCache;
	}

	function getRowsWithCells() {
		if (rowsWithCellsCache) return rowsWithCellsCache;
		// A plain map, as for each cache that a `$derived` or the markup can ask for: nothing
		// observes it, and before Svelte 5.34.8 a write to a new `SvelteMap` there throws
		// `state_unsafe_mutation`.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const rowsByIndex = new Map<number, { col: number; key: string; element: HTMLElement }[]>();
		for (const { cell, coord } of getNavigableCells()) {
			const rowCells = rowsByIndex.get(coord.row) ?? [];
			rowCells.push({ col: coord.col, key: cell.key, element: cell.element! });
			rowsByIndex.set(coord.row, rowCells);
		}
		for (const rowCells of rowsByIndex.values()) {
			rowCells.sort((a, b) => a.col - b.col);
		}
		rowsWithCellsCache = rowsByIndex;
		return rowsWithCellsCache;
	}

	function getClosestCellKey(rowIndex: number, preferredCol: number) {
		const rowCells = getRowsWithCells().get(rowIndex);
		if (!rowCells || rowCells.length === 0) return null;
		const exact = rowCells.find((rowCell) => rowCell.col === preferredCol);
		if (exact) return exact.key;
		const before = [...rowCells].reverse().find((rowCell) => rowCell.col <= preferredCol);
		if (before) return before.key;
		return rowCells[0]?.key ?? null;
	}

	function focusCellByKey(key: string | null) {
		if (!key) return;
		const cell = resolveCellTargetByKey(key);
		if (!cell?.element) return;
		if (
			cell.section === 'body' &&
			isRowDisabled(rows.get(cell.rowToken)?.id, rows.get(cell.rowToken)?.disabled)
		) {
			return;
		}
		setFocus(key);
		const isPinned = getCellColumn(cell)?.pin !== undefined;
		focusInView(
			cell.focusDelegate?.() ?? cell.element,
			cell.section === 'body',
			isPinned ? undefined : getPinnedWidths()
		);
	}

	/** The widths of the columns that stay at each side while the others scroll under them. */
	function getPinnedWidths() {
		const widths = { left: 0, right: 0 };
		for (const token of getVisibleOrderedColumnTokens()) {
			const column = columns.get(token);
			if (!column?.pin) continue;
			widths[column.pin] += getColumnWidth(column.id) ?? getMeasuredHeaderWidth(token) ?? 0;
		}
		return widths;
	}

	/** Focuses an element and scrolls it out from under the header and the pinned columns. */
	function focusInView(
		element: HTMLElement,
		isInBody: boolean,
		pinned?: ReturnType<typeof getPinnedWidths>
	) {
		const { style } = element;
		const before = style.scrollMargin;
		// The browser keeps this margin free for the scroll of `focus()` and for the one after it.
		style.scrollMarginTop = `${(isInBody && bodyScroller?.getHeaderHeight?.()) || 0}px`;
		style.scrollMarginInline = `${pinned?.left ?? 0}px ${pinned?.right ?? 0}px`;
		element.focus();
		element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
		style.scrollMargin = before;
	}

	function focusRowByToken(token: string, edge: DataGridRowFocusEdge) {
		const row = rows.get(token);
		if (!row?.element || row.section !== 'body') return;
		if (isRowDisabled(row.id, row.disabled)) return;
		// Under grid navigation a section row has no row-edge stop: its single
		// cell spans the row, so every move that would land on the row lands on
		// that cell instead, and the horizontal keys keep the focus there.
		if (row.isSection && keyboardNavigation === 'grid') {
			const [cell] = getRowCells(token);
			if (cell) focusCellByKey(cell.key);
			return;
		}
		setFocus(null, { rowToken: token, edge });
		focusInView(row.element, true);
	}

	function setFocusedCell(key: string | null) {
		if (focusedCellKey === key && focusedRowTarget === null) return;
		setFocus(key);
	}

	function setFocusedRow(token: string | null, edge: DataGridRowFocusEdge = 'start') {
		if (token === null) {
			if (focusedCellKey === null && focusedRowTarget === null) return;
			setFocus(null);
			return;
		}

		if (
			focusedCellKey === null &&
			focusedRowTarget?.rowToken === token &&
			focusedRowTarget.edge === edge
		) {
			return;
		}

		setFocus(null, { rowToken: token, edge });
	}

	function setFocusVisible(visible: boolean) {
		if (focusVisible === visible) return;
		focusVisible = visible;
	}

	function getFocusedCoord() {
		if (!focusedCellKey) return null;
		const cell = resolveCellTargetByKey(focusedCellKey);
		return cell ? getCellCoord(cell) : null;
	}

	function getFocusedRowId() {
		const rowToken = focusedRowTarget?.rowToken ?? resolveCellTargetByKey(focusedCellKey)?.rowToken;
		if (!rowToken) return null;
		const row = rows.get(rowToken);
		return row?.section === 'body' ? (row.id ?? null) : null;
	}

	function getRowTokenByGlobalIndex(index: number) {
		const headerRows = getOrderedRowTokens('header');
		if (index < headerRows.length) {
			return headerRows[index] ?? null;
		}

		return getOrderedRowTokens('body')[index - headerRows.length] ?? null;
	}

	function getFocusableBodyRowToken(direction: 'start' | 'end') {
		const orderedBodyTokens = getOrderedRowTokens('body');
		const tokens = direction === 'start' ? orderedBodyTokens : [...orderedBodyTokens].reverse();

		for (const token of tokens) {
			const row = rows.get(token);
			if (!row || isRowDisabled(row.id, row.disabled)) continue;
			return token;
		}

		return null;
	}

	function hasSameSelection(
		left: ReadonlySet<DataGridSelectionKey>,
		right: ReadonlySet<DataGridSelectionKey>
	) {
		if (left.size !== right.size) return false;
		for (const key of left) {
			if (!right.has(key)) return false;
		}
		return true;
	}

	// The selection is a new set for each change, thus plain sets do: the state is the set itself. A
	// set of this function is its own from then on. A reactive set made a signal for each key that
	// a comparison read, and with a list of 100,000 rows each click did that several times.
	/* eslint-disable svelte/prefer-svelte-reactivity */
	function setSelectedKeys(
		next: ReadonlySet<DataGridSelectionKey>,
		anchor?: DataGridSelectionKey | null
	) {
		const previousSelectedKeys = selectedKeys;
		selectedKeys =
			selectionMode === 'none'
				? new Set()
				: selectionMode === 'single' && next.size > 1
					? new Set([next.values().next().value as DataGridSelectionKey])
					: next;

		if (selectionMode !== 'none' && disallowEmptySelection && selectedKeys.size === 0) {
			const fallbackKey =
				(anchor !== undefined && anchor !== null && !isRowSelectionDisabled(anchor)
					? anchor
					: previousSelectedKeys.values().next().value) ??
				getFocusedRowId() ??
				getOrderedSelectableRowIds()[0];
			if (
				fallbackKey !== undefined &&
				fallbackKey !== null &&
				!isRowSelectionDisabled(fallbackKey)
			) {
				selectedKeys = new Set([fallbackKey]);
			}
		}

		const fallbackAnchor = selectedKeys.values().next().value ?? null;
		if (anchor === undefined) {
			selectionAnchorKey = fallbackAnchor;
			return;
		}

		selectionAnchorKey = anchor === null || selectedKeys.has(anchor) ? anchor : fallbackAnchor;
	}

	function replaceSelectionWithRow(id: DataGridSelectionKey | undefined) {
		if (id === undefined || isRowSelectionDisabled(id)) return;
		const next = new Set([id]);
		if (hasSameSelection(selectedKeys, next)) {
			setSelectedKeys(next, id);
			notifySelection();
			return;
		}
		setSelectedKeys(next, id);
		emitSelectionChange();
	}

	function applySelectionChange(
		next: ReadonlySet<DataGridSelectionKey>,
		anchor?: DataGridSelectionKey | null
	) {
		const previousSelection = selectedKeys;
		const previousAnchor = selectionAnchorKey;
		setSelectedKeys(next, anchor);
		if (!hasSameSelection(previousSelection, selectedKeys)) {
			emitSelectionChange();
			return;
		}
		if (!hasSameSelection(next, selectedKeys) || previousAnchor !== selectionAnchorKey) {
			notifySelection();
		}
	}

	function toggleSelectionForRow(id: DataGridSelectionKey | undefined) {
		if (id === undefined || isRowSelectionDisabled(id)) return;
		if (selectionMode === 'single') {
			const wasSelected = selectedKeys.has(id);
			applySelectionChange(
				selectionBehavior !== 'replace' && wasSelected ? new Set() : new Set([id]),
				selectionBehavior !== 'replace' && wasSelected ? null : id
			);
			return;
		}
		const next = new Set(selectedKeys);
		if (next.has(id)) {
			next.delete(id);
		} else {
			next.add(id);
		}
		applySelectionChange(next, id);
	}

	function extendSelectionToRow(
		id: DataGridSelectionKey | undefined,
		anchorOverride?: DataGridSelectionKey | null
	) {
		if (id === undefined || isRowSelectionDisabled(id)) return;
		if (selectionMode !== 'multiple') {
			replaceSelectionWithRow(id);
			return;
		}

		const orderedIds = getOrderedSelectableRowIds();
		const targetIndex = orderedIds.indexOf(id);
		if (targetIndex < 0) return;

		const anchor =
			anchorOverride ??
			(selectionAnchorKey !== null && orderedIds.includes(selectionAnchorKey)
				? selectionAnchorKey
				: null) ??
			getFocusedRowId() ??
			id;
		const anchorIndex = orderedIds.indexOf(anchor);
		if (anchorIndex < 0) {
			replaceSelectionWithRow(id);
			return;
		}

		const start = Math.min(anchorIndex, targetIndex);
		const end = Math.max(anchorIndex, targetIndex);
		applySelectionChange(new Set(orderedIds.slice(start, end + 1)), anchor);
	}

	/* eslint-enable svelte/prefer-svelte-reactivity */

	function performRowAction(id: DataGridSelectionKey | undefined) {
		if (!onRowAction || id === undefined) return;
		if (isSectionRowKey(id) || isRowActionDisabled(id)) return;
		onRowAction(id);
	}

	function hasActiveSelection() {
		return selectedKeys.size > 0;
	}

	function pressRowSelection(
		id: DataGridSelectionKey | undefined,
		interaction: DataGridSelectionInteraction = {}
	) {
		if (selectionMode === 'none' || id === undefined || isRowSelectionDisabled(id)) return;

		if (selectionBehavior === 'replace' && selectionMode === 'multiple') {
			if (interaction.shiftKey) {
				extendSelectionToRow(id);
				return;
			}
			if (interaction.ctrlKey || interaction.metaKey) {
				toggleSelectionForRow(id);
				return;
			}
			replaceSelectionWithRow(id);
			return;
		}

		// Shift extends from the anchor in the toggle behavior too, the same as Shift+Space does:
		// the anchor is a key, thus it holds when its row was scrolled out of a virtualized body.
		if (interaction.shiftKey && selectionMode === 'multiple' && selectionAnchorKey !== null) {
			extendSelectionToRow(id);
			return;
		}

		toggleSelectionForRow(id);
	}

	function pressRow(
		id: DataGridSelectionKey | undefined,
		source: DataGridRowPressSource,
		interaction: DataGridSelectionInteraction = {},
		localDisabled = false
	) {
		if (id === undefined) return;
		if (isRowDisabled(id, localDisabled)) return;

		if (source === 'keyboard-enter') {
			if (onRowAction) {
				performRowAction(id);
				return;
			}
			if (selectionBehavior === 'checkbox') return;
			pressRowSelection(id, interaction);
			return;
		}

		if (source === 'keyboard-space') {
			if (interaction.shiftKey) {
				extendSelectionToRow(id);
				return;
			}
			if (interaction.ctrlKey || interaction.metaKey) {
				toggleSelectionForRow(id);
				return;
			}
			toggleRowSelection(id);
			return;
		}

		// Only the checkbox selects: the row does what it does, or nothing.
		if (selectionBehavior === 'checkbox') {
			if (source === 'pointer' && onRowAction) performRowAction(id);
			return;
		}

		if (source === 'pointer-double') {
			if (onRowAction && selectionMode !== 'none' && selectionBehavior === 'replace') {
				performRowAction(id);
			}
			return;
		}

		if (!onRowAction) {
			pressRowSelection(id, interaction);
			return;
		}

		if (selectionMode === 'none') {
			performRowAction(id);
			return;
		}

		if (selectionBehavior === 'replace') {
			pressRowSelection(id, interaction);
			return;
		}

		if (hasActiveSelection()) {
			pressRowSelection(id, interaction);
			return;
		}

		performRowAction(id);
	}

	function isRtlLayout() {
		if (!IS_BROWSER) return false;
		const cellElement = getCellElement();
		const target = cellElement?.closest('[role="grid"]') ?? cellElement;
		return isRtl(target);
	}

	// One answer for all the resize handles: each style that the browser computes while the columns
	// mount costs a pass over the page.
	const isRightToLeft = $derived.by(() => {
		trackDirection();
		void layoutEpoch;
		return isRtlLayout();
	});

	function syncSelectionAfterFocusMove(
		direction: 'up' | 'down' | 'left' | 'right',
		interaction: DataGridSelectionInteraction,
		previousFocusedRowId: DataGridSelectionKey | null
	) {
		if (direction !== 'up' && direction !== 'down') return;
		if (selectionMode === 'none') return;
		if (interaction.ctrlKey || interaction.metaKey || interaction.altKey) return;

		const targetRowId = getFocusedRowId();
		if (targetRowId === null) return;

		if (interaction.shiftKey) {
			extendSelectionToRow(targetRowId, selectionAnchorKey ?? previousFocusedRowId);
			return;
		}

		if (selectionBehavior !== 'replace') return;

		replaceSelectionWithRow(targetRowId);
	}

	function getOrderedFocusableBodyRowTokens() {
		return getOrderedRowTokens('body').filter((token) => {
			const row = rows.get(token);
			return Boolean(row) && !isRowDisabled(row?.id, row?.disabled);
		});
	}

	/**
	 * Focus movement for `keyboardNavigation: 'row'`, where body cells never
	 * register and the row itself is the only focus target in the body. Returns
	 * `false` when the move belongs to the header, which keeps cell navigation.
	 */
	function moveRowFocus(
		direction: 'up' | 'down' | 'left' | 'right',
		interaction: DataGridSelectionInteraction
	) {
		const tokens = getOrderedFocusableBodyRowTokens();
		if (tokens.length === 0) return false;

		if (!focusedRowTarget) {
			// Coming from the header (or from nothing at all): only downwards
			// enters the body, so anything else stays with the cell path.
			if (direction !== 'down') return false;
			const previousFocusedRowId = getFocusedRowId();
			focusRowByToken(tokens[0], 'start');
			syncSelectionAfterFocusMove(direction, interaction, previousFocusedRowId);
			return true;
		}

		// A row spans every column, so there is nothing to move to sideways.
		if (direction === 'left' || direction === 'right') return true;

		const previousFocusedRowId = getFocusedRowId();
		const currentIndex = tokens.indexOf(focusedRowTarget.rowToken);
		const targetToken = tokens[direction === 'up' ? currentIndex - 1 : currentIndex + 1];
		if (targetToken) {
			focusRowByToken(targetToken, focusedRowTarget.edge);
			syncSelectionAfterFocusMove(direction, interaction, previousFocusedRowId);
			return true;
		}

		// Past the first row, focus leaves the body upwards into the header.
		if (direction === 'up' && currentIndex === 0) {
			const headerRowIndexes = getOrderedRowTokens('header')
				.map((token) => getGlobalRowIndex(token))
				.filter((index) => index >= 0)
				.sort((left, right) => left - right);
			const lastHeaderRowIndex = headerRowIndexes.at(-1);
			if (lastHeaderRowIndex !== undefined) {
				focusCellByKey(getClosestCellKey(lastHeaderRowIndex, 0));
			}
		}

		return true;
	}

	/**
	 * The next body row, when it is not in the page. The row with the focus stays in a virtualized
	 * body that scrolled away from it, thus the next row in the page can be a far one.
	 */
	function getUnmountedNeighbour(direction: 'up' | 'down') {
		const current = getFocusedRowId();
		if (!logicalBodyRowIds || current === null) return undefined;
		const step = direction === 'up' ? -1 : 1;
		let index = getLogicalBodyRowIndex(current);
		if (index < 0) return undefined;
		do index += step;
		while (index in logicalBodyRowIds && isRowDisabled(logicalBodyRowIds[index]));
		const id = logicalBodyRowIds[index];
		return id === undefined || findBodyRowTokenById(id) ? undefined : id;
	}

	/** What the focus is on in its row, to keep it in a different row. */
	function getFocusTarget(): DataGridFocusTarget {
		if (focusedRowTarget) return { edge: focusedRowTarget.edge };
		if (keyboardNavigation === 'row') return { edge: 'start' };
		const cell = resolveCellTargetByKey(focusedCellKey);
		return { col: cell ? getColumnIndex(cell) : -1 };
	}

	/** Moves the focus to a body row that can be out of the page, in the same column. */
	function focusFarRow(
		id: DataGridSelectionKey,
		direction: 'up' | 'down',
		interaction: DataGridSelectionInteraction
	) {
		const previousId = getFocusedRowId();
		void focusBodyRowById(id, getFocusTarget()).then((landed) => {
			if (landed) syncSelectionAfterFocusMove(direction, interaction, previousId);
		});
	}

	function moveFocus(
		direction: 'up' | 'down' | 'left' | 'right',
		interaction: DataGridSelectionInteraction = {}
	) {
		// ArrowLeft/ArrowRight are physical: in RTL layouts the visually next
		// cell is the previous one in DOM order, so invert before navigating.
		if ((direction === 'left' || direction === 'right') && isRtlLayout()) {
			direction = direction === 'left' ? 'right' : 'left';
		}

		if (direction === 'up' || direction === 'down') {
			const neighbour = getUnmountedNeighbour(direction);
			if (neighbour !== undefined) {
				focusFarRow(neighbour, direction, interaction);
				return;
			}
		}

		if (keyboardNavigation === 'row' && moveRowFocus(direction, interaction)) return;

		const rowMap = getRowsWithCells();
		const currentCoord = getFocusedCoord();
		const rowIndexes = Array.from(rowMap.keys()).sort((a, b) => a - b);
		if (rowIndexes.length === 0) return;
		const previousFocusedRowId = getFocusedRowId();

		function maybeSyncSelectionAfterFocus() {
			syncSelectionAfterFocusMove(direction, interaction, previousFocusedRowId);
		}

		if (!currentCoord) {
			if (focusedRowTarget) {
				const currentRowIndex = getGlobalRowIndex(focusedRowTarget.rowToken);
				if (currentRowIndex < 0) return;

				if (direction === 'left' || direction === 'right') {
					const rowCells = rowMap.get(currentRowIndex) ?? [];
					if (focusedRowTarget.edge === 'start') {
						if (direction === 'right') {
							focusCellByKey(getClosestCellKey(currentRowIndex, -1));
							return;
						}

						focusCellByKey(rowCells[rowCells.length - 1]?.key ?? null);
						return;
					}

					if (direction === 'left') {
						focusCellByKey(rowCells[rowCells.length - 1]?.key ?? null);
						return;
					}

					focusCellByKey(getClosestCellKey(currentRowIndex, -1));
					return;
				}

				const rowPosition = rowIndexes.indexOf(currentRowIndex);
				const targetRowIndex =
					direction === 'up' ? rowIndexes[rowPosition - 1] : rowIndexes[rowPosition + 1];
				if (targetRowIndex === undefined) return;

				const targetRowToken = getRowTokenByGlobalIndex(targetRowIndex);
				const targetRow = targetRowToken ? rows.get(targetRowToken) : null;
				if (targetRow?.section === 'body' && !isRowDisabled(targetRow.id, targetRow.disabled)) {
					focusRowByToken(targetRowToken!, focusedRowTarget.edge);
				} else if (focusedRowTarget.edge === 'start') {
					focusCellByKey(getClosestCellKey(targetRowIndex, -1));
				} else {
					const targetRowCells = rowMap.get(targetRowIndex) ?? [];
					focusCellByKey(targetRowCells[targetRowCells.length - 1]?.key ?? null);
				}

				maybeSyncSelectionAfterFocus();
				return;
			}

			const firstKey = getClosestCellKey(rowIndexes[0], 0);
			focusCellByKey(firstKey);
			maybeSyncSelectionAfterFocus();
			return;
		}

		if (direction === 'left' || direction === 'right') {
			const rowCells = rowMap.get(currentCoord.row) ?? [];
			const currentIndex = rowCells.findIndex((rowCell) => rowCell.key === focusedCellKey);
			if (currentIndex < 0) return;
			const nextIndex = direction === 'left' ? currentIndex - 1 : currentIndex + 1;
			const nextKey = rowCells[nextIndex]?.key;
			if (nextKey) {
				focusCellByKey(nextKey);
				return;
			}

			const currentCell = resolveCellTargetByKey(focusedCellKey);
			if (currentCell?.section === 'body') {
				focusRowByToken(currentCell.rowToken, direction === 'left' ? 'start' : 'end');
			}
			return;
		}

		const rowPosition = rowIndexes.indexOf(currentCoord.row);
		const targetRowIndex =
			direction === 'up' ? rowIndexes[rowPosition - 1] : rowIndexes[rowPosition + 1];
		if (targetRowIndex === undefined) return;
		const targetKey = getClosestCellKey(targetRowIndex, currentCoord.col);
		focusCellByKey(targetKey);
		maybeSyncSelectionAfterFocus();
	}

	let bodyScroller: DataGridBodyScroller | null = null;

	function setBodyScroller(scroller: DataGridBodyScroller | null) {
		bodyScroller = scroller;
	}

	/**
	 * The keys of the body rows the focus can land on, in order. Every row of a body built from
	 * `items`, mounted or not; otherwise the rows in the DOM.
	 */
	function getFocusableBodyRowIds(): DataGridSelectionKey[] {
		if (logicalBodyRowIds) {
			return logicalBodyRowIds.filter((id) => !isRowDisabled(id));
		}
		const ids: DataGridSelectionKey[] = [];
		for (const token of getOrderedFocusableBodyRowTokens()) {
			const id = rows.get(token)?.id;
			if (id !== undefined) ids.push(id);
		}
		return ids;
	}

	function findBodyRowTokenById(id: DataGridSelectionKey) {
		for (const [token, row] of rows) {
			if (row.section === 'body' && row.id === id && row.element?.isConnected) return token;
		}
		return null;
	}

	/** Bumped by every move, so a scroll that is still on its way cannot focus an older target. */
	let bodyFocusRequest = 0;

	/**
	 * Focuses a body row by its key, scrolling a virtualized body until the row is mounted.
	 *
	 * The focus is tracked by key here, not by the row's token: a token belongs to a mounted
	 * row, and a virtualized body unmounts rows as it scrolls. `target.col` lands on the cell
	 * of that column (grid navigation); without it the row itself takes the focus.
	 */
	async function focusBodyRowById(
		id: DataGridSelectionKey,
		target: DataGridFocusTarget
	): Promise<boolean> {
		const request = ++bodyFocusRequest;
		let token = findBodyRowTokenById(id);
		if (bodyScroller && (!token || !isRowElementInView(token))) {
			await bodyScroller.scrollToRow(id);
			if (request !== bodyFocusRequest) return false;
			for (let attempt = 0; attempt < 4 && !findBodyRowTokenById(id); attempt += 1) {
				await new Promise((resolve) => requestAnimationFrame(resolve));
				if (request !== bodyFocusRequest) return false;
			}
			token = findBodyRowTokenById(id);
			// The rows that just mounted are not in the structure caches yet.
			invalidateBodyStructureCaches();
		}
		return token !== null && focusBodyRow(token, target);
	}

	function focusBodyRow(token: string, target: DataGridFocusTarget) {
		if (target.col === undefined) {
			focusRowByToken(token, target.edge ?? 'start');
			return true;
		}
		const rowIndex = getGlobalRowIndex(token);
		if (rowIndex < 0) return false;
		focusCellByKey(getClosestCellKey(rowIndex, target.col));
		return true;
	}

	/** Whether a mounted row is inside the scroller's viewport, not only in the DOM. */
	function isRowElementInView(token: string) {
		const element = rows.get(token)?.element;
		if (!element) return false;
		const rect = element.getBoundingClientRect();
		const viewport = { top: 0, bottom: IS_BROWSER ? window.innerHeight : 0 };
		let scroller: HTMLElement | null = element.closest('[role="grid"]')?.parentElement ?? null;
		while (scroller) {
			const style = getComputedStyle(scroller);
			if (/(auto|scroll|overlay)/.test(style.overflowY)) {
				const bounds = scroller.getBoundingClientRect();
				viewport.top = Math.max(viewport.top, bounds.top);
				viewport.bottom = Math.min(viewport.bottom, bounds.bottom);
				break;
			}
			scroller = scroller.parentElement;
		}
		return rect.bottom > viewport.top && rect.top < viewport.bottom;
	}

	function moveFocusByPage(
		direction: 'up' | 'down',
		interaction: DataGridSelectionInteraction = {}
	) {
		const ids = getFocusableBodyRowIds();
		if (ids.length === 0) return;
		const currentId = getFocusedRowId();
		const pageSize = Math.max(1, bodyScroller?.getPageSize() ?? 10);
		const currentIndex = currentId === null ? -1 : ids.indexOf(currentId);
		const nextIndex =
			currentIndex === -1
				? direction === 'down'
					? Math.min(ids.length - 1, pageSize - 1)
					: 0
				: Math.min(
						ids.length - 1,
						Math.max(0, currentIndex + (direction === 'down' ? pageSize : -pageSize))
					);
		if (nextIndex === currentIndex) return;
		focusFarRow(ids[nextIndex], direction, interaction);
	}

	function moveToRowStart() {
		if (focusedRowTarget) {
			const rowIndex = getGlobalRowIndex(focusedRowTarget.rowToken);
			if (rowIndex < 0) return;
			focusCellByKey(getClosestCellKey(rowIndex, -1));
			return;
		}

		const currentCoord = getFocusedCoord();
		if (!currentCoord) {
			moveToGridStart();
			return;
		}
		focusCellByKey(getClosestCellKey(currentCoord.row, -1));
	}

	function moveToRowEnd() {
		const rowMap = getRowsWithCells();
		if (focusedRowTarget) {
			const rowIndex = getGlobalRowIndex(focusedRowTarget.rowToken);
			if (rowIndex < 0) return;
			const rowCells = rowMap.get(rowIndex) ?? [];
			focusCellByKey(rowCells[rowCells.length - 1]?.key ?? null);
			return;
		}

		const currentCoord = getFocusedCoord();
		if (!currentCoord) {
			moveToGridEnd();
			return;
		}
		const rowCells = rowMap.get(currentCoord.row) ?? [];
		focusCellByKey(rowCells[rowCells.length - 1]?.key ?? null);
	}

	function moveToGridStart() {
		// With row navigation the grid's edges are its first and last body rows;
		// body cells are not focus targets.
		if (keyboardNavigation === 'row' && focusedRowTarget) {
			moveToBodyRowStart();
			return;
		}

		// Without a header the grid starts at the first body row, which a virtualized body may
		// have unmounted.
		if (getHeaderRowCount() === 0) {
			const [firstId] = getFocusableBodyRowIds();
			if (firstId !== undefined) {
				void focusBodyRowById(firstId, { col: -1 });
				return;
			}
		}

		const rowIndexes = Array.from(getRowsWithCells().keys()).sort((a, b) => a - b);
		if (rowIndexes.length === 0) return;
		focusCellByKey(getClosestCellKey(rowIndexes[0], -1));
	}

	// Over the keys of the body, not its mounted rows: a virtualized body has only a window of
	// them in the DOM, and the first and last rows are rarely in it.
	function moveToBodyRowStart() {
		const [firstId] = getFocusableBodyRowIds();
		if (firstId === undefined) return;
		void focusBodyRowById(firstId, { edge: focusedRowTarget?.edge ?? 'start' });
	}

	function moveToBodyRowEnd() {
		const lastId = getFocusableBodyRowIds().at(-1);
		if (lastId === undefined) return;
		void focusBodyRowById(lastId, { edge: focusedRowTarget?.edge ?? 'end' });
	}

	function moveToGridEnd() {
		if (keyboardNavigation === 'row' && focusedRowTarget) {
			moveToBodyRowEnd();
			return;
		}

		const lastId = getFocusableBodyRowIds().at(-1);
		if (lastId !== undefined) {
			void focusBodyRowById(lastId, { col: Number.POSITIVE_INFINITY });
			return;
		}

		const rowMap = getRowsWithCells();
		const bodyGlobalRows = getOrderedRowTokens('body')
			.map((token) => getGlobalRowIndex(token))
			.filter((index) => index >= 0)
			.sort((a, b) => a - b);
		const targetRow =
			bodyGlobalRows.at(-1) ??
			Array.from(rowMap.keys())
				.sort((a, b) => a - b)
				.at(-1);
		if (targetRow === undefined) return;
		const rowCells = rowMap.get(targetRow) ?? [];
		focusCellByKey(rowCells[rowCells.length - 1]?.key ?? null);
	}

	/* eslint-disable svelte/prefer-svelte-reactivity */
	function emitSelectionChange() {
		options.onSelectionChange?.(new Set(selectedKeys));
		notifySelection();
	}

	function toggleRowSelection(id: DataGridSelectionKey | undefined) {
		if (selectionMode === 'none' || id === undefined || isRowSelectionDisabled(id)) return;

		if (selectionMode === 'single') {
			const wasSelected = selectedKeys.has(id);
			applySelectionChange(wasSelected ? new Set() : new Set([id]), wasSelected ? null : id);
			return;
		}

		const next = new Set(selectedKeys);
		if (next.has(id)) {
			next.delete(id);
		} else {
			next.add(id);
		}
		applySelectionChange(next, id);
	}

	function selectAllRows() {
		if (selectionMode !== 'multiple') return;
		const next = new Set<DataGridSelectionKey>(getOrderedSelectableRowIds());
		applySelectionChange(next, next.values().next().value ?? null);
	}

	function deselectAllRows() {
		if (selectedKeys.size === 0) return;
		applySelectionChange(new Set(), null);
	}

	function setSelection(keys: Iterable<DataGridSelectionKey>) {
		const previousSelection = selectedKeys;
		const previousAnchor = selectionAnchorKey;
		const next = new Set(keys);
		const preservedAnchor =
			selectionAnchorKey !== null && next.has(selectionAnchorKey) ? selectionAnchorKey : undefined;
		setSelectedKeys(next, preservedAnchor);
		if (!hasSameSelection(previousSelection, selectedKeys)) {
			emitSelectionChange();
			return;
		}
		if (previousAnchor !== selectionAnchorKey) {
			notifySelection();
		}
	}

	/* eslint-enable svelte/prefer-svelte-reactivity */

	function setSelectionMode(mode: DataGridSelectionMode) {
		const previousSelectedKeys = selectedKeys;
		const previousAnchor = selectionAnchorKey;
		selectionMode = mode;
		setSelectedKeys(selectedKeys, selectionAnchorKey);
		if (
			!hasSameSelection(previousSelectedKeys, selectedKeys) ||
			previousAnchor !== selectionAnchorKey
		) {
			emitSelectionChange();
			return;
		}
		notifySelection();
	}

	function setKeyboardNavigation(navigation: DataGridKeyboardNavigation) {
		if (keyboardNavigation === navigation) return;
		keyboardNavigation = navigation;
		scheduleBodyStructureCacheInvalidation();
		if (navigation === 'grid') {
			// Body cells re-register on their own: their registration effect
			// reads this state, so it re-runs for every mounted cell.
			return;
		}

		for (const cell of Array.from(cells.values())) {
			if (cell.section === 'body') {
				unregisterCell(cell.key);
			}
		}
		if (navigation === 'none') setFocus(focusedCellKey);
	}

	function setSelectionBehavior(behavior: DataGridSelectionBehavior) {
		selectionBehavior = behavior;
		notifySelection();
	}

	function setDisabledBehavior(behavior: DataGridDisabledBehavior) {
		disabledBehavior = behavior;
		invalidateLayoutCaches();
		reconcileFocusAfterDisabledStateChange();
		notifyLayout();
		notifySelection();
	}

	function setDisallowEmptySelection(disallow: boolean) {
		disallowEmptySelection = disallow;
		const previousSelection = selectedKeys;
		setSelectedKeys(selectedKeys, selectionAnchorKey);
		if (!hasSameSelection(previousSelection, selectedKeys)) {
			emitSelectionChange();
			return;
		}
		notifySelection();
	}

	function setDisabledKeys(keys?: Iterable<DataGridSelectionKey>) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a throwaway comparison, not state
		const next = new Set(keys);
		if (hasSameSelection(disabledKeys, next)) return;
		const previousSelectableBodyRowCount = selectableBodyRowCount;
		disabledKeys.clear();
		for (const key of next) disabledKeys.add(key);
		recomputeSelectableBodyRowCount();
		invalidateLayoutCaches();
		reconcileFocusAfterDisabledStateChange();
		notifyLayout();
		if (
			selectedKeys.size > 0 ||
			(bodyRowsInitialized &&
				(previousSelectableBodyRowCount === 0) !== (selectableBodyRowCount === 0))
		) {
			notifySelection();
		}
	}

	function setRowActionHandler(handler?: DataGridRowActionHandler) {
		onRowAction = handler;
		notifySelection();
	}

	function hasSameSortDescriptor(
		left: DataGridSortDescriptor | undefined,
		right: DataGridSortDescriptor | undefined
	) {
		if (left === right) return true;
		if (!left || !right) return false;
		return left.column === right.column && left.direction === right.direction;
	}

	function setSortDescriptor(descriptor: DataGridSortDescriptor | undefined) {
		if (hasSameSortDescriptor(sortDescriptor, descriptor)) return;
		sortDescriptor = descriptor;
		options.onSortChange?.(descriptor);
		invalidateLayoutCaches();
	}

	function isColumnSortable(columnId: string) {
		const token = columnIds.get(columnId);
		return token ? columnsWithSortTriggers.has(token) : false;
	}

	function toggleSort(columnId: string) {
		if (!isColumnSortable(columnId)) return;
		if (!sortDescriptor || sortDescriptor.column !== columnId) {
			setSortDescriptor({ column: columnId, direction: 'ascending' });
			return;
		}
		setSortDescriptor({
			column: columnId,
			direction: sortDescriptor.direction === 'ascending' ? 'descending' : 'ascending'
		});
	}

	function getSortDirection(columnId: string) {
		if (sortDescriptor?.column !== columnId) return undefined;
		return sortDescriptor.direction;
	}

	// State-mutating commands are wrapped in `asCommand` (untrack) so callers
	// inside $effect / $derived contexts do not register the mutated state as a
	// dependency of their own reactive scope (prop-sync + registration effects
	// would otherwise loop or clobber fresh state with stale props).
	return {
		get layoutEpoch() {
			return layoutEpoch;
		},
		get selectionEpoch() {
			return selectionEpoch;
		},
		get widthEpoch() {
			return widthEpoch;
		},
		createInstanceToken,
		get selectionMode() {
			return selectionMode;
		},
		get keyboardNavigation() {
			return keyboardNavigation;
		},
		get selectionBehavior() {
			return selectionBehavior;
		},
		get disabledBehavior() {
			return disabledBehavior;
		},
		get disallowEmptySelection() {
			return disallowEmptySelection;
		},
		get selectionUnavailableDescriptionId() {
			return selectionUnavailableDescriptionId;
		},
		disabledKeys,
		get focusedCellKey() {
			return focusedCellKey;
		},
		get focusVisible() {
			return focusVisible;
		},
		get sortDescriptor() {
			return sortDescriptor;
		},
		get resizingColumnId() {
			return resizingColumnId;
		},
		get isRightToLeft() {
			return isRightToLeft;
		},
		registerColumn: asCommand(registerColumn),
		unregisterColumn: asCommand(unregisterColumn),
		registerColumnSortTrigger: asCommand(registerColumnSortTrigger),
		unregisterColumnSortTrigger: asCommand(unregisterColumnSortTrigger),
		registerColumnResizer: asCommand(registerColumnResizer),
		unregisterColumnResizer: asCommand(unregisterColumnResizer),
		getColumnCount,
		getVisibleColumnCount,
		getColumnAt,
		getColumnLayoutAt,
		getColumnIndexByToken,
		getVisibleColumnIndexByToken,
		getColumnTextValue,
		getColumnWidth,
		getColumnWidthStyle,
		setInstanceId: (id: string) => {
			instanceId = id;
		},
		getColumnKey,
		getColumnWidthRules,
		getColumnWidthDeclarations,
		getColumnSpanStyle,
		hasAuthoredColumnWidthSpec,
		getColumnMinWidth,
		getColumnMaxWidth,
		getColumnPin,
		getColumnPinState,
		registerCellHandle: asCommand(registerCellHandle),
		unregisterCellHandle: asCommand(unregisterCellHandle),
		findCellHandle,
		isColumnHidden,
		isColumnResizable,
		getColumnWidths,
		getVisibleColumnWidths,
		getResolvedVisibleColumnWidths,
		hasRelativeVisibleColumnWidths,
		refreshMeasuredLayout: asCommand(refreshMeasuredLayout),
		notifyLayoutChange: asCommand(notifyLayoutChange),
		setColumnWidths: asCommand(setColumnWidths),
		setColumnWidth: asCommand(setColumnWidth),
		setHiddenColumns: asCommand(setHiddenColumns),
		measureColumnContentWidth,
		startColumnResize: asCommand(startColumnResize),
		endColumnResize: asCommand(endColumnResize),
		suppressHeaderClickOnce,
		consumeHeaderClickSuppression,
		hasResizableColumns,
		registerRow: asCommand(registerRow),
		unregisterRow: asCommand(unregisterRow),
		observeRowChildren,
		notifyBodyRowsMoved: asCommand(notifyBodyRowsMoved),
		setFocusedElement: asCommand(setFocusedElement),
		get focusedBodyRowId() {
			return focusedBodyRowId;
		},
		settleFocus: asCommand(settleFocus),
		pressRowFromDoubleClick: asCommand(pressRowFromDoubleClick),
		setLogicalBodyRows: asCommand(setLogicalBodyRows),
		setSectionRowKeys: asCommand(setSectionRowKeys),
		isSectionRowKey,
		markBodyRowsInitialized: asCommand(markBodyRowsInitialized),
		getHeaderRowCount,
		getBodyRowCount,
		getLogicalBodyRowCount,
		getRowAriaIndex,
		getLogicalBodyRowIndex,
		isRowSelected,
		isRowFocused,
		isRowFocusTarget,
		getRowFocusEdge,
		isRowDisabled,
		isRowSelectionDisabled,
		isRowActionDisabled,
		isRowActionable,
		hasSelectableRows,
		getSelectionCheckboxState,
		registerCell: asCommand(registerCell),
		unregisterCell: asCommand(unregisterCell),
		isCellFocused,
		isCellTabStop,
		isDefaultTabStop,
		isRowTabStop,
		focusCellByKey: asCommand(focusCellByKey),
		focusRowByToken: asCommand(focusRowByToken),
		pressRow: asCommand(pressRow),
		setFocusedCell: asCommand(setFocusedCell),
		setFocusedRow: asCommand(setFocusedRow),
		setFocusVisible: asCommand(setFocusVisible),
		moveFocus: asCommand(moveFocus),
		moveToRowStart: asCommand(moveToRowStart),
		moveToRowEnd: asCommand(moveToRowEnd),
		moveToBodyRowStart: asCommand(moveToBodyRowStart),
		moveToBodyRowEnd: asCommand(moveToBodyRowEnd),
		moveToGridStart: asCommand(moveToGridStart),
		moveToGridEnd: asCommand(moveToGridEnd),
		moveFocusByPage: asCommand(moveFocusByPage),
		setBodyScroller: asCommand(setBodyScroller),
		toggleRowSelection: asCommand(toggleRowSelection),
		selectAllRows: asCommand(selectAllRows),
		deselectAllRows: asCommand(deselectAllRows),
		setSelection: asCommand(setSelection),
		setSelectionMode: asCommand(setSelectionMode),
		setKeyboardNavigation: asCommand(setKeyboardNavigation),
		setSelectionBehavior: asCommand(setSelectionBehavior),
		setDisabledBehavior: asCommand(setDisabledBehavior),
		setDisallowEmptySelection: asCommand(setDisallowEmptySelection),
		setDisabledKeys: asCommand(setDisabledKeys),
		setRowActionHandler: asCommand(setRowActionHandler),
		setSortDescriptor: asCommand(setSortDescriptor),
		toggleSort: asCommand(toggleSort),
		isColumnSortable,
		getSortDirection
	};
}

export function setDataGridContext(context: DataGridContext) {
	setContext(DATAGRID_KEY, context);
	return context;
}

export function getDataGridContext() {
	return getContext<DataGridContext | undefined>(DATAGRID_KEY);
}

export function useDataGridContext() {
	const context = getDataGridContext();
	if (!context) {
		throw new Error('DataGrid parts must be used inside `DataGrid.Root`.');
	}
	return context;
}

export function setDataGridSectionContext(context: DataGridSectionContext) {
	setContext(DATAGRID_SECTION_KEY, context);
	return context;
}

export function getDataGridSectionContext() {
	return getContext<DataGridSectionContext | undefined>(DATAGRID_SECTION_KEY);
}

export function useDataGridSectionContext() {
	const context = getDataGridSectionContext();
	if (!context) {
		throw new Error('DataGrid section parts must be used inside `DataGrid.Root`.');
	}
	return context;
}

export function setDataGridRowContext(context: DataGridRowContext) {
	setContext(DATAGRID_ROW_KEY, context);
	return context;
}

export function getDataGridRowContext() {
	return getContext<DataGridRowContext | undefined>(DATAGRID_ROW_KEY);
}

export function useDataGridRowContext() {
	const context = getDataGridRowContext();
	if (!context) {
		throw new Error('DataGrid cells must be used inside `DataGrid.Row`.');
	}
	return context;
}

export function setDataGridCellContext(context: DataGridCellContext) {
	setContext(DATAGRID_CELL_KEY, context);
	return context;
}

export function getDataGridCellContext() {
	return getContext<DataGridCellContext | undefined>(DATAGRID_CELL_KEY);
}

export function useDataGridCellContext() {
	const context = getDataGridCellContext();
	if (!context) {
		throw new Error(
			'DataGrid interactive cell parts must be used inside `DataGrid.Cell` or `DataGrid.ColumnHeaderCell`.'
		);
	}
	return context;
}

export function setDataGridColumnContext(context: DataGridColumnContext) {
	setContext(DATAGRID_COLUMN_KEY, context);
	return context;
}

export function getDataGridColumnContext() {
	return getContext<DataGridColumnContext | undefined>(DATAGRID_COLUMN_KEY);
}

export function useDataGridColumnContext() {
	const context = getDataGridColumnContext();
	if (!context) {
		throw new Error('`DataGrid.ColumnHeaderCell` must be used inside `DataGrid.Column`.');
	}
	return context;
}
