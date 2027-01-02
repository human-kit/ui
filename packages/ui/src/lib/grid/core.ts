/* eslint-disable @typescript-eslint/no-explicit-any -- rows, values and columns of each type go through this file. */
import {
	Bits,
	Heights,
	KeySet,
	arraySource,
	sortIndex,
	withIds,
	type Key,
	type Source
} from './source.js';
import type { ToolKit } from './agent.js';
import type { Edit, EditMessages, EditRequest } from './data/edit.js';
import type { RangeSummary } from './data/range.js';
import type { Expansion } from './data/flat.js';
import type { FilterType } from './filter/model.js';
import type { GridFilterMessages } from './filter/messages.js';
import type { GridFilterApi } from './filter/index.js';
import type { ColumnPins, GridMenuApi, GridMenuItem, GridMenuMessages } from './menu/index.js';
import type { GridSortApi, GridSortMessages } from './sort/index.js';
import type { GridRenameApi } from './rename/index.js';
import type { GridCopyApi } from './duplicate/index.js';
import type { GridCalculatedApi } from './calculated/index.js';
import type { GridShowValuesApi } from './show-as/index.js';
import type { GridGroupEditApi } from './group-edit/index.js';
import type { GridFindApi } from './find/index.js';
import { gridStyles } from './style-sheets.js';
export type { Expansion, Key, Source };
export type Width = number | `${number}` | `${number}px` | `${number}%` | `${number}fr`;
export type Direction = 'ascending' | 'descending';
/** The place of a column: `x` is from the start of the columns, before any scroll. */
export type ColumnBox<I extends string = string> = {
	id: I;
	x: number;
	width: number;
	pin?: 'left' | 'right';
};
export type SortDescriptor<I extends string = string> = { column: I; direction: Direction };
/** `V` is the type of the value, and `I` the id of the column. */
export type CellCtx<T, V = unknown, I extends string = string> = {
	row: T;
	value: V;
	/** The id of the column, the same as `column.id`. */
	id: I;
	column: ColumnDef<T>;
	key: Key;
	index: number;
	selected: boolean;
};
/** What your own editor gets. `set` changes the value, and `commit` saves it. */
export type EditCtx<T, V = unknown> = {
	row: T;
	value: V;
	set(value: V): void;
	commit(): void;
	cancel(): void;
	error: string | undefined;
};
/** `'row'` edits all the cells of a row as one change. `'batch'` keeps the changes until `edit.apply()`. */
export type EditMode = 'cell' | 'row' | 'batch';
/** The messages of the editors. */
export type GridEditMessages = EditMessages & {
	invalidCell(cell: string, message: string): string;
	discardedCell(cell: string, message: string): string;
	failedCell(cell: string, message: string): string;
	undone: string;
	redone: string;
	/** A list of options with search that has nothing to show. */
	noOptions: string;
	applied(n: number, text?: string): string;
	discarded(n: number, text?: string): string;
};
/** The state and the methods of the edits of a grid: `grid.edit`. */
export type GridEditApi<T = unknown, I extends string = string> = {
	/** Opens the editor of one cell. `false` when the cell cannot be edited. */
	start(key: Key, column: I): boolean;
	/** Saves the open editor. `false` when the value is not valid. */
	commit(): Promise<boolean>;
	cancel(): void;
	undo(): boolean;
	redo(): boolean;
	readonly canUndo: boolean;
	readonly canRedo: boolean;
	/** The changes that wait for `apply`, in the batch mode. */
	readonly changes: Edit<T>[];
	/** Gives all the changes of the batch mode to `onEdit`. `false` when `onEdit` rejected them. */
	apply(): Promise<boolean>;
	discard(): void;
	/** Adds the tool for agents. `gridTools` calls it. */
	tools?(kit: ToolKit): void;
};
/** A cell by the key of its row and the id of its column. */
export type CellRef<I extends string = string> = { key: Key; column: I };
/** A rectangle of cells, from the one where the user started to the one where the user ended. */
export type CellRange<I extends string = string> = { anchor: CellRef<I>; focus: CellRef<I> };
/** What happened with a change of many cells: a paste, a fill or a clear. */
export type RangeChange<I extends string = string> = {
	/** The number of cells with a new value. */
	changed: number;
	/** The cells that keep their value, and why. */
	skipped: { key: Key; column: I; message: string }[];
	/** `false` when `onEdit` rejected the change. */
	saved: Promise<boolean>;
};
/** The messages of the cell ranges. */
export type GridRangeMessages = {
	selected(rows: number, columns: number, cells: number): string;
	copied(cells: number): string;
	cut(cells: number): string;
	changed(cells: number): string;
	skipped(cells: number, first: string): string;
	/** Cells of a paste that are past the last row or the last column. */
	outside(cells: number): string;
	readonly: string;
	noEditing: string;
	nothing: string;
};
/** The state and the methods of the cell ranges of a grid: `grid.ranges`. */
export type GridRangeApi<T = unknown, I extends string = string> = {
	/** The selected ranges. The last one is the active one. */
	readonly selected: CellRange<I>[];
	select(ranges: readonly CellRange<I>[]): void;
	selectAll(): void;
	clear(): void;
	/**
	 * The count, sum, average, minimum and maximum of the selected cells. `undefined` while the grid still
	 * reads a large selection, and when no cell is selected.
	 */
	readonly summary: RangeSummary | undefined;
	/** The selected values of each row. */
	read(limit?: number): { key: Key; values: Partial<Record<I, unknown> & Partial<T>> }[];
	/** The text of the selected cells, as `Ctrl`+`C` puts it in the clipboard. */
	copy(options?: RangeCopyOptions): string;
	/** Puts a text with tabs in the cells, from the start of the active range. */
	paste(text: string): Promise<RangeChange<I>>;
	/** Empties the selected cells. */
	erase(): Promise<RangeChange<I>>;
	/** Copies the first line of each range over the rest of it, as `Ctrl`+`D` and `Ctrl`+`R`. */
	fill(direction: 'down' | 'right'): Promise<RangeChange<I>>;
	/** Adds the tools for agents. `gridTools` calls it. */
	tools?(kit: ToolKit): void;
};
/** A group of rows, or a row with rows inside. `level` starts at 1. */
export type GroupInfo<I extends string = string> = {
	/** It stays the same when the data changes. `expand` and `collapse` take it. */
	key: Key;
	level: number;
	/** The number of rows below the group, after the filter. */
	count: number;
	expanded: boolean;
	/** The column of a row group. A tree node has none. */
	field: I | undefined;
	value: unknown;
	/** The text that the grid shows. */
	label: string;
};
/** What one position of the view holds, in a grid with groups, a tree or details. */
export type ExpansionEntry<T = unknown, I extends string = string> =
	| { kind: 'row'; key: Key; row: T }
	| { kind: 'group'; key: Key; group: GroupInfo<I> }
	| { kind: 'total'; key: Key; group: GroupInfo<I> | undefined }
	| { kind: 'detail' | 'loading' | 'error'; key: Key; row: T };
/** The state and the methods of groups and trees: `grid.expansion`. */
export type GridExpansionApi<T = unknown, I extends string = string> = {
	/** The columns of the row groups, the first level first. */
	readonly groupBy: I[];
	setGroupBy(ids: readonly I[]): void;
	/**
	 * Of server rows: the number of selected rows, with the rows that did not load. `null` when the grid
	 * cannot know it, as after "select all" with groups.
	 */
	selectedCount?(): number | null;
	/** The texts of groups and trees, in the language of the grid. */
	readonly messages: GridHierarchyMessages;
	/** The columns that can be groups, with the text of their header. */
	readonly groupable: { id: I; label: string }[];
	/** Which groups are open. */
	readonly expanded: Expansion;
	setExpanded(state: Expansion): void;
	isExpanded(key: Key): boolean;
	/** `false` when no group has this key. */
	expand(key: Key): boolean;
	collapse(key: Key): boolean;
	toggle(key: Key): boolean;
	expandAll(): void;
	collapseAll(): void;
	/** Opens this number of levels, and closes the groups below them. */
	expandToLevel(levels: number): void;
	/** All the groups, also the ones in a closed group. */
	list(): GroupInfo<I>[];
	/** The aggregate of one column for a group, or for all the rows with `null`. */
	aggregate(key: Key | null, column: I): unknown;
	at(position: number): ExpansionEntry<T, I> | undefined;
	/** Puts the rows that \`loadChildren\` gave for a row, or removes them with \`undefined\` to load again. */
	setChildren(key: Key, rows: readonly T[] | undefined): void;
	/** An area that accepts a column header that the user drags. It returns a function that removes it. */
	dropZone(element: HTMLElement, drop: (id: I, x: number) => void): () => void;
	tools?(kit: ToolKit): void;
};
/** The state and the methods of the details of rows: `grid.details`. */
export type GridDetailApi = {
	/** The keys of the rows with an open detail. */
	readonly keys: Key[];
	set(keys: Iterable<Key>): void;
	isOpen(key: Key): boolean;
	open(key: Key): boolean;
	close(key: Key): boolean;
	toggle(key: Key): boolean;
	closeAll(): void;
};
export type GridHierarchyMessages = {
	expand(name: string): string;
	collapse(name: string): string;
	total(name: string): string;
	grandTotal: string;
	group: string;
	blank: string;
	loading: string;
	failed: string;
	retry: string;
	selectGroup(name: string): string;
	showDetail(name: string): string;
	hideDetail(name: string): string;
	detail(name: string): string;
	groupedBy(names: string): string;
	ungrouped: string;
	expandedAll: string;
	collapsedAll: string;
	/** The group panel. */
	groups: string;
	addGroup: string;
	removeGroup(name: string): string;
	dropHere: string;
	groupByColumn(name: string): string;
};
/** What the snippet \`group\` gets. */
export type GroupCtx<G extends GroupInfo = GroupInfo> = {
	group: G;
	expanded: boolean;
	toggle(): void;
};
/** What the snippet `aggregate_<id>` gets. `group` and `row` are both absent in the total of all rows. */
export type AggregateCtx<T, V = unknown> = {
	value: V;
	group: GroupInfo | undefined;
	/** The row of a tree with rows inside. */
	row: T | undefined;
	column: ColumnDef<T>;
};
/** What the snippet \`rowDetail\` gets. */
export type DetailCtx<T> = { row: T; key: Key; close(): void };
export type RangeCopyOptions = {
	/** `'formatted'`, the default, gives the texts that the grid shows. `'raw'` gives the values. */
	values?: 'formatted' | 'raw';
	/** A first line with the headers. */
	header?: boolean;
	/** Puts a `'` before a text that a spreadsheet can run as a formula. */
	escapeFormulas?: boolean;
};
/** What the module of edits lets a different module do with the cells. */
export type CellPort = {
	canEdit(index: number, column: string): boolean;
	/** One change through `onEdit`, and one step of undo. A `text` goes through the parser of the column. */
	write(
		cells: {
			index: number;
			column: string;
			value?: unknown;
			text?: string;
			/** The cell that the value comes from, for a copy and a fill. */
			from?: { index: number; column: string };
		}[]
	): Promise<{
		changed: number;
		skipped: { index: number; column: string; message: string }[];
		saved: Promise<boolean>;
	}>;
	/** Shows a message on a cell. */
	notify(cell: HTMLElement, text: string): void;
	/** A step of undo for a change that is already done, and many changes as one step. */
	record?(patch: { undo(): void; redo(): void }): void;
	group?<R>(changes: () => R): R;
	/** Why a text is not a value for a cell. `undefined` for a correct one. */
	test?(index: number, column: string, text: string): Promise<string | undefined>;
};
/** The places of the rows and the columns, for a module that draws on the rows. */
export type GridGeometry = {
	/** The element of the rows. Its `0` is at `base` in the content. */
	readonly body: HTMLElement;
	/** The visible columns: position in the content, width, and the distance to its side when pinned. */
	readonly columns: readonly {
		id: string;
		x: number;
		w: number;
		edge: number;
		align?: 'left' | 'center' | 'right';
		class?: string | ((row: never) => string | undefined);
		rowHeader?: boolean;
		kind?: 'data' | 'selection';
		rowSpan?: unknown;
	}[];
	/** The number of columns pinned at the start and at the end. */
	readonly start: number;
	readonly end: number;
	/** The width that the user sees, and the height of the rows that the user sees. */
	readonly width: number;
	readonly height: number;
	readonly base: number;
	/** The horizontal scroll at the last paint, as a distance from the start. */
	readonly scroll: number;
	readonly rtl: boolean;
	top(position: number): number;
	size(position: number): number;
	/** The position of the row at `y` in the content. */
	rowAt(y: number): number;
};
/** What the grid gives to an optional module. */
export type PluginHost<T> = {
	/** The state and the methods. Not for `source`, `view` and `cell`: the grid calls them before it exists. */
	readonly grid: GridApi<T>;
	readonly root: HTMLElement;
	readonly geometry: GridGeometry;
	options(): GridOptions<T>;
	columns(): ColumnDef<T>[];
	/** The position in the items of the row at the position `p` of the view. */
	at(p: number): number;
	source(): Source<T>;
	rowName(index: number): string;
	/** The value and the text of a cell. */
	value(index: number, column: ColumnDef<T>): unknown;
	/** The value of the row itself, also of a tree row that shows the total of the rows inside it. */
	ownValue(index: number, column: ColumnDef<T>): unknown;
	text(index: number, column: ColumnDef<T>): string;
	/** The module of edits, in a grid that has it. */
	editor(): CellPort | undefined;
	/** `false` for a row of a module that a copy of cells leaves out, such as a detail. */
	copies(index: number): boolean;
	/** The position of an item in the order of the view, before the rows of a different module. */
	place(index: number): number;
	isSelected(index: number): boolean;
	isSelectable(index: number): boolean;
	/** Paints the checkbox of a selection cell. */
	box(cell: HTMLElement, ctx: CheckboxCtx): void;
	/** The sort. It is also known while the grid reads the items the first time. */
	sort(): SortDescriptor | undefined;
	/** Sorts the rows again, after a module changed how they sort. */
	reorder(): void;
	/** Puts the columns in place again, after a module changed which ones show or their order. */
	relay(): void;
	/** Says a text to the users of a screen reader. */
	say(message: string): void;
	/** The element of the footer. It is on the page only while it has rows. */
	readonly foot: HTMLElement;
};
/** A row element of the grid, for a module that changes it. */
export type GridRow = HTMLElement & {
	/** Its position in the view, and the index of its item. */
	_p: number;
	_i: number;
	_cs: (HTMLElement & { _c: number })[];
	_sec: boolean;
	_x: boolean;
	_dirty: boolean;
	/** The columns moved, and the cells of this row did not yet. */
	_late?: boolean;
};
/**
 * The inside of a grid, for a module that does more than the hooks: it gets this object in `extend`, before
 * the grid reads the items. A grid without such a module pays nothing for it. An application does not use it.
 */
export type GridKernel<T = unknown> = PluginHost<T> & {
	readonly head: HTMLElement;
	/** The focused cell. */
	readonly focused: { r: number; c: number };
	/** Rows of the module. The grid lays out and removes their cells. */
	readonly extras: GridRow[];
	now(): {
		rows: GridRow[];
		view: Uint32Array | null;
		count: number;
		tops: Heights | null;
		total: number;
		base: number;
		shift: number;
		selected: Bits;
	};
	/** The number of rows of the module above and below the scroll. */
	edges(above: number, below: number): void;
	/** Changes the height of the row at a position. */
	grow(position: number, by: number): void;
	/** `true` when the focus is in the grid. */
	holds(): boolean;
	arrange(): void;
	load(data: readonly T[] | Source<T>): void;
	commit(next: Bits, anchor: number, keepOff?: boolean, silent?: boolean): void;
	all(had?: boolean): void;
	sizes(): void;
	render(): void;
	rove(): void;
	mkRow(): GridRow;
	putRow(row: GridRow, position: number, lazy: boolean): void;
	syncCells(row: GridRow, header: boolean): void;
	clearRow(row: GridRow): void;
	paintState(row: GridRow): void;
	fillCell(cell: GridRow['_cs'][number], index: number, position: number): void;
	putCell(cell: GridRow['_cs'][number], column: number, header: boolean, plain?: boolean): void;
	pos(cell: GridRow['_cs'][number]): void;
	unobserve(row: HTMLElement): void;
};
/**
 * The rows that a module adds to the items, such as group rows. Its indexes start at the number of items.
 * An application does not use it.
 */
export type RowModel<T = unknown> = {
	/** The list that the grid and the other modules read, made from `data`. */
	data(data: readonly T[] | Source<T>): readonly T[] | Source<T>;
	source(source: Source<T>, data: readonly T[] | Source<T>): Source<T>;
	/** The list of the view: the items of `order`, and the rows of the module. */
	view(order: Uint32Array | null): Uint32Array | null;
	/** The key of a row of the module, and its index from that key. */
	key(index: number): Key;
	indexOf(key: Key): number;
	/** `true` when the module has rows with a height of their own. */
	tall(): boolean;
	height(index: number): number | undefined;
	/** A row with one cell as wide as the grid. */
	full(index: number): boolean;
	/** `true` when a copy of cells takes this row of the module. */
	/** For the HTML of the server: the space before the text of a cell, and the parts beside the text. */
	first?(
		index: number,
		column: ColumnDef<T>
	):
		| {
				space: number;
				toggle?: number;
				detail?: number;
				open: boolean;
				/** The text is the name of the row. */
				named?: boolean;
				count?: string;
		  }
		| undefined;
	copies(index: number): boolean;
	/** The module gives the selection, and can give the value, of this row. */
	owns(index: number): boolean;
	/** `true`: the module gives the value and the text of this cell. */
	gives(index: number, column: ColumnDef<T>): boolean;
	value(index: number, column: ColumnDef<T>): unknown;
	text(index: number, column: ColumnDef<T>): string;
	selected(index: number): boolean | 'mixed' | undefined;
	select(index: number): void;
	/** The selection of the grid changed. */
	stale(): void;
	columns(columns: ColumnDef<T>[]): ColumnDef<T>[];
	row(element: HTMLElement, index: number, position: number): void;
	cell(cell: HTMLElement, index: number, position: number, column: ColumnDef<T>): void;
	fill(cell: HTMLElement, index: number, position: number): void;
	keydown(event: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean;
	click(event: MouseEvent, cell: HTMLElement, double: boolean): boolean;
	/** After the grid puts its rows and columns in place. `y` is the position of the view in the content. */
	paint(y: number): void;
	/** Before the grid gives a row element the row at an index. `section` tells the kind of that row. */
	prepare?(row: GridRow, index: number, section: boolean): void;
	/** Before the grid measures the content. The result is the least height of the body. */
	sized?(): number;
	/** After the grid sets its options. */
	chrome?(): void;
	/** After the grid fills its mounted rows again, because values can be new. */
	refresh?(): void;
	/** Puts the copies of the rows that stay at the top up to date. */
	stick?(): void;
	/** How recycled rows of two kinds get their elements. */
	pool?: { fit(row: GridRow, position: number): boolean; rest: GridRow[] };
	/** Rows that stay at the top and at the bottom. */
	fixed(): readonly [top: number[], bottom: number[]];
	/** Rows that stay at the top while their rows scroll, and the place of each one below the header. */
	sticky(y: number): { index: number; position: number; top: number }[];
	/** The height of the rows that stay above the row at this position. */
	inset(position: number): number;
	/** Opens what hides an item. `true` when the list must be made again. */
	reveal(index: number): boolean;
	/** The nearest row that shows, for a row that the list does not have any more. */
	near(index: number): number;
	/** New options: `'load'` reads the items again, and `'view'` makes the list again. */
	update(changed: object): 'load' | 'view' | undefined;
};
/** Where an optional module changes the work of the grid. */
export type PluginHooks<T, A = unknown> = {
	source?(source: Source<T>, data: readonly T[] | Source<T>): Source<T>;
	/** The positions of the items in the order of the view, after the filter and the sort. */
	view?(order: Uint32Array | null): Uint32Array | null;
	/** The position of a visible column whose cells must stay mounted, or -1. */
	keep?(): number;
	/** After the grid fills a body cell. */
	/** The grid fills all the cells of a row again. */
	row?(element: HTMLElement): void;
	cell?(cell: HTMLElement, index: number, position: number, column: ColumnDef<T>): void;
	/** After the grid puts its rows and columns in place. */
	paint?(): void;
	/** After the grid fills its mounted rows again, because values can be new. */
	refresh?(): void;
	/** `true`: the grid does nothing more with the event. */
	key?(event: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean;
	/**
	 * `'focus'`: the grid focuses the cell and keeps a selection that exists. It calls `onRowAction` only for
	 * `Ctrl`/`Cmd`+click.
	 */
	click?(event: MouseEvent, cell: HTMLElement, double: boolean): boolean | 'focus';
	port?: CellPort;
	/**
	 * The columns of the grid, from the ones of the application: copies, calculated columns and new names.
	 * Unlike `columns`, all the other parts see the result.
	 */
	define?(columns: ColumnDef<T>[]): ColumnDef<T>[];
	/** The next members are for an add-on, such as filters, a sort by many columns or menus. */
	columns?(columns: ColumnDef<T>[]): ColumnDef<T>[];
	/** After the grid fills a header cell. */
	head?(cell: HTMLElement, column: ColumnDef<T>): void;
	/** The state of the checkbox of the header, when the selection of the grid does not tell it. */
	all?(): boolean | 'mixed' | undefined;
	/**
	 * A selection that the grid is about to set, from the one it has now. `replace`: the new one takes the
	 * place of all of it. The result is what the grid sets.
	 */
	pick?(
		next: Bits,
		others: Set<Key>,
		replace: boolean,
		current: Bits,
		anchor: number
	): [next: Bits, others: Set<Key>];
	/** After the grid sets its options. */
	chrome?(): void;
	/** New options. A result other than `undefined` makes the grid make the list again. */
	update?(changed: object): 'load' | 'view' | undefined;
	/** A test of the items that the add-on adds to the filter of the grid. */
	filter?(): ((row: T, index: number) => boolean) | null | undefined;
	/** The height that the add-on adds to the header row, in px. */
	headSize?(): number;
	/** Fills the grid that has no rows. `true`: the grid adds nothing. */
	noRows?(cell: HTMLElement): boolean;
	/** The positions of the items that show, from the whole list of the view, such as for one page. */
	shape?(view: Uint32Array | null): Uint32Array | null;
	/** Shows an item that the grid does not show, such as one of a different page. */
	reveal?(index: number): boolean;
	/**
	 * Rows that are not in the view: the ones before it, for `aria-rowindex`, the ones that the add-on puts at
	 * the top and at the bottom, and the ones after it.
	 */
	count?(): readonly [before: number, top: number, bottom: number, after: number];
	/** After the grid sets the widths and the places of the columns. */
	laid?(): void;
	rows?: RowModel<T>;
	/** Gives the module the inside of the grid, before the grid reads the items. */
	extend?(kernel: GridKernel<T>): void;
	api: A;
	destroy(): void;
};
export type GridPlugin<T = unknown, A = unknown> = (host: PluginHost<T>) => PluginHooks<T, A>;
/** Content of the application in a recycled cell. It mounts one time, and after that it gets `update`. */
export type Renderer<C> = {
	(el: HTMLElement, ctx: C): { update(ctx: C): void; destroy?(): void };
	/** The HTML of the content on the server, before the script of the page draws it. Escape the values. */
	first?(ctx: C): string;
};
export type ColumnDef<T = unknown> = {
	id: string;
	header?: string;
	textValue?: string;
	accessorKey?: string;
	/**
	 * Columns whose cells have the same kind of content, for example a badge. With many columns, a cell that
	 * goes out of view goes first to a column of its type, so its content changes and is not made again.
	 */
	cellType?: string;
	// Methods, and not function properties: a column of one row type is also a column of a wider one.
	accessor?(row: T): unknown;
	format?(value: unknown, row: T): string;
	sortValue?(row: T): unknown;
	align?: 'left' | 'center' | 'right';
	rowHeader?: boolean;
	sortable?: boolean;
	resizable?: boolean;
	/** For a grid with `columnMoving`: with `false`, the column keeps its place. */
	movable?: boolean;
	/** For a grid with `renaming`: the user can change the name of the column. */
	rename?: boolean;
	/** For a grid with `duplicating`: with `false`, the user cannot make a copy of the column. */
	duplicate?: boolean;
	/** For a grid with `groupEditing`: how a new total of a group goes to its rows. */
	groupEdit?: string | object;
	/** For a grid with `showingValues`: how the values show, or `false` for no choice in the menu. */
	showAs?: string | false | object;
	/** For a grid with `cellTooltips`: the text of the tooltip of a cell. */
	tooltip?(row: T): string | undefined;
	/** For a grid with `cellFlash`: `false` for no mark, `'arrow'` for an arrow of a number. */
	flash?: boolean | 'arrow';
	/** For `GridImport`: other titles that a file can use for this column. */
	importNames?: readonly string[];
	/** For a grid with `rowSpanning`: the cell covers the rows below with the same value. */
	// The type of a method: a column of one row type is also a column of a wider one.
	rowSpan?: true | { joins(row: T, previous: T): boolean }['joins'];
	width?: Width;
	defaultWidth?: Width;
	/** A width that depends on the number of rows, as `rowNumbers` needs. `width` wins. */
	fitRows?: (rows: number) => number;
	minWidth?: number;
	maxWidth?: number;
	pin?: 'left' | 'right';
	/** The class of the body cells, or a function that gives the class for each row. */
	class?: string | ((row: T) => string | undefined);
	headerClass?: string;
	/** With 'selection', the column shows the selection checkbox. */
	kind?: 'data' | 'selection';
	cell?: Renderer<CellCtx<T>>;
	headerCell?: Renderer<HeaderCtx<T>>;
	/** Cell edits, for a grid with the `editing` option: `true`, or the checks of the values. */
	edit?: boolean | object;
	/** The content of your own editor. */
	editor?: Renderer<EditCtx<T>>;
	/** The cells have their own controls. Enter or F2 goes to the first one, and Escape goes back to the cell. */
	interactive?: boolean;
	/** The meaning of the column, for an agent. With `agent: false`, the tools do not show the column. */
	description?: string;
	agent?: boolean;
	/** For a grid with `menus`: `false` gives the header of the column no menu, such as in a column of buttons. */
	menu?: false;
	/** Number of columns that the cell of this row covers. A grid with spans mounts all its columns. */
	colSpan?(row: T): number;
	/** The value of a group row: a name such as `'sum'`, or a function of the values of its rows. */
	aggregate?: unknown;
	/**
	 * For a grid with `filtering`: `false` for no filter, the type of the filter, or the type with its values
	 * and operators. Without it, the first value of the column gives the type.
	 */
	filter?:
		| boolean
		| FilterType
		| {
				type?: FilterType;
				values?: readonly unknown[];
				operators?: readonly string[];
				path?: (value: never) => readonly string[];
				newValues?: 'show' | 'hide';
		  };
	/** The content of your own filter. */
	filterCell?: Renderer<any>;
	/** `false` removes the column from the choices of the group panel. */
	groupable?: boolean;
	/** Content of the cell of a group row with an aggregate. */
	aggregateCell?: Renderer<any>;
	/** The column with the indent and the expander. The module of rows sets it. */
	tree?: boolean;
	/** Width change for one arrow key, in px, and the same while the user holds Shift. */
	headerAttributes?: GridAttributes;
	resizeStep?: number;
	resizeShiftStep?: number;
};
/** What `columns` takes: a column with `accessorKey` needs no `id`. */
export type ColumnInput<T = unknown> = Omit<ColumnDef<T>, 'id'> &
	({ id: string } | { id?: string; accessorKey: string });
export type CheckboxCtx = {
	checked: boolean | 'mixed';
	disabled: boolean;
	header: boolean;
	key: Key | undefined;
};
export type FooterCell<T = unknown> = string | Renderer<{ column: ColumnDef<T>; id: string }>;
export type GridAttributes = Record<string, string | number | boolean | null | undefined>;
/** The events that bubble, and the enter and leave of a pointer. The grid listens to them in one place. */
type EventName = Extract<
	keyof HTMLElementEventMap,
	| `${'' | 'dbl' | 'aux'}click`
	| 'contextmenu'
	| `mouse${'down' | 'up' | 'move' | 'over' | 'out' | 'enter' | 'leave'}`
	| `pointer${'down' | 'up' | 'move' | 'over' | 'out' | 'enter' | 'leave' | 'cancel'}`
	| `${'got' | 'lost'}pointercapture`
	| `touch${'start' | 'move' | 'end' | 'cancel'}`
	| `drag${'' | 'start' | 'end' | 'enter' | 'leave' | 'over'}`
	| 'drop'
	| 'wheel'
	| `key${'down' | 'up' | 'press'}`
	| `focus${'in' | 'out'}`
	| `composition${'start' | 'update' | 'end'}`
	| `${'before' | ''}input`
	| 'change'
	| 'submit'
	| 'reset'
	| 'copy'
	| 'cut'
	| 'paste'
	| 'selectstart'
	| `animation${'start' | 'end' | 'iteration' | 'cancel'}`
	| `transition${'run' | 'start' | 'end' | 'cancel'}`
>;
/** One handler for each event, by the name of its attribute: `onclick`, `oncontextmenu`. */
type Handlers<C> = {
	[E in EventName as `on${E}`]?: (context: C, event: HTMLElementEventMap[E]) => void;
};
export type HeaderCtx<T, I extends string = string> = {
	column: ColumnDef<T>;
	sort: Direction | undefined;
	id: I;
};
export type SectionCtx<T> = { row: T; key: Key };
/** `index` is the row of the foot. */
export type FooterCtx<T, I extends string = string> = {
	column: ColumnDef<T>;
	id: I;
	index: number;
};
export type RowEvents<T = unknown> = Handlers<T>;
export type CellEvents<T = unknown, C = CellCtx<T>> = Handlers<C>;
export type HeaderEvents<T = unknown, I extends string = string> = Handlers<HeaderCtx<T, I>>;
export type SectionEvents<T = unknown> = Handlers<SectionCtx<T>>;
export type FooterEvents<T = unknown, I extends string = string> = Handlers<FooterCtx<T, I>>;
/** The part of a grid that holds a node, with the data of that part. See `locate`. */
export type GridHit<T = unknown> =
	| ({ part: 'cell' } & CellCtx<T>)
	| { part: 'row'; row: T; key: Key; index: number; selected: boolean }
	| ({ part: 'section'; index: number } & SectionCtx<T>)
	| ({ part: 'header' } & HeaderCtx<T>)
	| ({ part: 'footer' } & FooterCtx<T>);
export type Messages = {
	selectAll: string;
	selectRow(name: string): string;
	sorted(col: string, d: Direction): string;
	unsorted: string;
	resize(col: string): string;
	width(col: string, w: number): string;
	/** `text` is the number as the locale writes it. */
	selected(n: number, text?: string): string;
	size(w: number): string;
	/** `n` is the position of the row, or -1. `text` is its number as the locale writes it. */
	found(q: string, n: number, text?: string): string;
	empty: string;
	pending: string;
	noSelect: string;
	/** The text of `true` and of `false`. */
	yes: string;
	no: string;
};
export const es: Messages = {
	selectAll: 'Seleccionar todas las filas',
	selectRow: (n) => `Seleccionar ${n}`,
	sorted: (c, d) => `Ordenado por ${c}, ${d === 'ascending' ? 'ascendente' : 'descendente'}`,
	unsorted: 'Sin orden',
	resize: (c) => `Cambiar el ancho de ${c}`,
	width: (c, w) => `${c}: ${w} píxeles`,
	size: (w) => `${w} px de ancho`,
	selected: (n, t = `${n}`) => (n === 1 ? '1 fila seleccionada' : `${t} filas seleccionadas`),
	found: (q, n, t = `${n + 1}`) => (n < 0 ? `Sin resultados para ${q}` : `${q}: fila ${t}`),
	empty: 'Sin datos',
	pending: 'Cargando',
	noSelect: 'Esta fila no se puede seleccionar',
	yes: 'Sí',
	no: 'No'
};
export const en: Messages = {
	selectAll: 'Select all rows',
	selectRow: (n) => `Select ${n}`,
	sorted: (c, d) => `${c} sorted ${d}.`,
	unsorted: 'Sorting cleared.',
	resize: (c) => `Resize ${c}`,
	width: (c, w) => `${c} width ${w}px.`,
	size: (w) => `${w}px wide`,
	selected: (n, t = `${n}`) => (n === 1 ? '1 row selected' : `${t} rows selected`),
	found: (q, n, t = `${n + 1}`) => (n < 0 ? `No results for ${q}` : `${q}: row ${t}`),
	empty: 'No data',
	pending: 'Loading',
	noSelect: 'Selection unavailable for this row.',
	yes: 'Yes',
	no: 'No'
};
export type Selection = KeySet;
export type GridOptions<T = unknown> = {
	data: readonly T[] | Source<T>;
	getKey?: (row: T, i: number) => Key;
	columns: ColumnInput<T>[];
	label?: string;
	labelledby?: string;
	class?: string;
	/** The class of a row. Not for a section row. */
	rowClass?: (row: T) => string;
	/** The class of a section row. */
	sectionClass?: (row: T) => string;
	/** `'auto'` lets each row grow with its content. The grid measures a row before it paints it. */
	/**
	 * The height of each row in pixels, `'auto'` for the height of the content, or a function of the row. A
	 * function is read for each row when the list changes. `undefined` gives `estimatedRowHeight`, or 32.
	 */
	rowHeight?: number | 'auto' | ((row: T) => number | undefined);
	estimatedRowHeight?: number;
	/** The grid is as tall as its rows, up to the `max-height` of the host. */ fit?: boolean;
	headerHeight?: number;
	overscan?: number;
	isSection?: (row: T) => boolean;
	sectionHeight?: number | ((row: T) => number);
	sectionText?: (row: T) => string;
	section?: Renderer<{ row: T; key: Key }>;
	onSectionAction?: (key: Key, row: T) => void;
	selectionMode?: 'none' | 'single' | 'multiple';
	selectionBehavior?: 'toggle' | 'replace' | 'checkbox';
	disabledBehavior?: 'all' | 'selection';
	disallowEmptySelection?: boolean;
	keyboardNavigation?: 'grid' | 'row' | 'none';
	selectedKeys?: Iterable<Key>;
	disabledKeys?: Iterable<Key>;
	hiddenColumns?: Iterable<string>;
	columnWidths?: Iterable<readonly [string, Width]>;
	sort?: SortDescriptor;
	/** With `true`, the application sorts the data. */ manualSort?: boolean;
	locale?: string;
	messages?: Messages;
	footer?: Record<string, FooterCell<T>>[];
	checkbox?: Renderer<CheckboxCtx>;
	resizer?: Renderer<{ column: ColumnDef<T> }>;
	/** The class of the handle that changes the width of a column. */
	resizerClass?: string;
	/** The height that a part of the application covers above a row, for example a bar that stays at the top. */
	scrollInset?: (row: T) => number;
	isRowDisabled?: (row: T) => boolean;
	rowTextValue?: (row: T) => string;
	/** Attributes for each row. Not for a section row. */
	rowAttributes?: (row: T, index: number) => GridAttributes;
	/** Attributes for each section row. */
	sectionAttributes?: (row: T, index: number) => GridAttributes;
	/** Filters in the grid: `filtering` from `./filter`. */
	filtering?: GridPlugin<T, unknown>;
	/** The filter model, for a grid with `filtering`. The type of `GridProps` is the typed one. */
	filter?: any;
	/** A text that each row must have, in some column. */
	quickFilter?: string;
	/** A test of your own, on top of the model. A new function filters again. */
	externalFilter?: (row: T) => boolean;
	/** With `true`, the application filters the data. */ manualFilter?: boolean;
	onFilterChange?: (model: any) => void;
	onQuickFilterChange?: (text: string) => void;
	/** Where the filters of the columns show: a button and a panel, a row below the header, or both. */
	filterDisplay?: 'menu' | 'row' | 'both';
	/** `'button'`: a panel filters only when the user selects "Apply". */
	filterApply?: 'auto' | 'button';
	/** The wait after a typed character, in ms. */
	filterDebounce?: number;
	filterMessages?: Partial<GridFilterMessages>;
	/** The context that the panels get, so that snippets and components in them read it. */
	context?: Map<unknown, unknown>;
	/** A sort by many columns: `multiSort` from `./sort`. */
	sorting?: GridPlugin<T, unknown>;
	/** The keys of the sort, for a grid with `sorting`. */
	sortDescriptors?: readonly SortDescriptor[];
	onSortDescriptorsChange?: (list: SortDescriptor[]) => void;
	sortMessages?: Partial<GridSortMessages>;
	/** Optional modules, such as the ones of column moves, header groups, pinned rows and pages. */
	plugins?: GridPlugin<T, unknown>[];
	/** Header menu, context menu and column chooser: `menus` from `./menu`. */
	menus?: GridPlugin<T, unknown>;
	/** Changes the items of the menu of a column, or of a cell. */
	headerMenu?: (items: GridMenuItem[], header: any) => GridMenuItem[];
	cellMenu?: (items: GridMenuItem[], cell: any) => GridMenuItem[];
	/** The order and the pins of the columns, for a grid with `menus`. */
	columnOrder?: readonly string[];
	columnPins?: ColumnPins;
	onColumnOrderChange?: (ids: string[]) => void;
	onColumnPinsChange?: (pins: ColumnPins) => void;
	menuMessages?: Partial<GridMenuMessages>;
	/** The module of cell edits: `editing` from `@human-kit/ui/grid/edit`. */
	editing?: GridPlugin<T, { edit: GridEditApi<T> }>;
	/**
	 * Gets each change of the cells. The grid does not change the items. A promise shows the new values as
	 * pending, and a rejection takes them back.
	 */
	onEdit?: (edits: Edit<T>[], request: EditRequest<T>) => unknown;
	editMode?: EditMode;
	/** The changes that wait for `edit.apply()`, after each change of them. */
	onStage?: (edits: Edit<T>[]) => void;
	editMessages?: Partial<GridEditMessages>;
	cellAttributes?: (ctx: CellCtx<T>) => GridAttributes;
	/** Handlers for the events of the body rows, for example `oncontextmenu`. Not for a section row. */
	rowEvents?: RowEvents<T>;
	/** Handlers for the events of the body cells. They run before `rowEvents`. */
	cellEvents?: CellEvents<T>;
	/** Handlers for the events of the header cells. */
	headerEvents?: HeaderEvents<T>;
	/** Handlers for the events of the section rows. */
	sectionEvents?: SectionEvents<T>;
	/** Handlers for the events of the foot cells. */
	footerEvents?: FooterEvents<T>;
	empty?: string | ((el: HTMLElement) => void);
	onSelectionChange?: (s: Selection) => void;
	onSortChange?: (s: SortDescriptor | undefined) => void;
	onRowAction?: (key: Key, row: T) => void;
	onColumnWidthsChange?: (w: Map<string, Width>) => void;
	onColumnResizeStart?: (id: string) => void;
	onColumnResizeEnd?: (w: Map<string, Width>) => void;
	onHiddenColumnsChange?: (ids: string[]) => void;
	onRangeChange?: (from: number, to: number) => void;
	/** Rows in groups: `grouping` from `./group`. */
	grouping?: GridPlugin<T, unknown>;
	/** Rows with rows inside: `tree` from `./tree`. */
	tree?: GridPlugin<T, unknown>;
	/** Content below a row: `detail` from `./detail`. */
	detail?: GridPlugin<T, unknown>;
	groupBy?: readonly string[];
	/** One column for all levels, one column for each level, or a row as wide as the grid. */
	groupDisplay?: 'column' | 'columns' | 'rows' | 'inline';
	groupColumn?: { header?: string; width?: Width; minWidth?: number; pin?: 'left' | 'right' };
	/** A row with the totals of each open group. */
	groupTotals?: 'top' | 'bottom' | 'none';
	/** A row with the totals of all the rows. */
	grandTotal?: 'top' | 'bottom' | 'none';
	pinGrandTotal?: boolean;
	stickyGroups?: boolean;
	groupSort?: 'ascending' | 'descending' | ((a: any, b: any) => number);
	/** The values of each column that always have a group in the first level, in their order. */
	groupValues?: Readonly<Record<string, readonly unknown[] | undefined>>;
	/** Which rows the checkbox of a group selects. */
	groupSelects?: 'filtered' | 'all' | 'self';
	keepGroupedColumns?: boolean;
	onGroupByChange?: (ids: string[]) => void;
	group?: Renderer<GroupCtx>;
	expanded?: Expansion;
	onExpandedChange?: (state: Expansion) => void;
	getChildren?: (row: T) => readonly T[] | null | undefined;
	getPath?: (row: T) => readonly string[];
	parentKey?: string;
	hasChildren?: (row: T) => boolean;
	loadChildren?: (row: T) => PromiseLike<readonly T[]>;
	treeColumn?: string;
	rowDetail?: Renderer<DetailCtx<T>>;
	hasDetail?: (row: T) => boolean;
	detailHeight?: number;
	detailKeepAlive?: boolean;
	detailKeys?: Iterable<Key>;
	onDetailKeysChange?: (keys: Selection) => void;
	hierarchyMessages?: Partial<GridHierarchyMessages>;
	/** Selection, clipboard and fill of cell ranges: `ranges` from `./range`. */
	ranges?: GridPlugin<T, { ranges: GridRangeApi<T> }>;
	onCellSelectionChange?: (ranges: CellRange[]) => void;
	copyOptions?: RangeCopyOptions;
	rangeMessages?: Partial<GridRangeMessages>;
};
type Mods = { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean };
type CellEl = HTMLElement & {
	_c: number;
	_t: Text | null;
	_s: string;
	_id: string;
	_a: string;
	_p: string | undefined;
	_h: boolean | undefined;
	_f: boolean;
	_r: { update(c: any): void; destroy?(): void } | null;
	_k: string;
	_st: number;
	_n: number;
	_at: GridAttributes | null;
	/** The cell of a row across the columns. */
	_sc?: boolean;
	/** How far it goes back to stay in view. */
	_by?: number;
	/** The class that the column gave for the row of the cell. */
	_cls?: string;
	/** What the content of the cell was drawn with. */
	_was?: { row: unknown; value: unknown; id: string; draw: unknown };
	/** The content of the application in the resize handle. */
	_hr?: { update(c: any): void } | null;
};
type RowEl = HTMLElement & {
	_p: number;
	_i: number;
	/** The key of the row that the element shows. */
	_id?: Key;
	_cs: CellEl[];
	_sec: boolean;
	/** A row of a module, such as a group row. */
	_x: boolean;
	_dirty: boolean;
	/** The columns moved, and the cells of this row did not yet. */
	_late?: boolean;
	/** The distance that its pinned cells have now: see `holdRow`. */
	_held?: number;
	/** It waits out of the grid for a row of its kind. */
	_spare?: boolean;
	_sr: { update(c: any): void; destroy?(): void } | null;
	/** The section row that the content was drawn with. */
	_row?: unknown;
	_at: GridAttributes | null;
};
type Col<T> = ColumnDef<T> & { x: number; w: number; min: number; edge: number };
/** How many rows out of view wait for their turn. */
const SPARE = 64;
const MIN = 60,
	MAX_PX = 15e6,
	ENUMERATED = /^(aria-|draggable$|spellcheck$|contenteditable$)/;
const words = (text: string) => text.split(/\s+/).filter(Boolean);
let uid = 0;
const el = (cls: string, role?: string) => {
	const d = document.createElement('div');
	d.className = cls;
	if (role) d.setAttribute('role', role);
	return d;
};
const attr = (e: Element, k: string, v: string | number | boolean | null | undefined) => {
	if (v === null || v === undefined || v === false) {
		if (e.hasAttribute(k)) e.removeAttribute(k);
	} else {
		const s = v === true ? 'true' : String(v);
		if (e.getAttribute(k) !== s) e.setAttribute(k, s);
	}
};
/** A rule in the layer `base`: a class of the application wins, also a class that is in a later layer. */
const look = (...rules: string[]) => rules.map((rule) => `@layer base{${rule}}`);
// Each `:where` has one selector. With a list in it, the browser tests the rule on every element of the page.
// A rule that no application must change is not in a layer. All the rest is in `look`: the utilities of Tailwind
// are in a layer, and a rule with no layer wins over them, whatever its weight.
/** How far the rows go from their base, in px. The drawing of the body is that big, and it is not kept whole. */
const FAR = 20000;
const VIEW = '.hkg>.hkg-space>.hkg-view>';
const CSS_BASE = [
	// A grid far from the view costs nothing: with a size of its own, the browser can leave its content out. The
	// drawings of each grid of a page made each frame of a scroll slower, also of a scroll in a different grid.
	':where(.hkg){position:relative;overflow:auto;overflow-anchor:none;contain:strict;content-visibility:auto;height:100%;width:100%}',
	// The view does not scroll with the browser. It moves only in the frame that paints it, so no empty area can show.
	':where(.hkg-space){position:relative}',
	':where(.hkg-view){position:sticky;top:0;inset-inline-start:0;overflow:hidden;overflow:clip;contain:strict}',
	':where(.hkg-head),:where(.hkg-foot),:where(.hkg-body){position:absolute;inset-inline-start:0}',
	':where(.hkg-head),:where(.hkg-foot){z-index:2}',
	// The browser keeps the drawing of the body and only moves it. That drawing starts at its first row, so
	// each row that came or went moved all the others inside of it, and then all of it was drawn again. This
	// box, which nobody sees, gives it an edge that stays. It must draw something to count.
	'.hkg-body{will-change:transform}',
	`.hkg-body::before{content:"";position:absolute;top:${-FAR - 5000}px;inset-inline-start:0;width:100%;height:${2 * FAR + 10000}px;background:rgb(0 0 0/.002);pointer-events:none}`,
	...look(':where(.hkg-head),:where(.hkg-foot),:where(.hkg-r){background:var(--hkg-bg,Canvas)}'),
	':where(.hkg-head){top:0}',
	':where(.hkg-r){box-sizing:border-box;width:100%;contain:layout size style}',
	':where(.hkg-body>.hkg-r){position:absolute;top:0;inset-inline-start:0}',
	':where(.hkg-head>.hkg-r),:where(.hkg-foot>.hkg-r){position:relative}',
	...look(':where(.hkg-head>.hkg-r),:where(.hkg-foot>.hkg-r){background:none}'),
	':where(.hkg-c){position:absolute;top:0;height:100%;box-sizing:border-box;contain:size layout}',
	...look(
		':where(.hkg-c){display:block;padding-inline:8px;overflow:hidden;overflow:clip;white-space:nowrap;text-overflow:ellipsis}'
	),
	// A text is in the middle through the line height of its row, which costs nothing. `align-content` has a cost
	// for each cell, so only a cell with other content has it: `hkg-x`, a section cell and an editor.
	...look(
		':where(.hkg-x),:where(.hkg-sec),:where([data-grid-editing]){align-content:center;align-content:safe center}',
		':where(.hkg-vary>.hkg-space>.hkg-view>.hkg-body>.hkg-r>.hkg-c){align-content:center;align-content:safe center}',
		':where(.hkg-c[data-pinned]){background:var(--hkg-pin-bg,var(--hkg-bg,Canvas))}'
	),
	':where(.hkg-c[data-pinned]){z-index:1}',
	// A line where the pinned columns end: the other columns go below it.
	...look(
		':where(.hkg-c[data-pin-edge][data-pinned=left]){border-inline-end:1px solid color-mix(in srgb,CanvasText 18%,transparent)}',
		':where(.hkg-c[data-pin-edge][data-pinned=right]){border-inline-start:1px solid color-mix(in srgb,CanvasText 18%,transparent)}'
	),
	// rows that grow with their content: every cell is in the same grid area, so the tallest one gives the height
	':where(.hkg-auto>.hkg-space>.hkg-view>.hkg-body>.hkg-r){display:grid;grid-template-columns:100%;contain:layout style}',
	':where(.hkg-auto>.hkg-space>.hkg-view>.hkg-body>.hkg-r>.hkg-c){grid-area:1/1;justify-self:start;position:relative;height:auto;contain:layout}',
	...look(
		':where(.hkg-auto>.hkg-space>.hkg-view>.hkg-body>.hkg-r>.hkg-c){align-content:normal;white-space:normal;overflow-wrap:anywhere;padding-block:6px}'
	),
	'.hkg-c[hidden]{display:none}',
	// A cell is used again for another row or column, and must not run a transition from the color of the one before.
	// A transition is for the pointer, so the cell below it has them. It is one rule and not a mark on what
	// changes: a mark makes the browser compute the style of all that is in the row.
	'.hkg-body>.hkg-r>.hkg-c:not(.hkg-sec,:hover) *{transition:none!important}',
	':where(.hkg-fit){max-height:inherit}',
	// The row that says that there are no rows. It goes over the rule of the height of the rows, and
	// an add-on can still set its own height.
	'.hkg>.hkg-space>.hkg-view>.hkg-body>.hkg-r.hkg-empty{height:var(--hkg-empty)}',
	...look(
		':where(.hkg-empty>.hkg-c){display:flex;flex-wrap:wrap;gap:8px;place-content:center;align-items:center;white-space:normal}'
	),
	// Shift and a click add a column to the sort: the browser must not select the text of the headers then.
	// A drag or a double press on a header must not mark its text.
	':where(.hkg-head){-webkit-user-select:none;user-select:none}',
	// `all` would also take the outline of the focus away, which is in the layer.
	':where(.hkg-st){all:unset;outline:revert-layer;outline-offset:revert-layer;cursor:pointer;display:block;width:100%;height:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:top}',
	...look(
		':where(.hkg-st:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}'
	),
	'@media (pointer:coarse){:where(.hkg-rs){width:24px}}',
	...look(
		':where(.hkg-c:focus-visible),:where(.hkg-r:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}',
		':where(.hkg-c:focus),:where(.hkg-r:focus){scroll-margin:0}'
	),
	// The cells are positioned, so they paint over the outline of their row: a cell with a color cuts it. The
	// row draws its outline again over them, with the look that the application gives to it. The border below
	// has the size of the one of the row, so the two outlines are at the same place.
	':where(.hkg-body>.hkg-r):is(:focus-visible,[data-focus-visible])::after{content:"";position:absolute;top:0;inset-inline-start:0;z-index:3;width:100%;height:100%;box-sizing:content-box;border:0;border-bottom:inherit;border-bottom-color:transparent;outline:inherit;outline-offset:inherit;pointer-events:none}',
	// The sign of the sort is a drawing in the color of the text, after the title.
	':where(.hkg-st[data-sorted]:not([data-custom]))::after{content:"";display:inline-block;width:.95em;height:.95em;vertical-align:-.125em;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 19V5M6 11l6-6 6 6%27/%3E%3C/svg%3E") center/contain no-repeat;margin-inline-start:.35em}',
	':where(.hkg-st[data-sort-direction=descending]:not([data-custom]))::after{mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 5v14M6 13l6 6 6-6%27/%3E%3C/svg%3E")}',
	// The text of a header and of its cells share one edge, so at the end the sort sign goes before the text.
	// `data-end` and not a match on the `style` attribute: with that one, the browser checks each cell that moves.
	':where(.hkg-st[data-end])::after{content:none}',
	':where(.hkg-st[data-end][data-sorted]:not([data-custom]))::before{content:"";display:inline-block;width:.95em;height:.95em;vertical-align:-.125em;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 19V5M6 11l6-6 6 6%27/%3E%3C/svg%3E") center/contain no-repeat;margin-inline-end:.35em}',
	':where(.hkg-st[data-end][data-sort-direction=descending]:not([data-custom]))::before{mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 5v14M6 13l6 6 6-6%27/%3E%3C/svg%3E")}',
	'@media (forced-colors:active){.hkg-st::before,.hkg-st::after{forced-color-adjust:none}}',
	':where(.hkg-rs){position:absolute;inset-inline-end:-1px;top:0;width:9px;height:100%;cursor:col-resize;touch-action:none}',
	':where(.hkg-rs[data-resizable-direction=left]){inset-inline-end:auto;inset-inline-start:-1px}',
	...look(
		':where(.hkg-rs:not([data-custom]):focus-visible),:where(.hkg-rs[data-resizing]:not([data-custom])){outline:2px solid transparent;background:linear-gradient(var(--hkg-accent,Highlight),var(--hkg-accent,Highlight)) center/3px 100% no-repeat}'
	),
	// With the content of the application, the handle has no look. It is centered on the line between the columns.
	':where(.hkg-rs[data-custom]){display:flex;align-items:center;justify-content:center;width:12px;inset-inline-end:-6px}',
	':where(.hkg-rs[data-custom][data-resizable-direction=left]){inset-inline-end:auto;inset-inline-start:-6px}',
	'@media (pointer:coarse){:where(.hkg-rs[data-custom]){width:24px;inset-inline-end:-12px}:where(.hkg-rs[data-custom][data-resizable-direction=left]){inset-inline-end:auto;inset-inline-start:-12px}}',
	'.hkg-r[data-resize-edge] *{cursor:col-resize}',
	...look(
		// With the content of the application, the box has no look: it is as large as its cell.
		':where(.hkg-cb[data-custom]){display:flex;align-items:center;justify-content:center;width:100%;height:100%}',
		// The same box as `hkg-box` of the panels: see `parts/look.svelte`.
		':where(.hkg-cb:not([data-custom])){display:inline-grid;place-items:center;width:1rem;height:1rem;box-sizing:border-box;border:1px solid color-mix(in srgb,var(--hkg-ink,CanvasText) 60%,var(--hkg-paper,Canvas));border-radius:var(--hkg-radius,3px);background:var(--hkg-paper,Canvas);color:var(--hkg-paper,Canvas);vertical-align:middle;line-height:1}',
		':where(.hkg-cb:is([aria-checked=true],[aria-checked=mixed]):not([data-custom])){border-color:var(--hkg-ink,CanvasText);background:var(--hkg-ink,CanvasText)}'
	),
	':where(.hkg-cb:is([aria-checked=true],[aria-checked=mixed]):not([data-custom]))::before{content:"";width:.75rem;height:.75rem;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m5 12.5 4.5 4.5L19 7.5%27/%3E%3C/svg%3E") center/contain no-repeat}',
	':where(.hkg-cb[aria-checked=mixed]:not([data-custom]))::before{mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27%3E%3Cpath d=%27M6 12h12%27/%3E%3C/svg%3E")}',
	'@media (forced-colors:active){:where(.hkg-cb:is([aria-checked=true],[aria-checked=mixed]):not([data-custom])){forced-color-adjust:none;border-color:Highlight;background:Highlight;color:HighlightText}}',
	':where(.hkg-cb[aria-disabled=true]){opacity:.4}',
	// The boxes of the panels take the accent of the theme of the application, also in a portal.
	':where([class*=hkg]) :where(input[type=checkbox],input[type=radio],input[type=range]),:where(input[class*=hkg]){accent-color:var(--hkg-accent,auto)}',
	...look(
		':where(.hkg-cb:focus-visible){outline:2px solid var(--hkg-accent,Highlight);outline-offset:2px}'
	),
	// This one fills its cell: a ring outside of it is cut.
	...look(':where(.hkg-cb[data-custom]:focus-visible){outline-offset:-2px}'),
	'.hkg-sr{position:fixed;top:0;left:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}',
	// In forced colors the accent is the one of the system, also where a part turns off the adjust of the
	// browser: an accent of the application must not paint there.
	'@media (forced-colors:active){[class*=hkg],[data-grid-drop-line]{--hkg-accent:Highlight;--hkg-accent-fg:HighlightText;--hkg-range-color:Highlight}}',
	'@media (forced-colors:active){.hkg-r[aria-selected=true] .hkg-c{forced-color-adjust:none;background:Highlight;color:HighlightText}}',
	// The sizes of each grid are in variables on its root: see `setSize`.
	...['head', 'body', 'foot'].map(
		(part, k) =>
			`${VIEW}.hkg-${part}>.hkg-r{height:var(--hkg-h${k});line-height:var(--hkg-l${k},inherit)}`
	),
	// Also the rows that a module keeps at the top, and the drawing of a range over a pinned column.
	// A section row stays in view. These two let a part of it move with the columns, and a part of that stay.
	`${VIEW}.hkg-body>.hkg-r>.hkg-sec [data-grid-scroll]{transform:translateX(var(--hkg-x,0px))}`,
	`${VIEW}.hkg-body>.hkg-r>.hkg-sec [data-grid-scroll] [data-grid-stay]{transform:translateX(calc(-1*var(--hkg-x,0px)))}`,
	// Without specificity, so that one class of the application changes it. The stuck rows of a module are copies
	// of rows of the body.
	...['.hkg-head', ':is(.hkg-body,.hkg-stick)', '.hkg-foot'].map(
		(part, k) =>
			`:where(.hkg[data-grid-lines~='${k}']>.hkg-space>.hkg-view>${part}>.hkg-r>.hkg-c:not(.hkg-x,.hkg-sec,[data-grid-editing])){line-height:var(--hkg-c${k},inherit)}`
	)
];
/** With this number of cells or fewer, the grid keeps all of its rows once it is at rest. */
const FEW_CELLS = 800;
type Core<T> = ReturnType<typeof createGrid<T>>;
/** The state and the methods of a grid. `T` is the type of the rows, and `I` the ids of its columns. */
export type GridApi<T = unknown, I extends string = string> = Omit<
	Core<T>,
	| 'columnLayout'
	| 'setSort'
	| 'toggleSort'
	| 'focus'
	| 'focusRow'
	| 'setHiddenColumns'
	| 'setColumnWidth'
	| 'autoSizeColumn'
	| 'edit'
	| 'ranges'
	| 'expansion'
	| 'details'
> & {
	/** The menus, in a grid with `menus`. */
	readonly menus?: GridMenuApi<I>;
	/** The sort by many columns, in a grid with `sorting`. */
	readonly sorting?: GridSortApi<I>;
	readonly names?: GridRenameApi<I>;
	readonly copies?: GridCopyApi<I>;
	readonly calculated?: GridCalculatedApi<I>;
	readonly shownValues?: GridShowValuesApi<I>;
	readonly groupEdit?: GridGroupEditApi<I>;
	/** Find in the cells, in a grid with `finding`. */
	readonly finder?: GridFindApi;
	/** The filters, in a grid with `filtering`. */
	readonly filtering?: GridFilterApi<T, I>;
	/** Groups and tree rows, in a grid with `grouping` or `tree`. */
	readonly expansion?: GridExpansionApi<T, I>;
	/** Details of rows, in a grid with `detail`. */
	readonly details?: GridDetailApi;
	/** The pages, in a grid with `pagination`. */
	readonly pagination?: import('./pagination/index.js').GridPaginationApi;
	/** The notes of cells, in a grid with `notes`. */
	readonly notes?: import('./notes/index.js').CellNotesApi<I>;
	/** Export to CSV, Excel and PDF, in a grid with `exporting`. */
	readonly exports?: import('./export/index.js').GridExportApi<T, I>;
	/** The pivot, in a grid with `pivoting`. */
	readonly pivot?: import('./pivot/index.js').GridPivotApi<T>;
	/** The charts, in a grid with `charting`. */
	readonly chart?: import('./chart/index.js').GridChartApi<I>;
	/** The formulas, in a grid with `formulas`. */
	readonly formulas?: import('./formula/index.js').GridFormulaApi<T, I>;
	/** Prints all the rows, in a grid with `printing`. */
	readonly print?: import('./print/index.js').GridPrintApi['print'];
	/** The changes of rows, in a grid with `transactions`. */
	readonly transactions?: import('./transactions/index.js').GridTransactionsApi<T>;
	/** The edits, in a grid with the `editing` option. */
	readonly edit?: GridEditApi<T, I>;
	/** The cell ranges, in a grid with the `ranges` option. */
	readonly ranges?: GridRangeApi<T, I>;
	/** The visible columns in their order, with the width that each one has now and its place, in pixels. */
	readonly columnLayout: ColumnBox<I>[];
	setSort(descriptor: SortDescriptor<I> | undefined, quietly?: boolean): void;
	toggleSort(id: I): void;
	focus(index: number, column?: I): void;
	focusRow(key: Key, column?: I): boolean;
	setHiddenColumns(ids: Iterable<I>, silent?: boolean): void;
	setColumnWidth(id: I, width: number, live?: boolean): void;
	autoSizeColumn(id: I): void;
};
/** The options that always have a value. */
const DEFAULTS = {
	rowHeight: 32,
	overscan: 1,
	selectionMode: 'none',
	selectionBehavior: 'toggle',
	disabledBehavior: 'all',
	keyboardNavigation: 'grid',
	messages: en
} as const satisfies Partial<GridOptions>;
type Complete<T> = Required<Pick<GridOptions<T>, keyof typeof DEFAULTS>> & GridOptions<T>;
/** `undefined` is the same as no option: a prop of a component can always pass it. */
function complete<T>(options: GridOptions<T>): Complete<T> {
	const all: Record<string, unknown> = { ...options };
	for (const [name, value] of Object.entries(DEFAULTS)) all[name] ??= value;
	return all as Complete<T>;
}

/** The rules of all the grids. */
const adoptBase = gridStyles(...CSS_BASE);

export function createGrid<T = unknown>(host: HTMLElement, options: GridOptions<T>) {
	host.replaceChildren();
	let o = complete(options);
	const id = 'hkg' + ++uid,
		doc = host.ownerDocument,
		ac = new AbortController(),
		on = { signal: ac.signal };
	const written: Record<string, string> = {};
	const root = el('hkg', 'grid'),
		head = el('hkg-head', 'rowgroup'),
		body = el('hkg-body', 'rowgroup'),
		foot = el('hkg-foot', 'none'),
		space = el('hkg-space', 'presentation'),
		port = el('hkg-view', 'presentation'),
		live = el('hkg-sr'),
		nosel = el('hkg-sr');
	live.setAttribute('role', 'status');
	live.setAttribute('aria-live', 'polite');
	nosel.id = id + '-ns';
	nosel.hidden = true;
	function mk(tag = 'gridcell') {
		const d = el('hkg-c', tag) as unknown as CellEl;
		if (tag === 'columnheader' || o.keyboardNavigation === 'grid') d.tabIndex = -1;
		d._c = -1;
		d._t = null;
		d._r = null;
		d._k = '';
		d._s = '';
		d._id = d._a = '';
		d._p = undefined;
		d._h = undefined;
		d._f = false;
		d._st = 0;
		d._n = 1;
		d._at = null;
		return d;
	}

	function mkRow() {
		const r = el('hkg-r', 'row') as unknown as RowEl;
		r._p = r._i = -1;
		r._cs = [];
		r._sec = false;
		r._x = false;
		r._dirty = false;
		r._sr = null;
		r._at = null;
		return r;
	}

	// An optional module gets the grid before the first read of the rows. A plain grid makes none of this.
	function makeHost(): PluginHost<T> {
		const geometry: GridGeometry = {
			get body() {
				return body;
			},
			get columns() {
				return cols;
			},
			get start() {
				return nl;
			},
			get end() {
				return nr;
			},
			get width() {
				return W;
			},
			get height() {
				return viewH();
			},
			get base() {
				return base;
			},
			get scroll() {
				return tx || 0;
			},
			get rtl() {
				return rtl0;
			},
			top: (p) => topOf(p),
			size: (p) => hOf(p),
			rowAt: (y) => posAt(y)
		};
		return {
			get grid() {
				return api as unknown as GridApi<T>;
			},
			get root() {
				return root;
			},
			get geometry() {
				return geometry;
			},
			options: () => o,
			columns: () => cols0,
			at: (p) => at(p),
			source: () => src,
			rowName: (i) => rowName(i),
			value: (i, c) => val(i, c),
			ownValue: (i, c) => ownVal(i, c),
			text: (i, c) => text(i, c),
			editor: () => edit?.port,
			copies: (i) => more === undefined || i < src.length || more.copies(i),
			place: (i) => (items ? items.indexOf(i) : i),
			isSelected: (i) => sel.has(i),
			isSelectable: (i) => canSelect(i),
			box: (d, x) => {
				const b = (d.firstElementChild as HTMLElement | null) ?? cbox(d as CellEl);
				paintBox(d as CellEl, b, x);
			},
			sort: () => sort,
			say: (m) => say(m),
			get foot() {
				return foot;
			},
			reorder: () => {
				recompute(true);
				all();
			},
			relay: () => {
				const had = focused();
				// A row over all the columns keeps its one cell: the layout reads it.
				for (const r of [...extras, ...rs]) if (!r._sec) clearRow(r);
				clearRow(hr);
				frows.forEach(clearRow);
				layout();
				all(had);
			}
		} as PluginHost<T>;
	}

	// Its own constant: written in the condition below, the types of the modules would refer to themselves.
	const modules: boolean = !!(
		o.editing ||
		o.ranges ||
		o.grouping ||
		o.tree ||
		o.detail ||
		o.sorting ||
		o.filtering ||
		o.menus ||
		o.plugins?.length
	);
	// Not a union with `undefined`: only a module reads it, and each module option makes it.
	const pluginHost: PluginHost<T> = modules ? makeHost() : (null as never);
	const edit: PluginHooks<T, { edit: GridEditApi<T> }> | undefined = o.editing?.(pluginHost),
		range: PluginHooks<T, { ranges: GridRangeApi<T> }> | undefined = o.ranges?.(pluginHost),
		// The three modules of rows share one list, so each one gives the same hooks.
		grown: PluginHooks<T> | undefined =
			pluginHost && [o.grouping, o.tree, o.detail].map((f) => f?.(pluginHost)).find((h) => h),
		more = grown?.rows,
		addons = pluginHost
			? ([o.sorting, o.filtering, o.menus, ...(o.plugins ?? [])]
					.map((f) => f?.(pluginHost))
					.filter(Boolean) as PluginHooks<T>[])
			: [],
		/** A module can add something to a filled cell. A plain grid does no more work for each cell. */
		hooked = !!(more || edit?.cell || range?.cell) || addons.some((p) => p.cell);
	/** Calls one hook of each add-on. */
	function tell(
		name: 'head' | 'chrome' | 'destroy' | 'cell' | 'paint' | 'laid',
		a?: unknown,
		b?: unknown,
		c?: unknown,
		d?: unknown
	) {
		for (const p of addons) (p[name] as ((...x: unknown[]) => void) | undefined)?.(a, b, c, d);
	}

	// ───── data: source to view, as indexes ─────
	/** The measured heights of the rows of a module. */
	const other = new Map<number, number>();
	let src = undefined as unknown as Source<T>,
		view: Uint32Array | null = null,
		/** The items in the order of the view, without the rows of a module. */
		items: Uint32Array | null = null,
		vmask: Bits | null = null,
		count = 0,
		tops: Heights | null = null,
		total = 0,
		tall = new Float32Array(0);
	function auto() {
		return o.rowHeight === 'auto';
	}
	/** Each row has a height of its own. */
	function vary() {
		return typeof o.rowHeight === 'function';
	}
	/** The height of a row without a height of its own. */
	function rh() {
		return typeof o.rowHeight === 'number' ? o.rowHeight : (o.estimatedRowHeight ?? 32);
	}
	function line() {
		return typeof o.rowHeight === 'number' ? o.rowHeight : 32;
	}

	let sel = new Bits(0),
		off = new Set<Key>(),
		dis: Bits | null = null,
		sec: Bits | null = null,
		anchor = -1,
		selectable = 0;
	let filter: ((row: T, index: number) => boolean) | null = null,
		sort: SortDescriptor | undefined = o.sort;
	function at(p: number) {
		return view ? view[p] : p;
	}
	function bits() {
		return new Bits(src.length);
	}

	function val(i: number, c: ColumnDef<T>) {
		return more && more.gives(i, c) ? more.value(i, c) : ownVal(i, c);
	}
	/** The value of a row, also of a tree row that shows the total of the rows inside it. */
	function ownVal(i: number, c: ColumnDef<T>) {
		if (c.accessor) {
			const r = src.row(i);
			return r === undefined ? undefined : c.accessor(r);
		}
		return src.value(i, c.accessorKey ?? c.id);
	}

	function text(i: number, c: ColumnDef<T>): string {
		if (more && more.gives(i, c)) return more.text(i, c);
		const v = val(i, c),
			row = c.format && src.row(i);
		return row !== undefined && c.format
			? c.format(v, row)
			: v == null
				? ''
				: v instanceof Date
					? v.toLocaleDateString(o.locale)
					: typeof v === 'boolean'
						? o.messages[v ? 'yes' : 'no']
						: String(v);
	}

	function label(c: ColumnDef<T>) {
		return c.textValue ?? c.header ?? c.id;
	}

	function isSec(i: number) {
		return more !== undefined && i >= src.length ? more.full(i) : sec !== null && sec.has(i);
	}

	function isDis(i: number) {
		return dis !== null && dis.has(i);
	}

	function blocked(i: number) {
		return !isSec(i) && isDis(i) && o.disabledBehavior === 'all';
	}

	function canSelect(i: number) {
		return o.selectionMode !== 'none' && i < src.length && !isSec(i) && !isDis(i);
	}

	/** Changes keys to bits in one pass. The grid keeps no map from a key to its row. */
	function keyBits(keys: Iterable<Key> | undefined, rest?: Set<Key>): Bits | null {
		const want = new Set(keys ?? []);
		if (!want.size) return null;
		const b = bits();
		let left = want.size;
		for (let i = 0; i < src.length && left; i++) {
			const k = src.key(i);
			if (want.has(k)) {
				b.set(i);
				if (rest) want.delete(k);
				left--;
			}
		}
		if (rest) for (const k of want) rest.add(k);
		return b;
	}
	/** The key of an item, or of a row of a module. */
	function keyOf(i: number) {
		return more && i >= src.length ? more.key(i) : src.key(i);
	}

	function indexOf(k: Key) {
		if (typeof k === 'number' && k >= 0 && k < src.length && src.key(k) === k) return k;
		if (more && typeof k === 'string' && k.startsWith('hkg:')) {
			const i = more.indexOf(k);
			if (i >= 0) return i;
		}
		if (src.indexOf) return src.indexOf(k);
		for (let i = 0; i < src.length; i++) if (src.key(i) === k) return i;
		return -1;
	}

	/** The position of an item, after it opens the rows that hide it. */
	function open(i: number) {
		let p = view ? view.indexOf(i) : i;
		if (p < 0 && i >= 0 && more?.reveal(i)) {
			// `extend` of the module of rows gives this function.
			(pluginHost as unknown as { relayout(): void }).relayout();
			p = view!.indexOf(i);
		}
		if (p < 0 && i >= 0 && addons.some((a) => a.reveal?.(i))) p = view!.indexOf(i);
		return p;
	}

	function posOf(k: Key) {
		const i = indexOf(k);
		if (i < 0 || !view) return i;
		return view.indexOf(i);
	}

	function topOf(p: number) {
		return tops ? tops.top(p) : p * rh();
	}

	function hOf(p: number) {
		return tops ? tops.at(p) : rh();
	}

	function posAt(y: number) {
		return tops ? tops.find(y) : Math.max(0, Math.min(count - 1, Math.floor(y / rh())));
	}

	function secH(i: number) {
		return typeof o.sectionHeight === 'function'
			? i < src.length
				? o.sectionHeight(src.row(i)!)
				: undefined
			: o.sectionHeight;
	}

	function measured(i: number) {
		return i < tall.length ? tall[i] : (other.get(i) ?? 0);
	}

	function compute() {
		let ids: Uint32Array | null = null;
		vmask = null;
		let test = filter;
		for (const p of addons) {
			const own = p.filter?.(),
				before = test;
			if (own) test = before ? (r, i) => before(r, i) && own(r, i) : own;
		}
		if (test) {
			const t = new Uint32Array(src.length);
			let n = 0;
			vmask = bits();
			for (let i = 0; i < src.length; i++) {
				const r = src.row(i);
				if (r !== undefined && test(r, i)) {
					t[n++] = i;
					vmask.set(i);
				}
			}
			ids = t.slice(0, n);
		}
		// An add-on can sort by more columns first: the sort of the grid keeps their order for equal values.
		for (const p of addons) if (p.view) ids = p.view(ids);
		const c = sort && !o.manualSort && cols0.find((c) => c.id === sort!.column);
		if (c) {
			const get = c.sortValue
					? (i: number) => {
							const r = src.row(i);
							return r === undefined ? null : c.sortValue!(r);
						}
					: // A tree puts the rows with a total in their order after this.
						(i: number) => ownVal(i, c),
				d = sort!.direction === 'descending';
			if (!ids) {
				ids = new Uint32Array(src.length);
				for (let i = 0; i < ids.length; i++) ids[i] = i;
			}
			if (!sec) ids = sortIndex(ids, get, d, o.locale);
			else
				for (let a = 0; a < ids.length;) {
					if (sec.has(ids[a])) {
						a++;
						continue;
					}
					let b = a;
					while (b < ids.length && !sec.has(ids[b])) b++;
					ids.set(sortIndex(ids.slice(a, b), get, d, o.locale), a);
					a = b;
				}
		}
		if (edit?.view) ids = edit.view(ids);
		items = ids;
		arrange();
		tally();
	}
	/** The list of the view and the places of its rows. */
	function arrange() {
		let ids = more ? more.view(items) : items;
		for (const p of addons) if (p.shape) ids = p.shape(ids);
		view = ids;
		count = ids ? ids.length : src.length;
		tops = null;
		if (auto())
			tops = new Heights(count, (p) => {
				const i = at(p);
				return measured(i) || (isSec(i) ? secH(i) : undefined) || more?.height(i) || rh();
			});
		else if (
			(sec && o.sectionHeight !== undefined && o.sectionHeight !== o.rowHeight) ||
			vary() ||
			more?.tall()
		) {
			const own = typeof o.rowHeight === 'function' ? o.rowHeight : undefined;
			tops = new Heights(count, (p) => {
				const i = at(p),
					set = more?.height(i) ?? (isSec(i) ? secH(i) || rh() : undefined);
				if (set !== undefined) return set;
				const row = own && i < src.length ? src.row(i) : undefined;
				return (row !== undefined && own!(row)) || rh();
			});
		}
		total = tops ? tops.total : count * rh();
		const f = focusedNode();
		if (
			cols0.some((c) => c.interactive) ||
			(f && body.contains(f) && f !== cellOf(f) && !rowOf(f)?.isSameNode(f))
		)
			keepRows();
	}
	/**
	 * After the rows change their places, each element goes on with its own row. Then a control in a cell
	 * keeps its focus and its draft when a different row comes, goes or moves.
	 */
	function keepRows() {
		const free = new Map(rs.map((r) => [r._id, r]));
		rs.forEach((r, j) => (r._p = -1 - j));
		for (let p = 0; p < count && free.size; p++) {
			const k = keyOf(at(p)),
				r = free.get(k);
			if (!r) continue;
			r._p = p;
			free.delete(k);
		}
		// The row of the control with the focus is not here any more: the same control of the row that takes its place.
		const f = focusedNode() as HTMLElement | null,
			d = f && cellOf(f),
			gone = d && rs.find((r) => r._p < 0 && r.contains(d));
		if (!gone || d === f || !cols[d._c]?.interactive) return;
		const n = [...controls(d)].indexOf(f);
		cancelAnimationFrame(heir);
		heir = requestAnimationFrame(() => {
			const was = doc.activeElement;
			if (n < 0 || (was && was !== doc.body && was !== root)) return;
			const next = rs.find((r) => r._p === act.r)?._cs.find((c) => c._c === d._c);
			if (next) controls(next)[n]?.focus({ preventScroll: true });
		});
	}
	let heir = 0;
	function tally() {
		const all = vmask
			? vmask.count(dis, sec)
			: (() => {
					let n = src.length;
					if (dis || sec) {
						const u = bits();
						u.w.fill(-1);
						if (src.length & 31) u.w[u.w.length - 1] = (2 ** (src.length & 31) - 1) >>> 0;
						n = u.count(dis, sec);
					}
					return n;
				})();
		selectable = all;
	}
	function load(data: readonly T[] | Source<T>) {
		const chosen = src! && (sel.count() || off.size) ? selection() : null,
			ak = src! && act.r >= 0 && act.r < count ? keyOf(at(act.r)) : null,
			an = src! && anchor >= 0 ? src.key(anchor) : null;
		const s0 = src!,
			t0 = tall;
		// A module of rows can make the list first, such as all the rows of a nested tree.
		const given = more ? more.data(data) : data;
		src = Array.isArray(given)
			? arraySource(given as readonly T[], o.getKey)
			: (given as Source<T>);
		if (edit?.source) src = edit.source(src, given);
		if (range?.source) src = range.source(src, given);
		if (more) src = more.source(src, data);
		for (const p of addons) if (p.source) src = p.source(src, data);
		sec = null;
		if (o.isSection) {
			sec = bits();
			for (let i = 0; i < src.length; i++) {
				const r = src.row(i);
				if (r !== undefined && o.isSection(r)) sec.set(i);
			}
		}
		tall = new Float32Array(auto() ? src.length : 0);
		other.clear();
		if (s0 && t0.length)
			for (let i = 0; i < Math.min(tall.length, t0.length); i++)
				if (t0[i] && src.key(i) === s0.key(i)) tall[i] = t0[i];
		dis = keyBits(o.disabledKeys);
		if (o.isRowDisabled)
			for (let i = 0; i < src.length; i++) {
				const r = src.row(i);
				if (r !== undefined && !isSec(i) && o.isRowDisabled(r)) (dis ??= bits()).set(i);
			}
		// The most frequent change is a new value in a row. Then the keys are the same, and so is the selection.
		let same = !!chosen && src.length === s0.length;
		for (let i = 0; same && i < src.length; i++) same = src.key(i) === s0.key(i);
		if (!same) {
			const keep = chosen && new Set(chosen);
			off = new Set();
			sel = (keep && keyBits(keep, off)) || bits();
		}
		anchor = an === null ? -1 : indexOf(an);
		compute();
		if (ak !== null) {
			if (act.r < count && keyOf(at(act.r)) === ak) return;
			let p = posOf(ak);
			// A new value can put the focused row in a closed group. The group opens.
			if (p < 0 && more?.reveal(indexOf(ak))) {
				arrange();
				p = posOf(ak);
			}
			act.r = p >= 0 ? p : count ? Math.min(act.r, count - 1) : -1;
		}
	}

	// ───── columns ─────
	/** What the sort reads from its column. A change of one of these sorts the rows again. */
	function sortedBy() {
		const c = sort && cols0.find((c) => c.id === sort!.column);
		return c ? [c.accessor, c.sortValue, c.accessorKey] : [];
	}

	const hr = mkRow();
	/** Rows of add-ons that are not in the view: before it, at the top, at the bottom and after it. */
	let ex: readonly number[] = [0, 0, 0, 0];
	/** Rows of a module that do not scroll with the others, and their number above and below. */
	const extras: RowEl[] = [];
	let above = 0,
		below = 0,
		/** The widths of the pinned columns, at the start and at the end. */
		lx = 0,
		rx = 0;
	let rs: RowEl[] = [],
		cw: number[] = [],
		ra = -1,
		rb = -1,
		ca = -1,
		cb = -1,
		wr: number[] = [],
		shift = 0,
		lastTop = 0,
		base = 0,
		tx = NaN,
		ty = NaN,
		frows: RowEl[] = [];
	const defined = () => {
		let list = withIds(o.columns) as ColumnDef<T>[];
		for (const p of addons) list = p.define?.(list) ?? list;
		return list;
	};
	let cols0 = defined(),
		hidden = new Set(o.hiddenColumns),
		widths = new Map<string, Width>(o.columnWidths),
		cols: Col<T>[] = [],
		nl = 0,
		nr = 0,
		bw = 0,
		W = 0,
		H = 0,
		spans = false,
		geo = '',
		digits = 0;
	function parse(w: Width | undefined): [number, string] {
		if (w === undefined) return [1, 'fr'];
		if (typeof w === 'number') return [w, 'px'];
		const m = /^([\d.]+)(px|%|fr)?$/.exec(w.trim());
		return m ? [+m[1], m[2] ?? 'px'] : [1, 'fr'];
	}

	function px(n: number) {
		return Math.round(n * 100) / 100 + 'px';
	}

	/** Puts the cells of a row where the columns are now. */
	function posCells(r: RowEl) {
		r._late = false;
		for (const d of r._cs)
			if (d._c < cols.length) {
				pos(d);
				if (d._t && r !== hr && r._i >= 0) clip(d);
				if (spans && r._i >= 0 && r !== hr) spanRow(r);
			}
	}
	function layout(live = false) {
		let v = cols0.filter((c) => !hidden.has(c.id));
		extraHead = 0;
		for (const p of addons) {
			v = p.columns?.(v) ?? v;
			extraHead += p.headSize?.() ?? 0;
		}
		if (more) v = more.columns(v);
		const L = v.filter((c) => c.pin === 'left'),
			R = v.filter((c) => c.pin === 'right');
		const list = [...L, ...v.filter((c) => !c.pin), ...R].map((c) => ({
			...c,
			x: 0,
			w: 0,
			edge: 0,
			min: 0
		})) as Col<T>[];
		nl = L.length;
		nr = R.length;
		let free = W;
		const fr: { c: Col<T>; f: number }[] = [],
			parts: Col<T>[] = [];
		const clamp = (c: Col<T>, w: number) => Math.min(c.maxWidth ?? Infinity, Math.max(c.min, w));
		const last = count + Number(root.dataset.gridPageStart ?? 0);
		digits = 0;
		for (const c of list) {
			if (c.fitRows) digits = String(last).length;
			const [n, u] = parse(c.width ?? widths.get(c.id) ?? c.fitRows?.(last) ?? c.defaultWidth);
			c.min = c.minWidth ?? (u === 'px' ? Math.min(n, MIN) : MIN);
			if (u === '%') parts.push(c);
			if (u === 'fr') {
				fr.push({ c, f: n });
				c.w = clamp(c, 0);
			} else {
				c.w = clamp(c, u === '%' ? (W * n) / 100 : n);
				free -= c.w;
			}
		}
		// A width in `%` is a wish: without room for all the columns, it gives pixels down to its minimum.
		let over = fr.reduce((sum, x) => sum + x.c.w, 0) - free;
		for (let wide = parts; over > 0.01;) {
			wide = wide.filter((c) => c.w > c.min);
			if (!wide.length) break;
			const cut = over / wide.length;
			for (const c of wide) {
				const less = Math.min(cut, c.w - c.min);
				c.w -= less;
				free += less;
				over -= less;
			}
		}
		for (let go = true; go && fr.length;) {
			go = false;
			const s = fr.reduce((a, x) => a + x.f, 0),
				share = Math.max(0, free) / s;
			for (const x of fr.slice()) {
				const w = clamp(x.c, x.f * share);
				if (Math.abs(w - x.f * share) > 0.01) {
					x.c.w = w;
					free -= w;
					fr.splice(fr.indexOf(x), 1);
					go = true;
					break;
				}
			}
			if (!go) for (const x of fr) x.c.w = x.f * share;
		}
		let x = 0;
		for (const c of list) {
			c.x = x;
			x += c.w;
		}
		bw = x;
		let e = 0;
		for (let k = 0; k < nl; k++) {
			list[k].edge = e;
			e += list[k].w;
		}
		e = 0;
		for (let k = list.length - 1; k >= list.length - nr; k--) {
			list[k].edge = e;
			e += list[k].w;
		}
		cols = list;
		if (!live) {
			most = 0;
			dropSpare();
		}
		lx = nl ? list[nl - 1].edge + list[nl - 1].w : 0;
		rx = nr ? list[list.length - nr].edge + list[list.length - nr].w : 0;
		root.classList.toggle('hkg-auto', auto());
		root.classList.toggle('hkg-vary', vary());
		root.classList.toggle('hkg-fit', !!o.fit);
		spans = list.some((c) => c.colSpan);
		if (auto()) {
			const g = list.map((c) => c.id + c.w).join();
			if (g !== geo) {
				geo = g;
				tall.fill(0);
				other.clear();
				if (ready) compute();
			}
		}
		const hs = [headRow(), rh(), line()];
		hs.forEach((h, k) => setSize(`--hkg-h${k}`, k === 1 && auto() ? 'auto' : h + 'px'));
		lead();
		const full = Math.max(W, bw);
		for (const e of [head, body, foot]) e.style.width = px(full);
		space.style.width = px(bw);
		port.style.width = W + 'px';
		port.style.height = H + 'px';
		for (const r of [hr, ...rs, ...frows, ...extras])
			if (r._sec) r._cs[0].style.width = W + 'px';
			// While the user moves the line, the rows out of view wait: each cell that moves has a cost.
			else if (live && r._p >= 0 && (r._p < seenA || r._p >= seenB)) {
				r._late = true;
				rest();
			} else posCells(r);
		if (act.c >= cols.length) act.c = cols.length - 1;
		attr(root, 'aria-colcount', cols.length);
		if (addons.length) tell('laid');
	}

	/** The borders and the padding that the styles of the application give to a row and its cells. */
	const insets = [0, 0, 0];
	function measureInsets() {
		const lists = [[hr], rs, [...foot.children] as RowEl[]];
		for (let k = 0; k < 3; k++)
			for (const row of lists[k]) {
				if (row._sec) continue;
				if (!row.isConnected) break;
				const r = getComputedStyle(row);
				let inset = parseFloat(r.borderTopWidth) + parseFloat(r.borderBottomWidth);
				for (const cell of row._cs) {
					if (cell._k && cell._k !== 't') continue;
					const c = getComputedStyle(cell);
					inset +=
						parseFloat(c.borderTopWidth) +
						parseFloat(c.borderBottomWidth) +
						parseFloat(c.paddingTop) +
						parseFloat(c.paddingBottom);
					break;
				}
				insets[k] = inset || 0;
				break;
			}
		lead();
	}
	/**
	 * The line height of the plain cells: the height inside their row. When a part has only plain cells, its rows
	 * take it and the cells get it from them: then a cell that moves or changes has no rule of its own to apply.
	 * A cell with other content keeps the line height of the host, so then the rule is on the cells.
	 */
	function lead() {
		const inner = [headRow(), rh(), line()];
		let cells = '';
		for (let k = 0; k < 3; k++) {
			// A line height for all the rows cannot put a text in the middle of rows with different heights.
			const value = k === 1 && (auto() || vary()) ? '' : Math.max(0, inner[k] - insets[k]) + 'px',
				onRows = !edit && !more && plain(k);
			// `initial`, and not nothing: a grid in a cell does not take the value of the grid around it.
			setSize(`--hkg-l${k}`, (onRows && value) || 'initial');
			setSize(`--hkg-c${k}`, (!onRows && value) || 'initial');
			if (!onRows) cells += ` ${k}`;
		}
		attr(root, 'data-grid-lines', cells.trim() || null);
	}
	/** `true` when the head, the body or the foot has no cell with other content. */
	function plain(k: number) {
		return k === 0
			? !addons.length && !cols.some((c) => c.headerCell)
			: k === 1
				? !o.isSection && !addons.some((p) => p.cell) && !cols.some((c) => c.cell)
				: !o.footer?.some((f) => Object.values(f).some((v) => typeof v === 'function'));
	}

	/**
	 * A size of this grid, in a variable that the shared rules read. Not in a rule of its own: a change of a style
	 * sheet makes the browser style all the page again, when the page has a web font.
	 */
	function setSize(name: string, value: string) {
		if (written[name] !== value) root.style.setProperty(name, (written[name] = value));
	}

	// A clip on each cell has a cost in the browser. The grid removes it only when the text has room to spare.
	// With a class on the column, with uppercase from CSS or with text that is not Latin, the cell keeps its clip.
	let adv: Float32Array | null = null,
		pad = 0,
		pen: CanvasRenderingContext2D | null = null;
	const probe = el('hkg-c');
	probe.setAttribute('aria-hidden', 'true');
	probe.textContent = '0123 Wide';
	probe.style.cssText =
		'visibility:hidden;width:max-content;contain:layout;height:auto;top:0;inset-inline-start:0';
	function metrics() {
		const c = getComputedStyle(probe);
		pad =
			parseFloat(c.paddingLeft) +
			parseFloat(c.paddingRight) +
			parseFloat(c.borderLeftWidth) +
			parseFloat(c.borderRightWidth);
		pen ??= doc.createElement('canvas').getContext('2d');
		adv =
			pen &&
			c.textTransform === 'none' &&
			c.letterSpacing === 'normal' &&
			c.wordSpacing === '0px' &&
			pad >= 0
				? new Float32Array(592)
				: null;
		if (!adv) return;
		pen!.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
		let m = 0;
		for (let k = 48; k < 58; k++) m = Math.max(m, pen!.measureText(String.fromCharCode(k)).width);
		for (let k = 48; k < 58; k++) adv[k] = m;
	}
	function fits(t: string, c: Col<T>) {
		if (!adv || c.class || c.tree || o.rowClass || o.cellAttributes || auto()) return false;
		let room = (c.w - pad) / 1.15 - 2;
		for (let k = 0; k < t.length; k++) {
			const u = t.charCodeAt(k);
			if (u >= 592) return false;
			const w = adv[u] || (adv[u] = pen!.measureText(t[k]).width || 0.01);
			if ((room -= w) < 0) return false;
		}
		return true;
	}

	function clip(d: CellEl) {
		const f = fits(d._s, cols[d._c]);
		if (f !== d._f) {
			d._f = f;
			d.style.overflow = f ? 'visible' : '';
		}
	}

	/** How far a cell that stays in view goes back, because the body moves to the side with all that is in it. */
	let held = 0,
		/** A scroll paints this frame. */
		scrolling = false,
		liftT: ReturnType<typeof setTimeout> | undefined;
	/**
	 * A pinned cell goes back in each frame of a horizontal scroll. In the drawing of the body, that makes the browser
	 * draw it all again; with a drawing of its own, the cell only moves. But each drawing takes memory and time from all
	 * the page, also from the other grids in it. So only the cells in view have one, and only during that scroll.
	 */
	const lifted = new Set<HTMLElement>();
	function lift(d: HTMLElement) {
		if (!scrolling || lifted.has(d)) return;
		lifted.add(d);
		d.style.willChange = 'transform';
	}
	function lower() {
		for (const d of lifted) d.style.willChange = '';
		lifted.clear();
	}
	/** The cells of a row out of view wait until it comes into view, or until the scroll stops. */
	function holdRow(r: RowEl) {
		if (r._held === held) return;
		r._held = held;
		for (const d of r._cs) hold(d);
	}
	/**
	 * Keeps a pinned cell, or a row across the columns, in view. It is a style of the cell: one rule for all of
	 * them is shorter, but a change of a rule makes the browser look for the rules of each cell again, which was
	 * most of the work of a horizontal scroll.
	 */
	function hold(d: CellEl) {
		const by = d._sc || d._c < nl || d._c >= cols.length - nr ? held : 0;
		if ((d._by ?? 0) === by) return;
		d._by = by;
		d.style.transform = by ? `translateX(${by}px)` : '';
		if (by) lift(d);
		// The parts of a row across the columns that move with them read it: see `data-grid-scroll`.
		if (d._sc) d.style.setProperty('--hkg-x', -by + 'px');
	}
	/** The same for what a module draws: the rows that it keeps at the top, and a range over a pinned column. */
	function holdOthers() {
		if (!more && !range && !addons.length) return;
		const by = held ? `translateX(${held}px)` : '';
		for (const d of port.querySelectorAll<HTMLElement>(
			'.hkg-stick>.hkg-r>:is([data-pinned],.hkg-sec),.hkg-body>[data-pinned],[data-pinned-cell][data-pinned],.hkg-gr>[data-pinned]'
		))
			if (d.style.transform !== by) {
				d.style.transform = by;
				if (by) lift(d);
			}
	}
	function pos(d: CellEl) {
		hold(d);
		const c = cols[d._c],
			k = d._c,
			s = d.style;
		s.insetInlineStart = px(k < nl ? c.edge : k >= cols.length - nr ? W - c.edge - c.w : c.x);
		s.width = px(c.w);
		const a = c.align === 'right' ? 'end' : c.align === 'center' ? 'center' : '';
		if (d._a !== a) s.textAlign = d._a = a;
	}

	// ───── paint ─────
	let tab: HTMLElement | null = null;
	const act = { r: -1, c: 0, e: 'start' as 'start' | 'end' };
	const canMove = 'moveBefore' in Element.prototype;
	function place(par: HTMLElement, e: HTMLElement, ref: Node | null) {
		if (canMove && e.parentNode === par && par.isConnected) (par as any).moveBefore(e, ref);
		else par.insertBefore(e, ref);
	}

	/**
	 * `moving` is true while a scroll paints. A node that goes to another place of the DOM costs the style, the
	 * layout and the drawing of all that is in it, and the rows and cells have a position of their own, so the
	 * order is only for a screen reader and for `Tab`. It waits until the scroll stops: `loose` says that it does.
	 */
	let moving = false,
		loose = false;
	/** Puts the nodes in this order, and moves the fewest: the longest list of them in order stays. */
	function lineUp(par: HTMLElement, nodes: readonly HTMLElement[]) {
		const spot = new Map<Node, number>();
		let n = 0,
			sorted = true,
			last = -1;
		for (let d = par.firstChild; d; d = d.nextSibling) spot.set(d, n++);
		const spots = nodes.map((e) => spot.get(e) ?? -1);
		for (const p of spots) {
			if (p <= last) sorted = false;
			last = p;
		}
		if (sorted) return;
		// The node with the focus does not move, because the browser scrolls to a focused node that moves. The
		// others go around it.
		const focused = par.contains(focusedNode()) ? focusedNode() : null,
			f = focused ? nodes.findIndex((e) => e.contains(focused)) : -1,
			fixed = f < 0 ? -1 : spots[f];
		const tails: number[] = [],
			before = new Int32Array(nodes.length).fill(-1);
		spots.forEach((p, j) => {
			if (p < 0 || (fixed >= 0 && j !== f && j < f !== p < fixed)) return;
			let a = 0,
				b = tails.length;
			while (a < b) {
				const m = (a + b) >> 1;
				if (spots[tails[m]] < p) a = m + 1;
				else b = m;
			}
			if (a) before[j] = tails[a - 1];
			tails[a] = j;
		});
		const stay = new Uint8Array(nodes.length);
		for (let j = tails.at(-1) ?? -1; j >= 0; j = before[j]) stay[j] = 1;
		let ref: Node | null = null;
		for (let j = nodes.length - 1; j >= 0; j--) {
			if (!stay[j]) place(par, nodes[j], ref);
			ref = nodes[j];
		}
	}
	/** After a scroll, the DOM gets the order that the user sees. */
	function tidy() {
		if (!loose) return;
		loose = false;
		lineUp(body, rs);
		for (const row of [hr, ...rs]) if (!row._sec) lineUp(row, row._cs);
	}

	/** Uses the nodes again and keeps the order of the DOM the same as the visual order. `want` is ascending. */
	function reconcile<E extends HTMLElement>(
		par: HTMLElement,
		cur: E[],
		want: number[],
		idx: (e: E) => number,
		make: () => E,
		put: (e: E, i: number) => void,
		drop: (e: E) => void,
		/** Rows of two kinds: each one takes an element of its kind, so that its cells stay. */
		pool?: { fit(e: E, i: number): boolean; mine?(i: number): (e: E) => boolean; rest: E[] }
	): E[] {
		const at = new Map<number, E>(),
			free: E[] = [],
			next = new Array<E>(want.length);
		let k = 0;
		for (const e of cur) at.set(idx(e), e);
		for (let j = 0; j < want.length; j++) {
			const e = at.get(want[j]);
			if (e) {
				next[j] = e;
				at.delete(want[j]);
			}
		}
		for (const e of at.values()) free.push(e);
		for (let j = 0; j < want.length; j++)
			if (!next[j]) {
				let e: E | undefined;
				if (!pool) e = free[k++];
				else {
					// Its own node, when it was here a moment ago: then nothing in it changes.
					const mine = pool.mine?.(want[j]);
					const fit = (x: E) => pool.fit(x, want[j]);
					let f = mine ? free.findIndex(mine) : -1;
					if (f < 0 && mine) {
						const kept = pool.rest.findIndex(mine);
						if (kept >= 0) e = pool.rest.splice(kept, 1)[0];
					}
					if (!e && f < 0) f = free.findIndex(fit);
					if (f >= 0) e = free.splice(f, 1)[0];
					else if (!e && (f = pool.rest.findIndex(fit)) >= 0) e = pool.rest.splice(f, 1)[0];
				}
				e ??= make();
				put(e, want[j]);
				next[j] = e;
			}
		for (; k < free.length; k++) {
			if (pool && pool.rest.length < SPARE) {
				(free[k] as unknown as RowEl)._spare = true;
				pool.rest.push(free[k]);
			} else drop(free[k]);
			free[k].remove();
		}
		if (!moving) lineUp(par, next);
		else {
			for (const e of next) if (e.parentNode !== par) par.append(e);
			loose = true;
		}
		return next;
	}
	function wipe(d: CellEl) {
		d._r?.destroy?.();
		d._r = null;
		d._was = undefined;
		d._hr = null;
		d._t = null;
		d._s = '';
		if (d._f) {
			d._f = false;
			d.style.overflow = '';
		}
		d.replaceChildren();
	}

	function cbox(d: CellEl) {
		const b = el('hkg-cb', 'checkbox');
		b.setAttribute('data-grid-checkbox', '');
		b.tabIndex = -1;
		d.removeAttribute('tabindex');
		d.append(b);
		return b;
	}

	function paintBox(d: CellEl, b: HTMLElement, x: CheckboxCtx) {
		attr(b, 'aria-checked', String(x.checked));
		attr(b, 'aria-disabled', x.disabled);
		attr(b, 'data-custom', !!o.checkbox);
		b.tabIndex =
			o.keyboardNavigation !== 'grid' && !x.header && !x.disabled ? 0 : b === tab ? 0 : -1;
		if (o.checkbox) {
			if (d._r) d._r.update(x);
			else d._r = o.checkbox(b, x);
		}
	}
	const contents = new WeakMap<object, string>();
	let contentId = 0;
	/**
	 * What a cell must have in common with a column to keep its content. Columns with the same renderer only give
	 * it a new argument, as the rows do: to make the content again for each column is most of the cost of a
	 * horizontal scroll. The control of an `interactive` column has a state of its own, so it stays in its column.
	 */
	function contentOf(c: Col<T>, header: boolean) {
		const draw = header ? c.headerCell : c.cell;
		// A module puts parts of its own in a header, for its column only.
		if (header ? addons.length : c.interactive) return 'c' + c.id;
		if (!draw) return 'c' + c.id;
		let id = contents.get(draw);
		if (!id) contents.set(draw, (id = 'r' + ++contentId));
		// The button of the sort and the handle of the width are part of a header too.
		return header ? `${id} ${!!c.sortable} ${!!c.resizable && c.width === undefined}` : id;
	}
	function putCell(d: CellEl, k: number, header: boolean, extra?: boolean) {
		const c = cols[k],
			// A row of a module has only texts. The prefix keeps a column `s` or `t` apart from the two other kinds.
			kind =
				c.kind === 'selection'
					? 's'
					: !extra && (header ? c.headerCell : c.cell)
						? contentOf(c, header)
						: 't';
		const k0 = d._c;
		d._c = k;
		pos(d);
		if (k0 !== k) {
			d.setAttribute('aria-colindex', String(k + 1));
			d.setAttribute('data-column-index', String(k));
		}
		const renamed = d._id !== c.id;
		if (renamed) {
			d._id = c.id;
			d.setAttribute('data-column', c.id);
			const own = header ? c.headerClass : c.class,
				n = typeof own === 'string' ? own : '',
				s = (kind === 't' ? 'hkg-c' : 'hkg-c hkg-x') + (n && ' ' + n);
			// The class that a function gives comes with the row, and then only what differs is written.
			if (!(typeof own === 'function' && d._cls && d._k === kind)) {
				if (d.className !== s) d.className = s;
				d._cls = '';
			}
		}
		if (d._p !== c.pin || c.pin) {
			d._p = c.pin;
			attr(d, 'data-pinned', c.pin);
			attr(d, 'data-pin-edge', !!c.pin && (k === nl - 1 || k === cols.length - nr));
		}
		if (!header && d._h !== !!c.rowHeader) {
			d._h = !!c.rowHeader;
			attr(d, 'role', c.rowHeader ? 'rowheader' : 'gridcell');
		}
		if (d._k !== kind || (header && k0 !== k && kind[0] !== 'r')) {
			wipe(d);
			d._k = kind;
			// A new column already has its class, and `classList` would make one more object for each cell.
			if (!renamed) d.classList.toggle('hkg-x', kind !== 't');
			if (kind !== 's' && (header || o.keyboardNavigation === 'grid'))
				d.tabIndex = d === tab ? 0 : -1;
			if (kind === 's') {
				if (header ? o.selectionMode === 'multiple' : o.selectionMode !== 'none') cbox(d);
			} else if (kind === 't') d.append((d._t = doc.createTextNode('')));
		}
	}
	function ctx(i: number, c: Col<T>, p: number): CellCtx<T> {
		return {
			row: src.row(i)!,
			value: val(i, c),
			id: c.id,
			column: c,
			key: src.key(i),
			index: p,
			selected: sel.has(i)
		};
	}

	function rowName(i: number) {
		const R = o.rowTextValue && src.row(i);
		if (R) return o.rowTextValue!(R);
		const h = cols0.find((c) => c.rowHeader) ?? cols0.find((c) => c.kind !== 'selection');
		return h ? text(i, h) : String(src.key(i));
	}

	function cellHooks(d: CellEl, i: number, p: number, c: Col<T>) {
		// The module of rows writes its text first: a plugin, such as the one of shown values, has the last word.
		more?.cell(d, i, p, c);
		tell('cell', d, i, p, c);
		edit?.cell?.(d, i, p, c);
		range?.cell?.(d, i, p, c);
	}
	const swaps = new Map<string, [gone: string[], more: string[]]>();
	/**
	 * Writes only the words that are not in the two classes. The browser looks for the rules of each word that
	 * goes or comes, and a class of an application has tens of them, nearly the same in all the columns.
	 */
	function swapClass(d: HTMLElement, from: string, to: string) {
		const id = from + '\n' + to;
		let swap = swaps.get(id);
		if (!swap) {
			const a = words(from),
				b = words(to);
			swap = [a.filter((w) => !b.includes(w)), b.filter((w) => !a.includes(w))];
			if (swaps.size > 500) swaps.clear();
			swaps.set(id, swap);
		}
		if (swap[0].length) d.classList.remove(...swap[0]);
		if (swap[1].length) d.classList.add(...swap[1]);
	}
	/** The rows are read only to know which state they depend on. */
	let reading = false;
	function fillCell(d: CellEl, i: number, p: number) {
		const c = cols[d._c];
		// A row of a module has no item.
		if (i >= src.length) {
			if (d._at) extra(d, null);
			if (d._cls) d.classList.remove(...words(d._cls));
			d._cls = '';
			return cellHooks(d, i, p, c);
		}
		if (o.cellAttributes && src.row(i) !== undefined) extra(d, o.cellAttributes(ctx(i, c, p)));
		if (typeof c.class === 'function') {
			const R = src.row(i),
				next = (R !== undefined && c.class(R)) || '';
			if (next !== d._cls) {
				swapClass(d, d._cls ?? '', next);
				d._cls = next;
			}
		}
		if (d._t) {
			const s = text(i, c);
			if (s !== d._s) d._t.data = d._s = s;
			clip(d);
		} else if (d._k === 's') {
			const b = d.firstChild as HTMLElement | null;
			if (b) attr(b, 'aria-label', o.messages.selectRow(rowName(i)));
			if (b)
				paintBox(d, b, {
					checked: sel.has(i),
					disabled: !canSelect(i),
					header: false,
					key: src.key(i)
				});
		} else if (src.row(i) !== undefined) {
			const now = ctx(i, c, p),
				was = d._was;
			d._was = { row: now.row, value: now.value, id: now.id, draw: c.cell };
			if (!d._r) d._r = c.cell!(d, now);
			// The content follows the state that it reads by itself. It needs this only for a new row or value.
			else if (
				!reading ||
				!was ||
				was.row !== now.row ||
				// A layout makes new objects for the same columns.
				was.id !== now.id ||
				was.draw !== c.cell ||
				!Object.is(was.value, now.value)
			)
				d._r.update(now);
			if (o.keyboardNavigation === 'grid' && c.interactive && !d.contains(focusedNode()))
				for (const f of controls(d)) f.tabIndex = -1;
		}
		if (hooked) cellHooks(d, i, p, c);
	}
	function controls(d: HTMLElement) {
		return d.querySelectorAll<HTMLElement>(
			'a[href],button,input,select,textarea,[tabindex],[contenteditable]'
		);
	}

	function paintState(r: RowEl) {
		const i = r._i,
			s = r._sec,
			owned = more !== undefined && more.owns(i),
			state = owned ? more!.selected(i) : undefined,
			selected = owned ? state === true : !s && sel.has(i),
			d = isDis(i),
			many = o.selectionMode !== 'none';
		attr(
			r,
			'aria-selected',
			many && (owned ? state !== undefined : !s && (canSelect(i) || selected))
				? String(selected)
				: null
		);
		attr(r, 'data-selected', selected);
		attr(r, 'data-disabled', d && o.disabledBehavior === 'all');
		attr(r, 'aria-disabled', !s && blocked(i));
		const ns = many && d && o.disabledBehavior === 'selection';
		attr(r, 'data-selection-disabled', ns);
		attr(r, 'aria-describedby', ns ? nosel.id : null);
		const go = !s && !!o.onRowAction && !blocked(i) && i < src.length;
		attr(r, 'data-actionable', go);
		const st = (selected ? 1 : 0) | (!s && blocked(i) ? 2 : 0) | (ns ? 4 : 0) | (go ? 8 : 0);
		for (const c of r._cs)
			if (c._st !== st) {
				c._st = st;
				attr(c, 'data-row-selected', selected);
				attr(c, 'data-disabled', !!(st & 2));
				attr(c, 'aria-disabled', !!(st & 2));
				attr(c, 'data-selection-disabled', ns);
				attr(c, 'data-actionable', go);
				if (st & 2) c.removeAttribute('tabindex');
				else if (c._k !== 's' && o.keyboardNavigation === 'grid') c.tabIndex = c === tab ? 0 : -1;
				attr(c, 'aria-describedby', ns ? nosel.id : null);
			}
		if (st & 2 || o.keyboardNavigation === 'none') r.removeAttribute('tabindex');
		else r.tabIndex = r === tab ? 0 : -1;
	}
	function side(k: number) {
		return k < nl ? 0 : k >= cols.length - nr ? 2 : 1;
	}

	function spanOf(p: number, k: number) {
		const c = cols[k],
			R = c?.colSpan && !isSec(at(p)) && src.row(at(p));
		if (!R) return 1;
		let n = Math.max(1, Math.floor(c.colSpan!(R)) || 1);
		n = Math.min(n, cols.length - k);
		while (n > 1 && side(k + n - 1) !== side(k)) n--;
		return n;
	}

	function covered(p: number, k: number) {
		for (let j = 0; j < k;) {
			const n = spanOf(p, j);
			if (j + n > k) return true;
			j += n;
		}
		return false;
	}

	function spanRow(r: RowEl) {
		let j = 0,
			n = 0;
		for (const d of r._cs) {
			if (d._c < j) {
				d.hidden = true;
				continue;
			}
			n = spanOf(r._p, d._c);
			j = d._c + n;
			d.hidden = false;
			if (n > 1 || d._n > 1) {
				let w = 0;
				for (let k = d._c; k < j; k++) w += cols[k].w;
				d.style.width = px(w);
				attr(d, 'aria-colspan', n > 1 ? n : null);
			}
			d._n = n;
		}
	}
	/** The declarations of a style text. */
	const css = doc.createElement('i').style;
	/**
	 * Sets the attributes that the application gives, and removes those that it does not give any more. `class`
	 * and `style` add to the ones of the grid, which hold the place of the element.
	 */
	function extra(e: RowEl | CellEl, next: GridAttributes | null) {
		const old = e._at;
		if (old)
			for (const k in old) {
				if (next && k in next && old[k] === next[k]) continue;
				if (k === 'class') e.classList.remove(...words(String(old[k] || '')));
				else if (k === 'style') {
					css.cssText = String(old[k] || '');
					for (const name of [...css]) e.style.removeProperty(name);
				} else if (!next || !(k in next)) e.removeAttribute(k);
			}
		if (next)
			for (const k in next) {
				if (k === 'class') e.classList.add(...words(String(next[k] || '')));
				else if (k === 'style') {
					if (old?.[k] === next[k]) continue;
					css.cssText = String(next[k] || '');
					for (const name of [...css]) e.style.setProperty(name, css.getPropertyValue(name));
				}
				// for these names a missing attribute is not the same as "false"
				else attr(e, k, next[k] === false && ENUMERATED.test(k) ? 'false' : next[k]);
			}
		e._at = next;
	}
	let restT: ReturnType<typeof setTimeout> | undefined;
	/** Runs when the rows did not change for a moment. */
	function atRest() {
		tidy();
		for (const r of rs) {
			if (r._late) posCells(r);
			holdRow(r);
		}
		if (few() && (ra > 0 || rb < count)) {
			warm += 8;
			paint();
			rest(30);
		}
	}
	/** One timer: a second one would go on after the grid is destroyed. */
	function rest(after = 150) {
		clearTimeout(restT);
		restT = setTimeout(atRest, after);
	}
	/** How many more rows than the ones in view the grid has: with few rows, all, and then a scroll changes none. */
	let warm = 0,
		seenA = -1,
		seenB = -1;
	function few() {
		return !auto() && !spans && options.overscan === undefined && count * cw.length <= FEW_CELLS;
	}

	function fillRow(r: RowEl) {
		r._dirty = false;
		const i = r._i,
			p = r._p;
		if (r._sec && r._x) more!.fill(r._cs[0], i, p);
		else if (r._sec) {
			const row = src.row(i)!;
			if (o.section) {
				const c = { row, key: src.key(i) };
				if (!r._sr) r._sr = o.section(r._cs[0], c);
				else if (!reading || r._row !== row) r._sr.update(c);
				r._row = row;
			} else {
				const d = r._cs[0],
					s = o.sectionText?.(row) ?? '';
				if (s !== d._s) d.textContent = d._s = s;
			}
		} else {
			if (edit) edit.row?.(r);
			for (const d of r._cs) fillCell(d, i, p);
			if (spans) spanRow(r);
		}
		if (o.rowAttributes || o.sectionAttributes) {
			const R = src.row(i),
				give = r._sec ? o.sectionAttributes : o.rowAttributes;
			extra(r, R === undefined || !give ? null : give(R, p));
		}
		// A row of a module says it with `data-busy`.
		attr(r, 'aria-busy', r._x ? r.hasAttribute('data-busy') : src.row(i) === undefined);
	}
	/**
	 * The rows of the data and the rows across the columns draw different things. A scroll over groups that gave
	 * the node of one to the other made all of its cells again, so each one takes a node of its own kind.
	 */
	const kinds = {
		// The content of a row across the columns is made for its key, so to take the node of another one saves
		// nothing. It gets a node of its own, and the other one waits for its row to come back.
		fit: (r: RowEl, p: number) =>
			r._sec === isSec(at(p)) && (!r._sec || kinds.rest.length >= SPARE / 2),
		mine: (p: number) => {
			const i = at(p),
				s = isSec(i),
				key = keyOf(i);
			return (r: RowEl) => r._sec === s && r._id === key;
		},
		rest: [] as RowEl[]
	};
	/** The rows that wait have the cells of these columns. */
	function dropSpare() {
		for (const r of kinds.rest.splice(0)) clearRow(r);
	}
	function clearRow(r: RowEl) {
		rows.unobserve(r);
		r._sr?.destroy?.();
		r._sr = null;
		for (const d of r._cs) {
			wipe(d);
			d.remove();
		}
		r._cs = [];
	}

	function newCell(r: RowEl, d: CellEl, k: number, header: boolean) {
		putCell(d, k, header, r._x);
		if (header) paintHead(d);
		else if (r._i >= 0 && !r._dirty) fillCell(d, r._i, r._p);
	}

	function syncCells(r: RowEl, header: boolean) {
		if (!r._sec)
			r._cs = reconcile(
				r,
				r._cs,
				cw,
				(d) => d._c,
				() => mk(header ? 'columnheader' : 'gridcell'),
				(d, k) => newCell(r, d, k, header),
				wipe
			);
	}
	/**
	 * After a change of `columns`: a cell stays when its column has the same content. An application often makes a
	 * new array for the same columns, and a field in a cell must not lose its focus, its text or its open list.
	 */
	function keepCells(was: Col<T>[]) {
		const before = new Map(was.map((c) => [c.id, c])),
			place = new Map(cols.map((c, k) => [c.id, k]));
		for (const r of [hr, ...rs]) {
			if (r._sec) continue;
			const header = r === hr;
			r._cs = r._cs.filter((d) => {
				const old = before.get(d._id),
					k = place.get(d._id),
					c = k === undefined ? undefined : cols[k];
				const same =
					old &&
					c &&
					old.kind === c.kind &&
					(header
						? // A module puts its buttons in the header from the options of the column.
							!addons.length &&
							old.headerCell === c.headerCell &&
							!old.sortable === !c.sortable &&
							!(old.resizable && old.width === undefined) ===
								!(c.resizable && c.width === undefined)
						: old.cell === c.cell);
				if (same) {
					// The class of the column can be a new one.
					d._id = '';
					putCell(d, k!, header, r._x);
				} else {
					wipe(d);
					d.remove();
				}
				return same;
			});
		}
		mixed = true;
	}
	/** The rows have not all the same cells, so each one gets its own. */
	let mixed = false;
	const drawKey = (c: Col<T>) => contentOf(c, false) + ' ' + (c.cellType ?? '');
	/** What the cells of each column had when the grid drew them. */
	let drawn: string[] = [],
		drawnOf: Col<T>[] | undefined;
	/** All the rows have the same columns, so one plan of the recycled cells is good for all of them. */
	function syncColumns(prev: number[], lazy: (r: RowEl) => boolean) {
		const n = cw.length,
			take = new Int32Array(n).fill(-1),
			at = new Map<number, number>();
		prev.forEach((k, j) => at.set(k, j));
		cw.forEach((k, j) => {
			const e = at.get(k);
			if (e !== undefined) {
				take[j] = e;
				at.delete(k);
			}
		});
		// A cell goes first to a column that draws the same: then its content only changes, and is not made again.
		const free = new Map<string, number[]>(),
			fresh = new Uint8Array(n);
		for (const j of at.values()) {
			const kind = drawn[prev[j]] ?? '',
				list = free.get(kind);
			if (list) list.push(j);
			else free.set(kind, [j]);
		}
		for (let j = 0; j < n; j++)
			if (take[j] < 0) {
				fresh[j] = 1;
				take[j] = free.get(drawKey(cols[cw[j]]))?.shift() ?? -1;
			}
		const rest = [...free.values()].flat();
		for (let j = 0; j < n; j++) if (take[j] < 0 && rest.length) take[j] = rest.shift()!;
		let order = !!rest.length;
		for (let j = 0; j < n; j++) if (take[j] !== j) order = true;
		for (const r of rs) {
			if (r._sec) continue;
			if (mixed || r._cs.length !== prev.length) {
				syncCells(r, false);
				continue;
			}
			const old = r._cs,
				next = order ? new Array<CellEl>(n) : old;
			if (lazy(r)) r._dirty = true;
			for (let j = 0; j < n; j++) {
				const d = take[j] < 0 ? mk() : old[take[j]];
				if (order) next[j] = d;
				if (fresh[j]) newCell(r, d, cw[j], false);
			}
			for (const j of rest) {
				wipe(old[j]);
				old[j].remove();
			}
			if (order) {
				if (!moving) lineUp(r, next);
				else {
					for (const d of next) if (d.parentNode !== r) r.append(d);
					loose = true;
				}
				r._cs = next;
			}
		}
		mixed = false;
		if (drawnOf !== cols) drawn = (drawnOf = cols).map(drawKey);
	}
	function slide(r: RowEl) {
		return (r.style.transform = `translateY(${topOf(r._p) - base}px)`);
	}

	function putRow(r: RowEl, p: number, lazy: boolean) {
		const i = at(p),
			s = isSec(i),
			R = src.row(i);
		more?.prepare?.(r, i, s);
		r._p = p;
		r._i = i;
		if (s !== r._sec) {
			clearRow(r);
			r._sec = s;
			if (s) {
				const d = mk();
				d.className = 'hkg-c hkg-sec';
				d._c = 0;
				d.style.cssText = `inset-inline-start:0;width:${W}px`;
				d._sc = true;
				hold(d);
				attr(d, 'aria-colindex', 1);
				attr(d, 'aria-colspan', cols.length);
				r.append(d);
				r._cs = [d];
			}
			attr(r, 'data-section-row', s);
		}
		if (!s && !r._cs.length) {
			r._dirty = true;
			syncCells(r, false);
		} else if (r._spare) {
			// It waited out of the grid, and the columns moved meanwhile.
			if (s) {
				r._cs[0].style.width = W + 'px';
				hold(r._cs[0]);
			} else {
				r._dirty = true;
				syncCells(r, false);
				posCells(r);
			}
		}
		r._spare = false;
		slide(r);
		if (tops && !auto()) r.style.height = hOf(p) + 'px';
		// A list of a module can lose its rows with a height of their own.
		else if (more && !auto()) r.style.height = '';
		else if (auto()) {
			r.style.minHeight =
				s && secH(i) !== undefined
					? secH(i) + 'px'
					: ca >= 0 && windowed() && measured(i)
						? measured(i) + 'px'
						: '';
			rows.observe(r);
		}
		attr(r, 'aria-rowindex', p + 2 + above + ex[0] + ex[1]);
		r.dataset.key = String((r._id = keyOf(i)));
		if (o.rowClass || o.sectionClass)
			r.className =
				'hkg-r ' + (R === undefined ? '' : ((s ? o.sectionClass : o.rowClass)?.(R) ?? ''));
		paintState(r);
		if (more) more.row(r, i, p);
		if (lazy) r._dirty = true;
		else fillRow(r);
	}
	function span(a: number, b: number, pin: number, out: number[] = []) {
		if (pin >= 0 && pin < a) out.push(pin);
		for (let i = a; i < b; i++) out.push(i);
		if (pin >= b) out.push(pin);
		return out;
	}

	let extraHead = 0;
	function headRow() {
		return (o.headerHeight ?? line()) + extraHead;
	}
	function headH() {
		return headRow() + (above + ex[1]) * line();
	}
	function footH() {
		return (frows.length + below + ex[2]) * line();
	}
	function viewH() {
		return Math.max(0, H - headH() - footH());
	}

	function bodyPx() {
		return Math.min(total, MAX_PX);
	}

	/** From `scrollTop` to the logical position. Above 15M px the scrollbar has a scale, but the wheel moves the rows 1:1. */
	function logical(y: number) {
		const far = Math.abs(y - lastTop) > H * 2,
			max = bodyPx() - viewH();
		if (total > MAX_PX) {
			if (far || y <= 0 || y >= max)
				shift = Math.round(Math.max(0, Math.min(1, y / max)) * (total - MAX_PX));
		} else if (!auto() || far || y <= 0 || y >= max) shift = 0; // in the auto mode the measured rows move this offset, not the scrollbar
		return y + shift;
	}
	let ready = false,
		pend = 0,
		/** Rows or columns came in after the rows were last read. */
		came = false,
		idled: (() => void) | undefined,
		quietT: ReturnType<typeof setTimeout> | undefined;
	const rows = new ResizeObserver(() => {
		if (auto()) render();
	}); // a row whose content grows later, for example an image
	function windowed() {
		return ca > nl || cb < cols.length - nr;
	}

	/** Reads the height of the mounted rows. Returns true when one is not the height that the grid expected. */
	function measureRows() {
		const z = root.offsetHeight ? root.getBoundingClientRect().height / root.offsetHeight || 1 : 1;
		let changed = false;
		for (const r of rs) {
			// A new list can put a different row in this place: this one still has the content of the old row.
			if (r._dirty || r._p >= count || r._i !== at(r._p)) continue;
			const h = Math.round((r.getBoundingClientRect().height / z) * 100) / 100,
				was = hOf(r._p),
				i = r._i;
			if (!h) continue;
			const n = windowed() ? Math.max(h, measured(i)) : h;
			if (measured(i) === n) continue;
			if (i < tall.length) tall[i] = n;
			else other.set(i, n);
			if (Math.abs(n - was) > 0.01) {
				tops!.add(r._p, n - was);
				changed = true;
			}
		}
		total = tops!.total;
		return changed;
	}
	function render(force = false, scroll?: [top: number, left: number]) {
		if (!auto() || !ready) return paint(force, scroll);
		for (let k = 0; k < 8; k++) {
			paint(force);
			const y = lastTop + shift,
				a = posAt(y),
				end = y + viewH();
			let p = a;
			while (p < count && !measured(at(p)) && topOf(p) < end) p++;
			if (p >= count || topOf(p) >= end) p = a;
			const d = y - topOf(p);
			if (!measureRows()) break;
			// the first row that was on the screen stays where it was, whatever the rows above it measure
			shift += topOf(p) + d - (lastTop + shift);
			if (lastTop <= 0) shift = 0;
			sizes();
			for (const r of rs) if (r._p < count) slide(r);
			force = false;
			again = true;
		}
		paint(false);
		again = false;
		settle();
	}
	let again = false;
	/** The edges with more columns past them: `start`, `end` or the two. */
	let beyond = '';
	/** The column of the field that has the focus. */
	function field() {
		const f = focusedNode();
		return f && body.contains(f) ? (cellOf(f)?._c ?? -1) : -1;
	}
	/** The most columns that were in view at one time, with the widths of now. */
	let most = 0;
	function paint(force = false, scroll?: [top: number, left: number]) {
		if (!ready) return;
		const st = scroll ? scroll[0] : root.scrollTop,
			x = Math.abs(scroll ? scroll[1] : root.scrollLeft),
			y = again ? st + shift : logical(st);
		lastTop = st;
		// Each row has its position from a near base. From the start of millions of rows, the GPU would lose precision.
		if (Math.abs(y - base) > FAR) {
			base = Math.floor((y * 2) / FAR) * (FAR / 2);
			for (const r of rs) if (r._p < count) slide(r);
		}
		if (x !== tx || y - base !== ty) {
			const dx = rtl0 ? x : -x;
			body.style.transform = `translate3d(${dx}px,${base - y}px,0)`;
			if (x !== tx) {
				head.style.transform = foot.style.transform = `translateX(${dx}px)`;
				held = -dx;
				for (const row of [hr, ...frows, ...extras]) holdRow(row);
				clearTimeout(liftT);
				liftT = setTimeout(lower, 400);
				rest();
			}
			tx = x;
			ty = y - base;
		}
		// The edges with more columns past them, as data: the application can draw a sign there.
		const end = cols[cols.length - nr - 1],
			past = `${x > 1 ? 'start' : ''}${end && end.x + end.w > x + W - rx + 1 ? ' end' : ''}`.trim();
		if (past !== beyond) attr(root, 'data-overflow', (beyond = past) || null);
		const vh = viewH(),
			a = count ? posAt(y) : 0,
			b = count ? Math.min(count, posAt(y + vh) + 1) : 0,
			over = o.overscan + (few() ? warm : 0),
			A = Math.max(0, a - over),
			B = Math.min(count, b + over);
		let l = nl,
			h = cols.length - nr;
		{
			let p = l,
				q = h;
			while (p < q) {
				const m = (p + q) >> 1;
				if (cols[m].x + cols[m].w <= x + lx) p = m + 1;
				else q = m;
			}
			l = p;
			q = h;
			while (p < q) {
				const m = (p + q) >> 1;
				if (cols[m].x < x + W - rx) p = m + 1;
				else q = m;
			}
			h = p;
			// The number of columns in view goes up and down with their widths. With always the most of them, a
			// scroll only moves cells: none is made and none is thrown away.
			most = Math.max(most, h - l);
			h = Math.min(cols.length - nr, l + most);
			l = Math.max(nl, h - most);
		}
		// With no keys of the grid, `Tab` is the only way to the fields: from the last one of a row it must find the
		// first one of the next row, also when that column is out of view.
		if (
			spans ||
			cols.length <= 12 ||
			(o.keyboardNavigation === 'none' && cols.some((c) => c.interactive))
		) {
			l = nl;
			h = cols.length - nr;
		}
		if (force || l !== ca || h !== cb) {
			const prev = cw;
			ca = l;
			cb = h;
			cw = [];
			for (let k = 0; k < nl; k++) cw.push(k);
			// With the keys on the rows, no column is active, but a field in a cell can have the focus.
			const held = act.c < 0 ? field() : act.c;
			span(l, h, held >= nl && held < cols.length - nr ? held : -1, cw);
			// An optional module can keep one more column, such as the one of an open editor.
			const kept = edit?.keep?.() ?? -1;
			if (kept >= nl && kept < cols.length - nr && !cw.includes(kept)) {
				const after = cw.findIndex((k) => k > kept);
				cw.splice(after < 0 ? cw.length : after, 0, kept);
			}
			for (let k = cols.length - nr; k < cols.length; k++) cw.push(k);
			came = true;
			syncCells(hr, true);
			rest();
			syncColumns(prev, (r) => !auto() && (r._p < a || r._p >= b));
			frows.forEach(footCells);
			for (const r of extras) syncCells(r, false);
		}
		if (force || A !== ra || B !== rb) {
			came = true;
			const far = !auto() && Math.abs(A - ra) > (B - A) / 2;
			ra = A;
			rb = B;
			wr = span(A, B, act.r);
			rs = reconcile(
				body,
				rs,
				wr,
				(r) => r._p,
				mkRow,
				(r, p) => putRow(r, p, far && (p < a || p >= b)),
				clearRow,
				(more?.pool as typeof kinds | undefined) ?? (o.isSection ? kinds : undefined)
			);
			rest();
			seenA = -1;
		}
		// The rows in view can change with no change in the rows of the grid.
		if (a !== seenA || b !== seenB) {
			seenA = a;
			seenB = b;
			o.onRangeChange?.(a, b);
		}
		// This frame fills the rows that the user sees. The next frame fills the others.
		let late = false;
		for (const r of rs) {
			const seen = r._p >= a && r._p < b;
			if (r._late && seen) posCells(r);
			if (seen || !scrolling) holdRow(r);
			if (r._dirty) {
				if (seen) fillRow(r);
				else late = true;
			}
		}
		if (late) {
			cancelAnimationFrame(pend);
			pend = requestAnimationFrame(() => {
				for (const r of rs) if (r._dirty) fillRow(r);
			});
		}
		rove();
		if (hovers.pointer || hovers.mouse) rehover();
		range?.paint?.();
		more?.paint(y);
		if (addons.length) tell('paint');
		holdOthers();
	}
	let idle: ReturnType<typeof setTimeout> | undefined;
	/** When the scroll stops, the scrollbar goes back in line with the rows. The rows do not move. */
	function settle() {
		clearTimeout(idle);
		if (total <= MAX_PX && !shift) return;
		idle = setTimeout(() => {
			const y = root.scrollTop + shift,
				max = bodyPx() - viewH(),
				s =
					total > MAX_PX
						? Math.round((y / (total - viewH())) * max)
						: Math.max(0, Math.min(max, y));
			if (Math.abs(s - root.scrollTop) < 1) return;
			root.scrollTop = s;
			lastTop = root.scrollTop;
			shift = total > MAX_PX ? Math.max(0, y - lastTop) : 0;
			paint();
		}, 160);
	}
	function repaint() {
		for (const r of rs) if (r._p >= 0 && r._p < count) putRow(r, r._p, false);
		more?.refresh?.();
		if (hovers.pointer || hovers.mouse) rehover();
		range?.refresh?.();
	}

	function footCells(f: RowEl) {
		const k = f._p;
		f._cs = reconcile(
			f,
			f._cs,
			cw,
			(d) => d._c,
			() => {
				const d = mk();
				d.removeAttribute('tabindex');
				return d;
			},
			(d, c) => {
				d._c = c;
				const v = o.footer![k][cols[c].id];
				d.className = typeof v === 'function' ? 'hkg-c hkg-x' : 'hkg-c';
				pos(d);
				attr(d, 'data-pinned', cols[c].pin);
				attr(d, 'data-pin-edge', !!cols[c].pin && (c === nl - 1 || c === cols.length - nr));
				d.removeAttribute('role');
				wipe(d);
				if (typeof v === 'function') d._r = v(d, { column: cols[c], id: cols[c].id });
				else d.textContent = v ?? '';
			},
			wipe
		);
	}
	function paintHead(d: CellEl) {
		const c = cols[d._c],
			s = sort?.column === c.id ? sort.direction : undefined;
		if (c.headerAttributes) extra(d, c.headerAttributes);
		if (d._k === 's') {
			const b = d.firstChild as HTMLElement | null;
			if (b) {
				const n = vmask ? sel.count(dis, sec, vmask) : sel.count(dis, sec);
				let own: boolean | 'mixed' | undefined;
				for (const p of addons) own ??= p.all?.();
				attr(b, 'aria-label', o.messages.selectAll);
				paintBox(d, b, {
					checked: own ?? (n === 0 ? false : n >= selectable ? true : 'mixed'),
					disabled: !(own === undefined ? selectable : src.length),
					header: true,
					key: undefined
				});
			}
			attr(d, 'aria-label', o.messages.selectAll);
			return;
		}
		// A sort from outside, such as the menu of the application, has no button in the header.
		if (s || !c.headerAttributes || !('aria-sort' in c.headerAttributes)) attr(d, 'aria-sort', s);
		attr(d, 'data-sort-direction', s);
		attr(d, 'data-sortable', c.sortable);
		let b = d.querySelector<HTMLElement>(':scope>.hkg-st');
		if (c.sortable && !b) {
			b = doc.createElement('button');
			(b as HTMLButtonElement).type = 'button';
			b.className = 'hkg-st';
			b.tabIndex = -1;
			b.setAttribute('data-grid-sort-trigger', '');
			if (d._t) b.append(d._t);
			d.prepend(b);
		}
		if (b) {
			attr(b, 'data-sorted', !!s);
			attr(b, 'data-sort-direction', s);
			attr(b, 'data-custom', !!c.headerCell);
			attr(b, 'data-end', c.align === 'right');
		}
		if (d._t) d._t.data = c.header ?? c.id;
		else if (c.headerCell) {
			const x = { column: c, sort: s, id: c.id };
			if (d._r) d._r.update(x);
			else d._r = c.headerCell(b ?? d, x);
		}
		if (c.resizable && c.width === undefined && !d.querySelector('.hkg-rs')) {
			const h = el('hkg-rs', 'separator');
			h.tabIndex = -1;
			h.setAttribute('data-grid-column-resizer', '');
			attr(h, 'data-resizable', true);
			attr(h, 'aria-orientation', 'vertical');
			attr(h, 'data-custom', !!o.resizer);
			if (o.resizer) d._hr = o.resizer(h, { column: c });
			d.append(h);
		} else d._hr?.update({ column: c });
		const h = d.querySelector('.hkg-rs');
		if (h) {
			attr(h, 'data-resizable-direction', c.pin === 'right' ? 'left' : 'right');
			attr(h, 'aria-label', o.messages.resize(label(c)));
			attr(d, 'aria-label', label(c));
			h.className = o.resizerClass ? 'hkg-rs ' + o.resizerClass : 'hkg-rs';
			attr(h, 'aria-valuenow', Math.round(c.w));
			attr(h, 'aria-valuemin', c.min);
			attr(h, 'aria-valuemax', c.maxWidth ?? 10000);
			attr(h, 'aria-valuetext', o.messages.size(Math.round(c.w)));
		}
		if (addons.length) tell('head', d, c);
	}
	function heads() {
		for (const d of hr._cs) paintHead(d);
	}

	function empty() {
		body.querySelector(':scope>.hkg-empty')?.remove();
		attr(body, 'data-empty', !count);
		if (count) return;
		const r = el('hkg-r hkg-empty', 'row'),
			d = el('hkg-c', 'gridcell');
		r.setAttribute('data-empty', 'true');
		// The message is in the middle of the space of the rows.
		d.style.cssText = 'position:static;width:var(--hkg-empty-w,100%);height:100%;contain:none';
		attr(d, 'aria-colspan', cols.length);
		attr(d, 'aria-disabled', true);
		// As a pinned cell, it stays in place when the columns scroll: the message is in sight.
		attr(d, 'data-pinned', 'empty');
		if (addons.some((p) => p.noRows?.(d))) {
			/* an add-on says why, for example a filter */
		} else if (typeof o.empty === 'function') o.empty(d);
		else d.textContent = o.empty ?? o.messages.empty;
		r.append(d);
		body.append(r);
	}
	function sizes() {
		ex = [0, 0, 0, 0];
		for (const p of addons) {
			const n = p.count?.();
			if (n) ex = ex.map((v, k) => v + n[k]);
		}
		const least = more?.sized?.() ?? 0,
			// With no rows, one row takes the space of the body, or three rows in a grid that fits.
			h = count ? Math.max(bodyPx(), least) : Math.max(rh(), o.fit ? rh() * 3 : viewH());
		if (!count) {
			body.style.setProperty('--hkg-empty', h + 'px');
			body.style.setProperty('--hkg-empty-w', W + 'px');
		}
		rtl0 = rtl();
		space.style.height = headH() + h + footH() + 'px';
		if (o.fit) {
			const f = headH() + h + footH() + (root.offsetHeight - root.clientHeight) + 'px';
			if (root.style.height !== f) {
				root.style.height = f;
				measure();
				port.style.height = H + 'px';
			}
		} else if (root.style.height) root.style.height = '';
		body.style.top = headH() + 'px';
		foot.style.top = headH() + Math.min(viewH(), count ? total : h) + 'px';
		tx = NaN;
		attr(root, 'aria-rowcount', count + 1 + above + below + ex[0] + ex[1] + ex[2] + ex[3]);
	}
	function focused() {
		return root.contains(focusedNode());
	}

	/** `had`: the focus was in the grid before the change, so it goes back to the same logical cell. */
	function all(had = focused()) {
		// The row with the focus went away, and no row took its place: the header has the focus and the tab stop.
		if (act.r >= count) act.r = count - 1;
		if (act.r < 0 && act.c < 0) act.c = 0;
		if (digits && String(count + Number(root.dataset.gridPageStart ?? 0)).length !== digits)
			layout();
		sizes();
		empty();
		render(true);
		repaint();
		// The rows have their new content only now.
		if (auto()) render();
		// A row that changed its kind has new cells: the tab stop goes to the one of now.
		rove();
		heads();
		measureInsets();
		// A field of an add-on in the header keeps the focus.
		if (had && !focusedNode()?.closest('[data-grid-keep]')) {
			const t = target();
			if (t && !t.contains(focusedNode())) t.focus({ preventScroll: true });
		}
	}
	/** A number as the locale writes it. */
	function num(n: number) {
		return n.toLocaleString(o.locale);
	}

	function say(m: string) {
		live.textContent = '';
		requestAnimationFrame(() => {
			live.textContent = m;
		});
	}

	// ───── focus ─────
	function stop(d: CellEl | undefined): HTMLElement | undefined {
		const box = d?._k === 's' ? (d.firstChild as HTMLElement | null) : null;
		// A total has no checkbox that shows, so the focus stays on its cell.
		return box && !box.hidden ? box : d;
	}

	function target(): HTMLElement | undefined {
		if (act.r < 0 || o.keyboardNavigation === 'none')
			return act.r >= 0 ? undefined : stop(hr._cs.find((d) => d._c === act.c));
		const r = rs.find((r) => r._p === act.r);
		if (!r) return undefined;
		return act.c < 0 ? r : r._sec ? r._cs[0] : stop(r._cs.find((d) => d._c === act.c));
	}

	function rove() {
		const t = target() ?? null;
		if (t === tab) {
			if (t && t.tabIndex !== 0) t.tabIndex = 0;
			return;
		}
		if (tab?.hasAttribute('tabindex')) tab.tabIndex = -1;
		if (t) t.tabIndex = 0;
		tab = t;
	}
	/** What a part of the application covers above a row. */
	function barAbove(i: number) {
		const row = i < 0 ? undefined : src.row(i);
		return row === undefined ? 0 : (o.scrollInset?.(row) ?? 0);
	}
	function scrollTo(r: number, c = -1) {
		if (r >= 0 && r < count) {
			const y = root.scrollTop + shift,
				t = topOf(r),
				h = hOf(r),
				vh = viewH(),
				up = (more ? more.inset(r) : 0) + barAbove(at(r));
			let n = y;
			if (t - up < y) n = Math.max(0, t - up);
			else if (t + h > y + vh) n = t + h - vh;
			if (n !== y) {
				if (total <= MAX_PX) {
					shift = 0;
					root.scrollTop = n;
					lastTop = root.scrollTop;
				} else if (Math.abs(n - y) < H) {
					root.scrollTop += n - y;
				} else {
					const max = MAX_PX - vh,
						end = total - MAX_PX,
						s = Math.round((n / (total - vh)) * max);
					root.scrollTop = s;
					lastTop = root.scrollTop;
					shift = Math.min(end, Math.max(0, n - root.scrollTop));
				}
			}
		}
		if (c >= nl && c < cols.length - nr) {
			const x = Math.abs(root.scrollLeft),
				k = cols[c];
			let n = x;
			if (k.x < x + lx) n = k.x - lx;
			else if (k.x + k.w > x + W - rx) n = Math.min(k.x - lx, k.x + k.w - W + rx);
			if (n !== x) root.scrollLeft = rtl() ? -n : n;
		}
	}
	let rtl0 = false;
	function rtl() {
		return getComputedStyle(root).direction === 'rtl';
	}

	function focusAt(r: number, c: number, e: 'start' | 'end' = act.e, focus = true) {
		act.r = Math.max(-1, Math.min(count - 1, r));
		act.c = Math.min(cols.length - 1, c);
		act.e = e;
		while (spans && act.r >= 0 && act.c > 0 && covered(act.r, act.c)) act.c--;
		for (let k = 0; k < (auto() ? 4 : 1); k++) {
			scrollTo(act.r, act.c);
			render(auto() || !target());
			if (!target()) render(true);
		}
		if (focus) {
			const t = target();
			if (t) {
				t.focus({ preventScroll: true });
			}
		}
	}
	function step(r: number, d: 1 | -1) {
		for (r += d; r >= 0 && r < count; r += d) if (!blocked(at(r))) return r;
		return -1;
	}

	function last() {
		return step(count, -1);
	}
	function first() {
		return step(-1, 1);
	}

	function moveV(d: 1 | -1, m: Mods) {
		const from = act.r;
		if (o.keyboardNavigation === 'none') return;
		const r = step(from, d);
		if (from < 0 && d < 0) return;
		if (r < 0) {
			if (d > 0 || from < 0) return;
			focusAt(
				-1,
				act.c < 0
					? act.e === 'end' && o.keyboardNavigation === 'grid'
						? cols.length - 1
						: 0
					: act.c
			);
			return;
		}
		focusAt(r, o.keyboardNavigation === 'row' ? -1 : act.c);
		follow(from, m);
	}
	function page(d: 1 | -1, m: Mods) {
		const from = act.r;
		if (from < 0 || !count) return;
		let r = posAt(topOf(from) + d * Math.max(rh(), viewH() - rh()));
		r = Math.max(0, Math.min(count - 1, r));
		if (blocked(at(r))) {
			const n = step(r, d);
			r = n >= 0 ? n : step(r, d > 0 ? -1 : 1);
		}
		if (r < 0 || r === from) return;
		focusAt(r, act.c);
		follow(from, m);
	}
	function moveH(d: 1 | -1) {
		if (rtl()) d = -d as 1 | -1;
		const n = cols.length - 1;
		if (act.r >= 0 && o.keyboardNavigation === 'row') return;
		if (act.r >= 0 && act.c < 0) {
			focusAt(act.r, act.e === 'start' ? (d > 0 ? 0 : n) : d < 0 ? n : 0);
			return;
		}
		if (act.r >= 0 && isSec(at(act.r))) return;
		const c = act.c + (d > 0 && spans && act.r >= 0 ? spanOf(act.r, act.c) : d);
		if (c >= 0 && c <= n) focusAt(act.r, c);
		else if (act.r >= 0) focusAt(act.r, -1, d < 0 ? 'start' : 'end');
	}

	// ───── selection, with the same rules as Table ─────
	function selection(): Selection {
		const b = sel,
			s = src,
			x = off;
		return new KeySet(b.count() + x.size, function* () {
			for (const i of b) yield s.key(i);
			yield* x;
		});
	}

	function nSel() {
		return sel.count() + off.size;
	}

	function commit(next: Bits, a: number, keepOff = false, silent = false, newOff?: Set<Key>) {
		if (o.selectionMode === 'single' && next.count() > 1) {
			const f = next[Symbol.iterator]().next().value as number;
			next = bits();
			next.set(f);
		}
		if (o.selectionMode === 'none') {
			next = bits();
			off = new Set();
		}
		const oldOff = off;
		if (newOff) off = newOff;
		else if (!keepOff) off = new Set();
		for (const p of addons)
			if (p.pick) [next, off] = p.pick(next, off, !!newOff || !keepOff, sel, a);
		if (o.disallowEmptySelection && o.selectionMode !== 'none' && !next.count() && !off.size) {
			const f = a >= 0 && canSelect(a) ? a : ([...take(sel, 1)][0] ?? -1);
			if (f >= 0) next.set(f);
		}
		const n0 = sel.count() + oldOff.size,
			same = next.equals(sel) && oldOff.size === off.size && [...off].every((k) => oldOff.has(k));
		sel = next;
		// A row that lost its selection cannot start a range: `Shift` would select rows that nobody asked for.
		anchor = a >= 0 && next.has(a) ? a : ([...take(next, 1)][0] ?? -1);
		if (same) return;
		more?.stale();
		for (const r of rs) {
			paintState(r);
			for (const d of r._cs) if (d._k === 's' || d._r) fillCell(d, r._i, r._p);
		}
		more?.stick?.();
		heads();
		if (!silent) {
			o.onSelectionChange?.(selection());
			if (Math.abs(nSel() - n0) > 1) say(o.messages.selected(nSel(), num(nSel())));
		}
	}
	function* take(b: Bits, n: number) {
		for (const i of b) {
			if (n-- <= 0) return;
			yield i;
		}
	}
	function replace(i: number) {
		if (!canSelect(i)) return;
		const b = bits();
		b.set(i);
		commit(b, i);
	}

	function toggle(i: number, sticky = false) {
		if (more && more.owns(i)) return more.select(i);
		if (!canSelect(i)) return;
		if (o.selectionMode === 'single') {
			const was = sel.has(i),
				b = bits();
			if (!was || sticky) b.set(i);
			commit(b, was && !sticky ? -1 : i);
			return;
		}
		const b = sel.clone();
		if (b.has(i)) b.del(i);
		else b.set(i);
		commit(b, i, true);
	}

	function extend(i: number, from = -1) {
		if (!canSelect(i)) return;
		if (o.selectionMode !== 'multiple') return replace(i);
		const a = anchor >= 0 ? anchor : from >= 0 ? at(from) : i,
			pa = view ? view.indexOf(a) : a,
			pi = view ? view.indexOf(i) : i;
		if (pa < 0) return replace(i);
		const b = bits();
		for (let p = Math.min(pa, pi); p <= Math.max(pa, pi); p++) if (canSelect(at(p))) b.set(at(p));
		commit(b, a);
	}
	function follow(from: number, m: Mods) {
		if (o.selectionMode === 'none' || m.ctrlKey || m.metaKey || m.altKey || act.r < 0) return;
		const i = at(act.r);
		if (m.shiftKey) extend(i, from);
		else if (o.selectionBehavior === 'replace') replace(i);
	}
	function action(i: number) {
		if (o.onRowAction && i < src.length && !isSec(i) && !blocked(i))
			o.onRowAction(src.key(i), src.row(i)!);
	}

	function pressSel(i: number, m: Mods) {
		if (o.selectionBehavior === 'replace' && o.selectionMode === 'multiple') {
			if (m.shiftKey) extend(i);
			else if (m.ctrlKey || m.metaKey) toggle(i);
			else replace(i);
			return;
		}
		if (m.shiftKey && o.selectionMode === 'multiple' && anchor >= 0) extend(i);
		else toggle(i, o.selectionBehavior === 'replace');
	}
	/** A click that only gives the focus to a cell, such as a cell that the user can edit. */
	function pressFocus(i: number, m: Mods) {
		const replace = o.selectionBehavior === 'replace';
		const command = !!(m.ctrlKey || m.metaKey);
		// With `replace` and many rows, `Ctrl`+click adds a row to the selection, as in all the other cells.
		if (command && o.onRowAction && !(replace && o.selectionMode === 'multiple')) return action(i);
		if (o.selectionBehavior !== 'checkbox' && (replace || nSel())) pressSel(i, m);
	}
	function press(p: number, how: 'pointer' | 'double' | 'enter' | 'space', m: Mods) {
		const i = at(p);
		if (i >= src.length) {
			if (how === 'space') toggle(i);
			return;
		}
		if (isSec(i)) {
			if (how !== 'double') o.onSectionAction?.(src.key(i), src.row(i)!);
			return;
		}
		if (blocked(i)) return;
		if (how === 'enter') {
			if (o.onRowAction) action(i);
			else if (o.selectionBehavior !== 'checkbox') pressSel(i, m);
			return;
		}
		if (how === 'space') {
			if (m.shiftKey) extend(i);
			else toggle(i);
			return;
		}
		if (o.selectionBehavior === 'checkbox') {
			if (how === 'pointer') action(i);
			return;
		}
		if (how === 'double') {
			if (o.selectionMode !== 'none' && o.selectionBehavior === 'replace') action(i);
			return;
		}
		if (!o.onRowAction) return pressSel(i, m);
		if (o.selectionMode === 'none') return action(i);
		if (o.selectionBehavior === 'replace' || nSel()) return pressSel(i, m);
		action(i);
	}
	function selectAll() {
		if (o.selectionMode !== 'multiple') return;
		const b = bits();
		let f = -1;
		// All the items, also the ones in a closed group or in a different page.
		const list = items;
		for (let p = 0, n = list ? list.length : src.length; p < n; p++) {
			const i = list ? list[p] : p;
			if (canSelect(i)) {
				b.set(i);
				if (f < 0) f = i;
			}
		}
		commit(b, f);
	}
	function clear() {
		return commit(bits(), -1);
	}

	function toggleAll() {
		if (
			hr._cs.find((d) => d._k === 's')?.firstElementChild?.getAttribute('aria-checked') === 'true'
		)
			clear();
		else selectAll();
	}

	/** Makes the list again, and the row with the focus keeps it. `first`: a row that went away gives it to the first one. */
	function recompute(first?: boolean) {
		const k = act.r >= 0 && act.r < count ? keyOf(at(act.r)) : null;
		compute();
		if (k === null) return;
		act.r = posOf(k);
		if (first && act.r < 0) act.r = Math.min(0, count - 1);
	}

	// ───── sort and widths ─────
	function setSort(s: SortDescriptor | undefined, quietly = false) {
		if (s?.column === sort?.column && s?.direction === sort?.direction) return;
		sort = s;
		if (!o.manualSort) recompute();
		all();
		if (!quietly) o.onSortChange?.(s);
		{
			const c = s && (cols0.find((c) => c.id === s.column) ?? cols.find((c) => c.id === s.column));
			say(c ? o.messages.sorted(label(c), s!.direction) : o.messages.unsorted);
		}
	}
	function toggleSort(c: string) {
		return setSort({
			column: c,
			direction: sort?.column === c && sort.direction === 'ascending' ? 'descending' : 'ascending'
		});
	}

	function pixels() {
		return new Map(cols.map((c) => [c.id, Math.round(c.w)]));
	}

	/** The widths to store. During a resize they are all in px. After it, a flexible column has its flexible width again. */
	function widthMap(live = false) {
		return new Map<string, Width>(
			cols
				.filter((c) => c.width === undefined)
				.map((c) => {
					const w = widths.get(c.id) ?? c.defaultWidth;
					return [c.id, live || parse(w)[1] === 'px' ? Math.round(c.w) : (w ?? '1fr')];
				})
		);
	}

	function setWidth(cid: string, w: number, live = false) {
		const c = cols.find((c) => c.id === cid);
		if (!c || c.width !== undefined) return;
		const flex = cols.filter(
				(k) =>
					k !== c && k.width === undefined && parse(widths.get(k.id) ?? k.defaultWidth)[1] !== 'px'
			),
			tail = flex.pop(); // the last flexible column keeps the free space
		for (const k of flex) widths.set(k.id, Math.round(k.w));
		if (tail) widths.set(tail.id, '1fr');
		widths.set(cid, Math.round(Math.min(c.maxWidth ?? Infinity, Math.max(c.min, w))));
		relaid(live);
		o.onColumnWidthsChange?.(widthMap(live));
	}
	function relaid(live = false) {
		// Read before the writes: after them, the browser must compute the style of all the cells to answer.
		const at: [number, number] = [root.scrollTop, root.scrollLeft];
		layout(live);
		render(false, at);
		heads();
	}

	function tellWidths() {
		o.onColumnWidthsChange?.(widthMap());
		o.onColumnResizeEnd?.(widthMap());
	}

	/** A canceled resize: the widths from before it come back. */
	function undo(from: Map<string, Width>) {
		widths = from;
		relaid();
		tellWidths();
	}

	function widthDone(cid: string) {
		tellWidths();
		const c = cols.find((c) => c.id === cid);
		if (c) say(o.messages.width(label(c), Math.round(c.w)));
	}

	function autoWidth(cid: string) {
		const c = cols.find((c) => c.id === cid);
		// A column that does not show has no content to measure.
		if (!c) return;
		const g = doc.createElement('canvas').getContext('2d')!;
		let w = 0;
		const k = cols.indexOf(c);
		const m = (e: CellEl | undefined, s: string) => {
			if (!e) return;
			const cs = getComputedStyle(e);
			g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
			w = Math.max(
				w,
				g.measureText(s).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2
			);
		};
		m(
			hr._cs.find((d) => d._c === k),
			(c.header ?? c.id) + (c.sortable ? ' ▲' : '') + (c.resizable ? '  ' : '')
		);
		for (const r of rs)
			if (!r._sec) {
				const d = r._cs.find((d) => d._c === k);
				if (d?._t) m(d, d._s);
				else if (d) {
					const p = d.style.cssText;
					d.style.cssText = p + ';width:max-content;contain:none';
					w = Math.max(w, d.offsetWidth);
					d.style.cssText = p;
				}
			}
		setWidth(cid, Math.ceil(w));
	}
	let kb: { id: string; from: Map<string, Width> } | null = null;
	function endKb(h: HTMLElement, restore = false) {
		if (!kb) return;
		const k = kb;
		kb = null;
		h.removeAttribute('data-resizing');
		if (restore) undo(k.from);
		else widthDone(k.id);
	}

	function resizerKey(e: KeyboardEvent, h: HTMLElement, d: CellEl) {
		const c = cols[d._c],
			s = (n: number) => {
				setWidth(c.id, n, true);
				say(o.messages.width(label(c), Math.round(cols[d._c].w)));
			},
			dir = rtl() ? -1 : 1,
			grow = c.pin === 'right' ? -dir : dir,
			k = e.key;
		if (kb) {
			const by = (e.shiftKey ? (c.resizeShiftStep ?? 48) : (c.resizeStep ?? 16)) * grow;
			if (k === 'ArrowLeft') s(c.w - by);
			else if (k === 'ArrowRight') s(c.w + by);
			else if (k === 'Home') s(c.min);
			else if (k === 'End') {
				autoWidth(c.id);
				s(cols[d._c].w);
			} else if (k === 'Enter') endKb(h);
			else if (k === 'Escape') {
				endKb(h, true);
				d.focus();
			} else return;
			e.preventDefault();
			return;
		}
		if (k === 'Enter') {
			kb = { id: c.id, from: new Map(widths) };
			h.setAttribute('data-resizing', 'true');
			o.onColumnResizeStart?.(c.id);
		} else if (k === (dir > 0 ? 'ArrowRight' : 'ArrowLeft')) moveH(k === 'ArrowRight' ? 1 : -1);
		else if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Escape') d.focus();
		else return key(e, d);
		e.preventDefault();
	}
	let lastPress = { t: 0, x: 0, h: null as Element | null },
		fitted = 0,
		skipClick = false;
	function fit(cid: string) {
		fitted = performance.now();
		o.onColumnResizeStart?.(cid);
		autoWidth(cid);
		widthDone(cid);
	}

	function drag(e: PointerEvent, h: HTMLElement, d: CellEl) {
		if (e.button || !e.isPrimary) return;
		e.preventDefault();
		h.focus({ preventScroll: true });
		const now = performance.now(),
			twice = lastPress.h === h && now - lastPress.t < 400 && Math.abs(e.clientX - lastPress.x) < 6;
		lastPress = { t: twice ? 0 : now, x: e.clientX, h };
		if (twice) return fit(d._id);
		try {
			h.setPointerCapture(e.pointerId);
		} catch {
			/* the pointer is already up */
		}
		const c = cols[d._c],
			w0 = c.w,
			x0 = e.clientX,
			from = new Map(widths),
			dir = (rtl() ? -1 : 1) * (c.pin === 'right' ? -1 : 1),
			stop = new AbortController(),
			w = doc.defaultView!;
		let raf = 0,
			x = x0,
			started = false;
		const go = () => {
			raf = 0;
			if (!started) {
				if (x === x0) return;
				started = true;
				lastPress.h = null;
				h.setAttribute('data-resizing', 'true');
				o.onColumnResizeStart?.(c.id);
			}
			setWidth(c.id, w0 + (x - x0) * dir, true);
		};
		const end = (cancel: boolean) => {
			stop.abort();
			if (raf) {
				cancelAnimationFrame(raf);
				if (!cancel) go();
			}
			h.removeAttribute('data-resizing');
			if (!started) return;
			if (cancel) return undo(from);
			widthDone(c.id);
			skipClick = true;
			setTimeout(() => (skipClick = false), 80);
		};
		w.addEventListener(
			'pointermove',
			(e) => {
				x = e.clientX;
				raf ||= requestAnimationFrame(go);
			},
			stop
		);
		w.addEventListener('pointerup', () => end(false), stop);
		w.addEventListener('pointercancel', () => end(true), stop);
		w.addEventListener('contextmenu', () => end(true), stop);
		w.addEventListener(
			'keydown',
			(e) => {
				if (e.key === 'Escape') {
					e.preventDefault();
					e.stopPropagation();
					end(true);
				}
			},
			{ capture: true, signal: stop.signal }
		);
	}

	// ───── events: one set of listeners for the whole grid ─────
	function cellOf(t: EventTarget | null) {
		return (t as Element | null)?.closest?.('.hkg-c') as CellEl | null;
	}
	function inGrid(d: Element | null) {
		return !!d && d.closest('.hkg') === root;
	}

	function rowOf(t: EventTarget | null) {
		const r = (t as Element | null)?.closest?.('.hkg-body>.hkg-r') as RowEl | null;
		return r && rs.includes(r) ? r : null;
	}

	function own(t: EventTarget | null, d: Element | null) {
		return (
			t === d ||
			(t as Element)?.classList?.contains('hkg-cb') ||
			!!(t as Element)?.closest?.('.hkg-st')
		);
	}

	function control(t: EventTarget | null, d: Element) {
		const c = (t as Element).closest(
			'a[href],button,input,select,textarea,label,summary,[contenteditable],[role=button],[role=switch],[role=checkbox],[role=menuitem]'
		);
		return (
			!!c &&
			c !== d &&
			d.contains(c) &&
			!c.classList.contains('hkg-cb') &&
			!c.classList.contains('hkg-st')
		);
	}

	/** A handler of the application removed or moved the row of the event. The grid must not act on a different one. */
	function stale(e: Event) {
		const was = (e as { hkgKey?: Key }).hkgKey;
		if (was === undefined) return false;
		const r = rowOf(e.target);
		return !r || keyOf(r._i) !== was;
	}

	function key(e: KeyboardEvent, d: HTMLElement) {
		const m = e.ctrlKey || e.metaKey,
			k = e.key,
			header = act.r < 0,
			c = header && act.c >= 0 ? cols[act.c] : null;
		let done = true;
		if (m && k.toLowerCase() === 'a' && o.selectionMode === 'multiple') selectAll();
		else if (m && k === 'Home') {
			if (o.keyboardNavigation === 'row' && !header) focusAt(first(), -1);
			else focusAt(-1, 0);
		} else if (m && k === 'End') {
			if (o.keyboardNavigation !== 'none' && count)
				focusAt(last(), o.keyboardNavigation === 'row' ? -1 : cols.length - 1);
		} else if (k === 'ArrowDown') moveV(1, e);
		else if (k === 'ArrowUp') moveV(-1, e);
		else if (k === 'ArrowLeft' || k === 'ArrowRight') {
			const fwd = (k === 'ArrowRight') !== rtl();
			if (header && !fwd && act.c > 0) {
				moveH(k === 'ArrowRight' ? 1 : -1);
				const h = hr._cs.find((d) => d._c === act.c)?.querySelector<HTMLElement>('.hkg-rs');
				if (h && focusedNode() !== h) h.focus({ preventScroll: true });
			} else if (header && fwd && d.querySelector('.hkg-rs'))
				d.querySelector<HTMLElement>('.hkg-rs')!.focus({ preventScroll: true });
			else moveH(k === 'ArrowRight' ? 1 : -1);
		} else if (k === 'PageDown') page(1, e);
		else if (k === 'PageUp') page(-1, e);
		else if (k === 'Home') {
			if (act.c < 0 && !header) focusAt(first(), -1);
			else focusAt(act.r, 0);
		} else if (k === 'End') {
			if (act.c < 0 && !header) focusAt(last(), -1);
			else focusAt(act.r, cols.length - 1);
		} else if (k === 'Enter' || k === ' ' || k === 'F2') {
			if ((e.target as Element).closest('.hkg-st') && k !== 'F2') {
				if (e.repeat) e.preventDefault();
				return;
			} // the button makes its own click
			if (e.repeat) {
				/* only stops the scroll of the space bar */
			} else if (c) {
				if (c.kind === 'selection') {
					if (o.selectionMode === 'multiple') toggleAll();
				} else if (k !== 'F2' && c.sortable) toggleSort(c.id);
				else if (c.headerCell) controls(d)[0]?.focus();
			} else {
				const cc = act.c >= 0 && !isSec(at(act.r)) ? cols[act.c] : null;
				if (cc?.interactive && k !== ' ' && controls(d).length) {
					const f = controls(d);
					f.forEach((x) => (x.tabIndex = 0));
					f[0].focus();
				} else if (k !== 'F2')
					press(act.r, cc?.kind === 'selection' ? 'space' : k === ' ' ? 'space' : 'enter', e);
			}
		} else done = false;
		if (done) e.preventDefault();
	}
	// Shift+F10 and the menu key. Some browsers, such as Safari, then send no `contextmenu` event, and a
	// module that handles the key stops it in all of them: the handlers of the application must still run.
	function appMenu(on: HTMLElement) {
		const box = on.getBoundingClientRect(),
			e = new root.ownerDocument.defaultView!.MouseEvent('contextmenu', {
				bubbles: true,
				cancelable: true,
				clientX: box.left + box.width / 2,
				clientY: box.top + box.height / 2
			});
		(e as { hkgKeyed?: true }).hkgKeyed = true;
		on.dispatchEvent(e);
		return !e.defaultPrevented;
	}
	/** After the key is up: an event of the browser for this key comes before that, or just after. */
	function awaitMenu(key: string, on: HTMLElement) {
		const done = new AbortController(),
			signal = done.signal,
			doc = root.ownerDocument;
		let came = false;
		ac.signal.addEventListener('abort', () => done.abort(), { signal });
		doc.addEventListener('contextmenu', () => (came = true), { capture: true, signal });
		doc.addEventListener(
			'keyup',
			(e) => {
				if (e.key !== key) return;
				setTimeout(() => {
					done.abort();
					if (!came && on.isConnected) appMenu(on);
				}, 50);
			},
			{ capture: true, signal }
		);
	}
	root.addEventListener(
		'keydown',
		function (e) {
			const t = e.target as HTMLElement,
				d = cellOf(t);
			if (e.defaultPrevented || stale(e)) return;
			if (d && !inGrid(d)) return;
			const on =
				(e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey)) &&
				!e.repeat &&
				inGrid(t) &&
				(d ?? (t.classList.contains('hkg-r') ? t : null));
			if (
				on &&
				[o.cellEvents, o.rowEvents, o.sectionEvents, o.headerEvents, o.footerEvents].some(
					(events) => (events as { oncontextmenu?: unknown } | undefined)?.oncontextmenu
				)
			) {
				// The menu of the grid opens from this same key. The application runs first, and can stop it.
				if (!o.menus) awaitMenu(e.key, on);
				else if (!appMenu(on)) return e.preventDefault();
			}
			if (addons.some((p) => p.key?.(e, t, d))) return;
			if (edit?.key?.(e, t, d) || range?.key?.(e, t, d) || more?.keydown(e, t, d)) return;
			if (t.classList.contains('hkg-rs')) return resizerKey(e, t, d!);
			if (t.classList.contains('hkg-r')) return key(e, t);
			if (!d) return;
			if (!own(t, d)) {
				if (e.key === 'Escape' || e.key === 'F2') {
					e.preventDefault();
					d.focus({ preventScroll: true });
					if (o.keyboardNavigation === 'grid') controls(d).forEach((x) => (x.tabIndex = -1));
				}
				return;
			}
			key(e, d);
		},
		on
	);
	/** The resize handle at an element: the application can draw its content. */
	const handleAt = (t: Element) => t.closest<HTMLElement>('.hkg-rs');
	/** How far from the line between two columns the pointer can take it, on the side with no handle. */
	const EDGE = 5;
	/** The handle of the line next to the pointer: the one of this header, or the one of the header beside it. */
	function edgeHandle(t: Element, x: number) {
		const d = cellOf(t);
		if (!d || d.parentElement !== hr || control(t, d)) return null;
		const at = d.getBoundingClientRect(),
			line = (h: HTMLElement, box: DOMRect) =>
				(h.getAttribute('data-resizable-direction') === 'left') === rtl() ? box.right : box.left;
		for (const n of hr._cs) {
			const h = n.querySelector<HTMLElement>(':scope>.hkg-rs');
			// A column that scrolls can be below this pinned one.
			if (!h || (d.dataset.pinned && !n.dataset.pinned)) continue;
			const edge = line(h, n === d ? at : n.getBoundingClientRect());
			if (Math.abs(x - edge) > EDGE) continue;
			if (n === d || Math.abs(edge - at.left) < 1 || Math.abs(edge - at.right) < 1) return h;
		}
		return null;
	}
	// The handle under the pointer has a mark, also when the pointer is on the other side of the line.
	let near: HTMLElement | null = null;
	function overHandle(h: HTMLElement | null, beside = false) {
		if (h !== near) {
			near?.removeAttribute('data-hovered');
			h?.setAttribute('data-hovered', 'true');
			near = h;
		}
		attr(hr, 'data-resize-edge', beside);
	}
	root.addEventListener(
		'pointermove',
		(e) => {
			if (e.buttons || e.pointerType === 'touch') return;
			const t = e.target as Element;
			if (!hr.contains(t)) return overHandle(null);
			const h = handleAt(t);
			overHandle(h ?? edgeHandle(t, e.clientX), !h && !!edgeHandle(t, e.clientX));
		},
		{ passive: true, signal: ac.signal }
	);
	root.addEventListener('pointerleave', (e) => !e.buttons && overHandle(null), on);
	root.addEventListener(
		'click',
		function (e) {
			if (skipClick) {
				skipClick = false;
				return;
			} // the click that a browser makes after a drag
			const t = e.target as HTMLElement,
				d = cellOf(t);
			if (!d || !inGrid(d) || handleAt(t) || e.defaultPrevented) return;
			if (stale(e) || addons.some((p) => p.click?.(e, d, false))) return;
			const took =
				range?.click?.(e, d, false) || edit?.click?.(e, d, false) || more?.click(e, d, false);
			if (took === true || control(t, d)) return;
			if (d.parentElement === hr) {
				if (d.contains(focusedNode()) && focusedNode()!.closest('.hkg-st,.hkg-cb')) {
					act.r = -1;
					act.c = d._c;
					rove();
				} else focusAt(-1, d._c);
				const c = cols[d._c];
				if (c.kind === 'selection') {
					if (o.selectionMode === 'multiple') toggleAll();
				} else if (c.sortable && t.closest('.hkg-st')) toggleSort(c.id);
				return;
			}
			const r = rowOf(t);
			if (!r || (blocked(r._i) && !r._sec)) return;
			const p = r._p;
			if (o.keyboardNavigation !== 'none')
				focusAt(p, o.keyboardNavigation === 'row' ? -1 : r._sec ? 0 : d._c);
			if (d._k === 's' && !r._sec) {
				if (e.shiftKey) extend(r._i);
				else toggle(r._i);
			} else if (!took) press(p, 'pointer', e);
			else pressFocus(r._i, e);
		},
		on
	);
	// a double click can have its two presses on different rows; then it is not a double click of one row
	let taps: (Element | null)[] = [];
	function pressed(t: EventTarget | null) {
		return (t as Element | null)?.closest?.('.hkg-rs,.hkg-r') ?? null;
	}

	root.addEventListener(
		'pointerdown',
		function (e) {
			taps = [...taps.slice(-1), pressed(e.target)];
			const f = focusedNode();
			if (f && root.contains(f)) mark(f as HTMLElement, false);
		},
		{ capture: true, signal: ac.signal }
	);
	root.addEventListener(
		'dblclick',
		function (e) {
			const t = e.target as HTMLElement,
				d = cellOf(t);
			if (
				!d ||
				!inGrid(d) ||
				(taps.length === 2 && (taps[0] !== taps[1] || taps[1] !== pressed(t)))
			)
				return;
			if (
				stale(e) ||
				range?.click?.(e, d, true) ||
				edit?.click?.(e, d, true) ||
				more?.click(e, d, true)
			)
				return;
			if (handleAt(t)) {
				if (performance.now() - fitted > 500) fit(d._id);
				return;
			}
			const r = rowOf(t);
			if (r && !control(t, d) && d._k !== 's') press(r._p, 'double', e);
		},
		on
	);
	root.addEventListener(
		'pointerdown',
		(e) => {
			const t = e.target as HTMLElement,
				h = handleAt(t) ?? edgeHandle(t, e.clientX);
			if (h) drag(e, h, cellOf(h)!);
		},
		on
	);
	let lit: [Element, string][] = [];
	/**
	 * Gives the marks of the focus to these parts, and takes them from the others. Only what changes is
	 * written: a mark that goes and comes back on the grid makes the browser compute the style of all its cells.
	 */
	function light(next: [Element, string][]) {
		for (const [e, k] of lit)
			if (!next.some(([on, key]) => on === e && key === k)) e.removeAttribute(k);
		for (const [e, k] of next) if (!e.hasAttribute(k)) e.setAttribute(k, 'true');
		lit = next;
	}
	function unlight() {
		light([]);
	}

	/** Marks the focused part and its parents. `keyboard` is true when a key press moved the focus. */
	function mark(t: HTMLElement, keyboard: boolean) {
		const next: [Element, string][] = [
			[t, 'data-focused'],
			[root, 'data-focus-within']
		];
		if (keyboard) next.push([t, 'data-focus-visible'], [root, 'data-focus-visible']);
		// As `:focus-within`, a part that has the focus is also a part with the focus in it.
		for (const p of [cellOf(t), t.closest('.hkg-r')])
			if (p) {
				next.push([p, 'data-focus-within']);
				if (keyboard) next.push([p, 'data-focus-visible-within']);
			}
		light(next);
	}
	let pointer = false;
	doc.addEventListener(
		'pointerdown',
		() => {
			pointer = true;
		},
		{ capture: true, signal: ac.signal }
	);
	doc.addEventListener(
		'keydown',
		function (e) {
			if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
			const was = pointer;
			pointer = false;
			if (was && root.contains(focusedNode())) mark(focusedNode() as HTMLElement, true);
		},
		{ capture: true, signal: ac.signal }
	);
	root.addEventListener(
		'focusin',
		function (e) {
			const t = e.target as HTMLElement,
				d = cellOf(t),
				r = rowOf(t);
			if (d && inGrid(d)) {
				if (d.parentElement === hr) {
					act.r = -1;
					act.c = d._c;
				} else if (r) {
					act.r = r._p;
					act.c = r._sec && act.c >= 0 ? act.c : o.keyboardNavigation === 'row' ? -1 : d._c;
				}
			} else if (r && t === r) {
				act.r = r._p;
				act.c = -1;
			}
			mark(t, !pointer);
			rove();
			for (const h of hr._cs) {
				const b = h.querySelector<HTMLElement>(':scope>.hkg-st');
				if (b) b.tabIndex = h === d ? 0 : -1;
			}
		},
		on
	);
	root.addEventListener(
		'focusout',
		function (e) {
			if (!root.contains(e.relatedTarget as Node)) unlight();
			if ((e.target as HTMLElement).classList.contains('hkg-rs')) endKb(e.target as HTMLElement);
		},
		on
	);
	root.addEventListener(
		'scroll',
		() => {
			// Rows with a height of their own are measured one after the other, in their order.
			moving = !auto();
			scrolling = true;
			try {
				render();
			} finally {
				moving = scrolling = false;
			}
			settle();
			clearTimeout(quietT);
			// Nothing to read when the scroll brought no row and no column.
			if (idled && came) quietT = setTimeout(() => ((came = false), idled?.()), 120);
		},
		{ passive: true, signal: ac.signal }
	);

	// ───── events of the application: one listener for each event name, and none on the rows ─────
	// The listeners are inside `root`, so they run before those of the grid and can stop them.
	type Part = {
		on: 'cellEvents' | 'rowEvents' | 'sectionEvents' | 'headerEvents' | 'footerEvents';
		key: Key;
		column?: string;
		index: number;
		data: () => unknown;
	};
	function handler(p: Part, type: string): ((data: unknown, e: Event) => void) | undefined {
		return (o[p.on] as any)?.['on' + type];
	}

	function element(t: EventTarget | null) {
		return (t as Node | null)?.nodeType === 3 ? (t as Node).parentElement : (t as Element | null);
	}

	/** The parts of this grid that hold a node, the cell first. A grid inside a cell has its own rows. */
	function partsOf(node: Node | null): Part[] {
		let d: Node | null = null;
		for (; node; d = node, node = node.parentNode) {
			const z = node.parentNode;
			if (z === body || z === head || z === foot) break;
		}
		const r = node as RowEl | null;
		if (!r || r._p === undefined) return []; // the row of the empty grid has no position
		const c = d ? cols[(d as CellEl)._c] : undefined,
			p = r._p,
			i = r._i;
		if (r === hr || r.parentNode === foot) {
			if (!c) return [];
			return r === hr
				? [
						{
							on: 'headerEvents',
							key: c.id,
							index: p,
							data: () => ({
								column: c,
								sort: sort?.column === c.id ? sort.direction : undefined,
								id: c.id
							})
						}
					]
				: [
						{
							on: 'footerEvents',
							key: c.id,
							column: String(p),
							index: p,
							data: () => ({ column: c, id: c.id, index: p })
						}
					];
		}
		const row = src.row(i);
		if (row === undefined) return [];
		const key = src.key(i);
		if (r._sec) return [{ on: 'sectionEvents', key, index: p, data: () => ({ row, key }) }];
		const parts: Part[] = [{ on: 'rowEvents', key, index: p, data: () => row }];
		if (c)
			parts.unshift({
				on: 'cellEvents',
				key,
				column: c.id,
				index: p,
				data: () => ctx(i, c, p)
			});
		return parts;
	}
	function dispatch(e: Event) {
		const t = element(e.target),
			type = e.type;
		// a grid inside a cell has its own handlers, and an editor keeps its events
		if (!inGrid(t) || (edit && t!.closest('[data-grid-editor]'))) return;
		// A click on a resize handle is for the width of the column. The handle can move away from the pointer
		// between the two presses of a double click, so the grid also looks at where each press started.
		if (type === 'click' || type === 'dblclick') {
			const presses = (e as MouseEvent).detail ? taps.slice(type === 'click' ? -1 : 0) : [];
			if ([t!.closest('.hkg-rs'), ...presses].some((x) => x?.classList.contains('hkg-rs'))) return;
		}
		const parts = partsOf(t),
			row = parts[parts.length - 1];
		if (row?.on === 'rowEvents' || row?.on === 'sectionEvents')
			(e as { hkgKey?: Key }).hkgKey = row.key;
		for (const p of parts) {
			// `cancelBubble` is true after `stopPropagation()`
			if (e.cancelBubble) return;
			handler(p, type)?.(p.data(), e);
		}
	}

	// An enter and a leave do not bubble, so the grid makes them from `over` and `out`.
	type Kind = 'pointer' | 'mouse';
	type Held = Part & { arg: unknown };
	/** Where each kind of pointer is, with the data that each enter gave. A node can get a different row later. */
	const hovers: Partial<Record<Kind, { parts: Held[]; e: MouseEvent }>> = {};
	let hoverT: ReturnType<typeof setTimeout> | undefined;
	function move(kind: Kind, node: Element | null, e: MouseEvent) {
		const was = hovers[kind]?.parts ?? [],
			now = partsOf(node)
				.filter((p) => handler(p, kind + 'enter') || handler(p, kind + 'leave'))
				.map(
					(p) =>
						was.find((h) => h.on === p.on && h.key === p.key && h.column === p.column) ?? {
							...p,
							arg: p.data()
						}
				);
		hovers[kind] = node && root.contains(node) ? { parts: now, e } : undefined;
		// a copy of the event has the correct `type`, and the position of the pointer
		const emit = (h: Held, type: string) =>
			handler(h, type)?.(h.arg, new (e.constructor as typeof MouseEvent)(type, e));
		// the same order as in the DOM: the cell leaves first, and the row enters first
		for (const h of was) if (!now.includes(h)) emit(h, kind + 'leave');
		for (let k = now.length; k--;) if (!was.includes(now[k])) emit(now[k], kind + 'enter');
	}
	function hover(event: Event) {
		const e = event as MouseEvent,
			kind: Kind = e.type[0] === 'p' ? 'pointer' : 'mouse';
		if (e.type.endsWith('move')) {
			const h = hovers[kind];
			if (h) h.e = e;
		} else move(kind, element(e.type.endsWith('out') ? e.relatedTarget : e.target), e);
	}
	/** After a paint, a different row can be below a pointer that did not move, also in the same node. */
	function rehover() {
		// The question makes the browser compute the layout at once, so it waits until the rows stay in their
		// place. During a scroll it would double the work of each frame, and the row changes again in the next one.
		clearTimeout(hoverT);
		hoverT = setTimeout(() => {
			// Out of the page there is nothing below the pointer, nor a tree to ask.
			if (!root.isConnected) return;
			for (const kind of ['pointer', 'mouse'] as const) {
				const h = hovers[kind];
				if (h) move(kind, tree().elementFromPoint(h.e.clientX, h.e.clientY), h.e);
			}
		}, 80);
	}
	const heard = new Set<string>();
	function hear(type: string, f: (e: Event) => void) {
		const id = f === hover ? '+' + type : type;
		if (heard.has(id)) return;
		heard.add(id);
		// as Svelte does: a touch handler does not delay the scroll
		space.addEventListener(type, f, { signal: ac.signal, passive: /^touch[sm]/.test(type) });
	}
	function listen() {
		for (const events of [
			o.cellEvents,
			o.rowEvents,
			o.sectionEvents,
			o.headerEvents,
			o.footerEvents
		])
			for (const name in events) {
				if (!name.startsWith('on')) continue;
				const type = name.slice(2),
					kind = /^(pointer|mouse)(?:enter|leave)$/.exec(type)?.[1];
				if (kind) for (const step of ['over', 'out', 'move']) hear(kind + step, hover);
				else hear(type, dispatch);
			}
	}

	// ───── mount ─────
	function chrome() {
		root.className = `hkg ${id} ${o.class ?? ''}`;
		attr(root, 'aria-label', o.label);
		attr(root, 'aria-labelledby', o.labelledby);
		attr(root, 'aria-multiselectable', !!range || o.selectionMode === 'multiple');
		attr(root, 'data-selection-mode', o.selectionMode);
		attr(root, 'data-disabled-behavior', o.disabledBehavior);
		attr(root, 'data-selection-behavior', o.selectionBehavior);
		attr(root, 'data-keyboard-navigation', o.keyboardNavigation);
		nosel.textContent = o.messages.noSelect;
		if (o.cellEvents || o.rowEvents || o.sectionEvents || o.headerEvents || o.footerEvents)
			listen();
		frows.forEach(clearRow);
		foot.replaceChildren();
		frows = (o.footer ?? []).map((_, k) => {
			const f = mkRow();
			f._p = k;
			f.removeAttribute('role');
			foot.append(f);
			return f;
		});
		if (frows.length) port.append(foot);
		else foot.remove();
		more?.chrome?.();
		if (addons.length) tell('chrome');
	}
	root.setAttribute('data-grid', '');
	head.setAttribute('data-grid-header', '');
	body.setAttribute('data-grid-body', '');
	foot.setAttribute('data-grid-footer', '');
	hr.setAttribute('aria-rowindex', '1');
	head.append(hr);
	port.append(probe, head, body);
	space.append(port);
	root.append(space);
	for (const e of [live, nosel]) e.style.cssText = 'position:fixed;top:0px;left:0px';
	host.append(root, live, nosel);
	/** The document, or the shadow root that holds the grid. It has the styles and knows the focused element. */
	function tree() {
		return root.getRootNode() as Document | ShadowRoot;
	}

	function focusedNode() {
		return tree().activeElement ?? null;
	}

	let styled: Document | ShadowRoot | undefined;
	function adoptStyles() {
		const next = tree();
		if (styled || !next.adoptedStyleSheets) return;
		styled = next;
		adoptBase(root);
	}
	adoptStyles();
	function measure() {
		W = root.clientWidth;
		H = root.clientHeight;
	}

	// No height: the grid takes the height of its rows. The height can come from the host, or from the class of the
	// grid. A host that is not on the page yet, such as one inside a cell that the grid now makes, has no height to
	// measure: its style tells.
	root.className = `hkg ${o.class ?? ''}`;
	const noHeight = () =>
		!host.clientHeight &&
		root.clientHeight <= (parseFloat(getComputedStyle(root).minHeight) || 0) &&
		(host.isConnected || !host.style.height);
	// A grid in a closed tab or a closed dialog has no height either: it asks again when it shows.
	let unsure = o.fit === undefined && !root.getClientRects().length;
	o.fit ??= noHeight();
	// Only a module that does more than the hooks asks for the inside of the grid.
	grown?.extend?.(
		Object.assign(pluginHost, {
			head,
			focused: act,
			extras,
			now: () => ({ rows: rs, view, count, tops, total, base, shift, selected: sel }),
			edges(a: number, b: number) {
				above = a;
				below = b;
			},
			grow(p: number, by: number) {
				tops!.add(p, by);
				total = tops!.total;
			},
			holds: focused,
			arrange,
			load,
			commit,
			all,
			sizes,
			render,
			rove,
			mkRow,
			putRow,
			syncCells,
			clearRow,
			paintState,
			fillCell,
			putCell,
			pos,
			unobserve: (r: Element) => rows.unobserve(r)
		}) as unknown as GridKernel<T>
	);
	// Before the first paint: a module reads `host.grid` while the grid draws its first cells.
	const api = {
		root,
		get columns() {
			return cols0;
		},
		get visibleColumns() {
			return cols as ColumnDef<T>[];
		},
		/** The visible columns in their order, with the width that each one has now and its place, in pixels. */
		get columnLayout(): ColumnBox[] {
			return cols.map((c) => ({ id: c.id, x: c.x, width: c.w, pin: c.pin }));
		},
		get options() {
			return o;
		},
		get count() {
			return count;
		},
		get sourceLength() {
			return src.length;
		},
		get sort() {
			return sort;
		},
		get selection() {
			return selection();
		},
		/** The selected rows, in the order of the data. A row that did not load is not in the list. */
		get selectedRows() {
			const list: T[] = [];
			for (const i of sel) {
				const row = src.row(i);
				if (row !== undefined) list.push(row);
			}
			return list;
		},
		get hiddenColumns() {
			return [...hidden];
		},
		get columnWidths() {
			return pixels();
		},
		get range() {
			return [
				posAt(root.scrollTop + shift),
				Math.min(count, posAt(root.scrollTop + shift + viewH()) + 1)
			] as [number, number];
		},
		get active() {
			return act.r < 0
				? { header: true as const, column: cols[act.c]?.id }
				: {
						header: false as const,
						row: act.r,
						key: keyOf(at(act.r)),
						column: act.c < 0 ? undefined : cols[act.c]?.id
					};
		},
		rowAt: (p: number) => src.row(at(p)),
		keyAt: (p: number) => keyOf(at(p)),
		indexOfKey: posOf,
		rowByKey(k: Key) {
			const i = indexOf(k);
			return i < 0 ? undefined : src.row(i);
		},
		/** Puts the focus on the row with this key. Returns false when the grid does not show that row. */
		focusRow(k: Key, column?: string) {
			const p = open(indexOf(k));
			if (p >= 0) api.focus(p, column);
			return p >= 0;
		},
		/**
		 * The part of the grid that holds a node or the target of an event, with its data. For code that is
		 * not in the events of the grid, for example a shortcut of the window.
		 */
		locate(from: EventTarget | Event | null | undefined): GridHit<T> | undefined {
			const t =
				!from || 'nodeType' in from
					? from
					: ((from as Event).composedPath?.()[0] ?? (from as Event).target);
			const p = partsOf((t ?? null) as Node | null)[0];
			if (!p) return;
			const part = p.on.slice(0, -6),
				data = p.data() as any;
			if (part === 'row') {
				const selected = sel.has(at(p.index));
				return { part, row: data, key: p.key, index: p.index, selected };
			}
			return { part, ...data, ...(part === 'section' && { index: p.index }) };
		},
		valueAt: (p: number, c: ColumnDef<T>) => val(at(p), c),
		textAt: (p: number, c: ColumnDef<T>) => text(at(p), c),
		isSectionAt: (p: number) => isSec(at(p)),
		isDisabledAt: (p: number) => isDis(at(p)),
		isSelectedAt: (p: number) => sel.has(at(p)),
		isSelectableAt: (p: number) => canSelect(at(p)),
		focus: (p: number, column?: string) =>
			focusAt(
				p,
				column === undefined
					? o.keyboardNavigation === 'row' && p >= 0
						? -1 // the row has the focus
						: Math.max(0, act.c)
					: Math.max(
							0,
							cols.findIndex((c) => c.id === column)
						)
			),
		scrollToRow(k: Key) {
			const p = open(indexOf(k));
			if (p < 0) return false;
			scrollTo(p);
			render();
			return true;
		},
		scrollToIndex(p: number) {
			scrollTo(p);
			render();
		},
		setSort,
		toggleSort: (c: string) => {
			if (cols0.find((x) => x.id === c)?.sortable) toggleSort(c);
		},
		selectAll,
		clearSelection: clear,
		setFilter(f: ((row: T, index: number) => boolean) | null) {
			filter = f;
			recompute(true);
			root.scrollTop = 0;
			shift = 0;
			all();
		},
		setSelectedKeys(keys: Iterable<Key>, silent = true) {
			const x = new Set<Key>(),
				b = keyBits(keys, x) ?? bits();
			commit(
				b,
				anchor >= 0 && b.has(anchor) ? anchor : ([...take(b, 1)][0] ?? -1),
				true,
				silent,
				x
			);
		},
		/** Finds a text in all the rows. The search of the browser sees only the rows in the DOM. */
		find(q: string, from = act.r + 1, focus = true) {
			const n = q.toLocaleLowerCase();
			if (!n) return null;
			// The search also reads the items in closed groups and in other pages.
			const list = items,
				len = list ? list.length : src.length;
			if (from > 0 && from < count) {
				const i = at(from);
				from = Math.max(0, list ? list.indexOf(i) : i);
			}
			for (let k = 0; k < len; k++) {
				const q2 = (from + k) % len,
					i = list ? list[q2] : q2;
				if (isSec(i)) continue;
				for (let c = 0; c < cols.length; c++)
					if (cols[c].kind !== 'selection' && text(i, cols[c]).toLocaleLowerCase().includes(n)) {
						const p = open(i);
						if (focus) focusAt(p, o.keyboardNavigation === 'grid' ? c : -1);
						else {
							scrollTo(p, c);
							render();
						}
						say(o.messages.found(q, p, num(p + 1)));
						return { row: p, key: src.key(i), column: cols[c].id };
					}
			}
			say(o.messages.found(q, -1));
			return null;
		},
		setHiddenColumns(ids: Iterable<string>, silent = false) {
			const f = act.c >= 0 ? cols[act.c]?.id : undefined,
				had = focused();
			hidden = new Set(ids);
			// A row over all the columns keeps its one cell: the layout reads it.
			for (const r of [...extras, ...rs]) if (!r._sec) clearRow(r);
			clearRow(hr);
			frows.forEach(clearRow);
			layout();
			if (f) {
				const k = cols.findIndex((c) => c.id === f);
				act.c = k >= 0 ? k : Math.max(0, Math.min(act.c, cols.length - 1));
			}
			all(had);
			if (!silent) o.onHiddenColumnsChange?.([...hidden]);
		},
		setColumnWidth: setWidth,
		autoSizeColumn: autoWidth,
		setColumnWidths(w: Iterable<readonly [string, Width]>) {
			widths = new Map(w);
			layout();
			render(true);
			heads();
		},
		/** Calls the function when the scroll stops. */
		set onIdle(f: (() => void) | undefined) {
			idled = f;
		},
		pressRow: (k: Key) => {
			const i = indexOf(k);
			if (i >= 0) action(i);
			return i >= 0;
		},
		announce: say,
		/** The edits, in a grid with the `editing` option. */
		edit: edit?.api.edit,
		/** The cell ranges, in a grid with the `ranges` option. */
		ranges: range?.api.ranges,
		/**
		 * Runs `read` with all the items in the view, also the ones in closed groups. With `unsorted` they
		 * are in the order of the data.
		 */
		withAllRows<V>(read: () => V, unsorted?: boolean): V {
			if (!more && !unsorted) return read();
			const v = view,
				n = count;
			if (more) view = items;
			if (unsorted) view = view && view.slice().sort();
			count = view ? view.length : src.length;
			try {
				return read();
			} finally {
				view = v;
				count = n;
			}
		},
		/** Paints the mounted rows again, after a change that the application made in place. */
		refresh() {
			repaint();
		},
		/** Reads the mounted rows again, and draws only what is different. */
		reread() {
			reading = true;
			try {
				repaint();
			} finally {
				reading = false;
			}
		},
		setData(d: readonly T[] | Source<T>) {
			o.data = d; // `update` loads `o.data` again
			load(d);
			const y = root.scrollTop;
			all();
			if (root.scrollTop !== y) render();
		},
		/**
		 * Applies the options that you pass. The rows are read again only for `data`, `getKey`, `isSection`,
		 * `isRowDisabled`, `disabledKeys` and `rowHeight`. Thus pass only the options that changed.
		 */
		update(n: Partial<GridOptions<T>>) {
			const p = o,
				had = focused();
			o = complete({ ...o, ...n });
			if (o.keyboardNavigation !== p.keyboardNavigation) {
				// A row over all the columns keeps its one cell: the layout reads it.
				for (const r of rs) if (!r._sec) clearRow(r);
				ra = -1;
				if (o.keyboardNavigation === 'row' && act.r >= 0) act.c = -1;
				if (o.keyboardNavigation === 'none' && act.r >= 0) {
					act.r = -1;
					act.c = Math.max(0, act.c);
				}
			}
			if (o.rowHeight !== p.rowHeight) {
				// A row keeps no height of the other way to give it.
				dropSpare();
				for (const r of rs) r.style.height = r.style.minHeight = '';
			}
			const by = sortedBy(),
				remade = more?.update(n),
				again = addons.filter((p) => p.update?.(n)).length;
			if (remade) {
				// The rows have indexes of the old list. They go away, and new ones come.
				for (const r of rs) {
					clearRow(r);
					r.remove();
				}
				rs = [];
				ra = rb = -1;
				clearRow(hr);
			}
			const was = n.columns && n.columns !== p.columns ? cols : undefined;
			if (was) {
				cols0 = defined();
				if (more) {
					for (const r of rs) if (!r._sec) clearRow(r);
					clearRow(hr);
				}
			}
			const has = (...keys: (keyof GridOptions<T>)[]) => keys.some((k) => k in n);
			if (
				remade === 'load' ||
				(n.data && n.data !== p.data) ||
				has('getKey', 'isSection', 'isRowDisabled', 'disabledKeys', 'rowHeight')
			)
				load(o.data);
			else if (
				again ||
				remade ||
				has('manualSort', 'locale', 'sectionHeight', 'estimatedRowHeight') ||
				sortedBy().some((v, k) => v !== by[k]) ||
				sortedBy().length !== by.length
			)
				// Only the order or the positions of the rows can change.
				recompute();
			chrome();
			layout();
			if (was && !more) keepCells(was);
			if (has('selectionMode')) commit(sel.clone(), anchor, true);
			if (o.keyboardNavigation === 'row' && act.r >= 0) act.c = -1;
			all(had);
		},
		destroy() {
			clearTimeout(restT);
			tell('destroy');
			edit?.destroy();
			range?.destroy();
			grown?.destroy();
			extras.forEach(clearRow);
			dropSpare();
			(more?.pool?.rest as RowEl[] | undefined)?.forEach(clearRow);
			ac.abort();
			ro.disconnect();
			rp.disconnect();
			rows.disconnect();
			cancelAnimationFrame(pend);
			cancelAnimationFrame(heir);
			clearTimeout(hoverT);
			clearTimeout(idle);
			clearTimeout(quietT);
			rs.forEach(clearRow);
			clearRow(hr);
			// Last: what goes away above can ask for it.
			clearTimeout(restT);
			clearTimeout(liftT);
			host.replaceChildren();
		}
	};
	load(o.data);
	chrome();
	measure();
	metrics();
	layout();
	{
		const b = keyBits(o.selectedKeys, off);
		if (b) sel = b;
		if (o.selectionMode === 'single' && nSel() > 1) {
			const f = [...take(sel, 1)][0];
			sel = bits();
			if (f >= 0) {
				sel.set(f);
				off = new Set();
			} else off = new Set([...off].slice(0, 1));
		}
		if (o.selectionMode === 'none') {
			sel = bits();
			off = new Set();
		}
	}
	ready = true;
	all();
	const ro = new ResizeObserver(() => {
		// A grid that was made off the page gets its styles when it arrives.
		adoptStyles();
		const w = W;
		if (unsure && root.getClientRects().length) {
			unsure = false;
			root.style.height = '';
			o.fit = noHeight();
			if (o.fit) sizes();
		}
		measure();
		if (!W || !H) return;
		layout();
		if (w !== W) heads();
		sizes();
		render(true);
	});
	ro.observe(root);
	// The font or its size changed, for example a web font that loaded: measure again.
	let seen = false;
	const rp = new ResizeObserver(() => {
		if (!seen) {
			seen = true;
			return;
		}
		metrics();
		for (const r of rs) if (!r._sec) for (const d of r._cs) if (d._t) clip(d);
	});
	rp.observe(probe);

	// The module of rows gives `expansion` and `details`, and each add-on its own member.
	for (const p of addons) Object.assign(api, p.api);
	return Object.assign(api, grown?.api);
}
