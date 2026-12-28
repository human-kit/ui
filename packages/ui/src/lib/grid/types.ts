/**
 * The types of `<Grid>`. They get each name and each value from `items` and from `columns`, so the code of the
 * application needs no annotation.
 *
 * TypeScript reads the type of one element of `columns` (`E`). The constraint of `E` (`AnyColumn`) gives the
 * types of the functions of each column. Then the ids and the types of the values come from `E`.
 *
 * One rule keeps the two row types of a list with sections: the columns of a field use only the type of the
 * items (`A`). A column type of a field that uses the section type (`S`) makes TypeScript set `S` before it
 * reads `isSection`.
 */
import type { RowMove } from './row-drag/group.js';
import type { CellTooltipCtx } from './tooltip/index.js';
import type { CellNote } from './notes/index.js';
import type { Component, Snippet } from 'svelte';
import type { HandleRef, ModuleFor } from './handle.svelte.js';
import type { AgentOptions } from './agent.js';
import type {
	AggregateCtx,
	DetailCtx,
	Expansion,
	GroupCtx,
	GroupInfo,
	CellCtx,
	CellEvents,
	CheckboxCtx,
	ColumnDef,
	Direction,
	EditCtx,
	EditMode,
	FooterEvents,
	GridEditMessages,
	CellRange,
	GridRangeMessages,
	RangeCopyOptions,
	GridOptions,
	GridPlugin,
	HeaderCtx,
	HeaderEvents,
	Key,
	Messages,
	Renderer,
	RowEvents,
	SectionCtx,
	SectionEvents,
	Selection,
	SortDescriptor,
	Source,
	Width
} from './core.js';
import type { Edit, EditOption, EditRequest, StandardSchema } from './data/edit.js';
import type { RangeSummary } from './data/range.js';
import type { AggregateFor } from './data/aggregate.js';
import type { FilterCondition, FilterModel } from './data/filter.js';
import type { GridFilterMessages } from './filter/messages.js';
import type { GridSortMessages } from './sort/index.js';
import type { GridMenuItem, GridMenuMessages } from './menu/index.js';
import type { Scalar } from './data/types.js';
import type { SpreadContext } from './group-edit/index.js';
import type { GridGroupEditMessages } from './group-edit/messages.js';
import type { GridFindMessages } from './find/messages.js';
import type { GridRenameMessages } from './rename/messages.js';
import type { GridDuplicateMessages } from './duplicate/messages.js';
import type { GridCalculatedMessages } from './calculated/messages.js';
import type { GridShowValuesMessages } from './show-as/messages.js';
import type {
	CalculatedColumn,
	CalculatedId,
	ColumnCopy,
	ColumnNames,
	CopyId,
	ShowValuesAs,
	ShownValues,
	SpreadMode
} from './user-columns.js';
import type { GridExportDefaults } from './export/index.js';
import type { PivotDrill } from './pivot/index.js';
import type { GridPivotMessages } from './pivot/messages.js';
import type { ChartModel } from './chart/model.js';
import type { GridChartMessages } from './chart/messages.js';
import type { PivotModel } from './pivot/model.js';

/** The names of the fields of a row. For a union of rows, the names of each member. */
export type Field<A> = A extends unknown ? Extract<keyof A, string> : never;
/** The value of a field, from each member of a union that has it. */
export type FieldValue<A, K> = A extends unknown ? (K extends keyof A ? A[K] : never) : never;
/** The members of a union of rows that have a field. */
type RowsWith<A, K> = A extends unknown ? (K extends keyof A ? A : never) : never;
/** The rows that are not section rows. */
export type BodyRow<A, S> = [S] extends [never]
	? A
	: [Exclude<A, S>] extends [never]
		? A
		: Exclude<A, S>;
/** The section rows. Without a type guard in `isSection`, each row can be one. */
export type SectionRow<A, S> = [S] extends [never] ? A : S;
/** An id that is a literal must be an id of a column. A variable of type `string` stays correct. */
type Checked<D extends string, I> = string extends D ? D : D extends I ? D : I;

/** What each kind of column has. `R` is the row that the column can get. */
type Shape<R> = Pick<
	ColumnDef<R>,
	| 'header'
	| 'textValue'
	| 'align'
	| 'rowHeader'
	| 'sortable'
	| 'resizable'
	| 'movable'
	| 'rename'
	| 'duplicate'
	| 'importNames'
	| 'width'
	| 'defaultWidth'
	| 'minWidth'
	| 'maxWidth'
	| 'pin'
	| 'class'
	| 'headerClass'
	| 'cellType'
	| 'kind'
	| 'interactive'
	| 'description'
	| 'agent'
	| 'menu'
	| 'headerAttributes'
	| 'resizeStep'
	| 'resizeShiftStep'
> & {
	colSpan?: (row: R) => number;
	/**
	 * For a grid with `rowSpanning`. `true`: one cell covers the rows next to each other with the same value. A
	 * function gets a row and the row before it, and `true` joins them.
	 */
	rowSpan?: true | ((row: R, previous: R) => boolean);
	/** For a grid with `tooltips`: the text of the tooltip of a cell. */
	tooltip?: (row: R) => string | undefined;
	/** For a grid with `cellFlash`: `false` for no mark, `'arrow'` for an arrow of a number. */
	flash?: boolean | 'arrow';
	sortValue?: (row: R) => unknown;
	/** Content of the header. In a sortable column it is inside the sort button. */
	renderHeader?: Snippet<[HeaderCtx<R>]>;
	/** A renderer with no component for the header, as `cell` is for the body. */
	headerCell?: Renderer<HeaderCtx<R>>;
};
/** The kinds of filter that a value of type `V` accepts. */
type FilterKind<V> = unknown extends V
	? 'text' | 'number' | 'bigint' | 'date' | 'boolean' | 'set'
	: [V] extends [never]
		? never
		: [V] extends [string]
			? 'text' | 'date' | 'set'
			: [V] extends [number]
				? 'number' | 'set'
				: [V] extends [bigint]
					? 'bigint' | 'set'
					: [V] extends [boolean]
						? 'boolean' | 'set'
						: [V] extends [Date]
							? 'date' | 'set'
							: 'set';
type FilterOperator<V> = unknown extends V ? string : FilterCondition<{ value: V }>['op'];
/**
 * `filter` of a column with values of type `V`: `false` for no filter, its kind, or the kind with its list
 * of values and its operators. It needs `filtering`.
 */
type ColumnFilter<V> =
	| boolean
	| FilterKind<V>
	| {
			type?: FilterKind<V>;
			values?: readonly V[];
			/**
			 * For the list of values: the way to each value, such as `['Europe', 'Spain']`. The list then is a
			 * tree. Set `type: 'set'` with it.
			 */
			path?: (value: V) => readonly string[];
			/**
			 * Whether a value that comes into the data later passes a filter of the list. Without it, a filter
			 * that the user made by unchecking values shows it, and one made by checking values does not.
			 */
			newValues?: 'show' | 'hide';
			operators?: readonly FilterOperator<V>[];
	  };
// A method type, so that a function of one type of value also is a function of `never` or `unknown`.
type CustomTotal<V, R> = { total(values: V[], rows: R[]): unknown }['total'];
/** `aggregate`: a name that the type of the value accepts, or a function of the values and rows of a group. */
type Total<R, V> = AggregateFor<NonNullable<V>> | CustomTotal<NonNullable<V>, R>;
type Grouped = {
	/** `false` keeps the column out of the group panel. A column with `aggregate` is out unless `true`. */
	groupable?: boolean;
};
type Content<R, V> = {
	format?: (value: V, row: R) => string;
	/**
	 * A renderer with no component, such as `sparklineCell` from `@human-kit/ui/chart/sparkline`. It builds the
	 * content of a cell once, and then gets `update`. It costs less than a snippet.
	 */
	cell?: Renderer<CellCtx<R, V>>;
	/** Content of the body cells. The grid mounts it one time in each recycled cell and then changes its argument. */
	renderCell?: Snippet<[CellCtx<R, V>]>;
	/** The same as `renderCell`, with a component that gets the context as its props. */
	cellComponent?: Component<CellCtx<R, V>>;
};
type Verdict = string | boolean | null | undefined | void;
/** An edit whose editor is the snippet `edit_<id>`, for a value that no editor of the grid can give. */
type CustomEdit<R, V> = {
	type: 'custom';
	when?: (row: R) => boolean;
	validate?: ((value: V, row: R) => Verdict | Promise<Verdict>) | StandardSchema<unknown, V>;
	required?: boolean;
};
/** A field of text also accepts `multiline`, for a long text. */
type Multiline<O, V> = [string] extends [NonNullable<V>]
	? Extract<O, boolean> | (Exclude<O, boolean> & { multiline?: boolean })
	: O;
/** The `edit` option of the column of a field. */
type ColumnEdit<R, K> =
	Multiline<EditOption<R, K & Field<R>>, FieldValue<R, K>> | CustomEdit<R, FieldValue<R, K>>;
/**
 * The options of a column of values of type `V` that need numbers. `groupEdit` is for a grid with
 * `groupEditing`, and `showAs` for one with `showingValues`.
 */
type Measures<R, V> = [NonNullable<V>] extends [number | bigint]
	? {
			/**
			 * The user can change the total of a group. The new total goes to the rows of the group: in
			 * proportion, in equal parts, or as your function tells. It needs `edit`.
			 */
			groupEdit?: SpreadMode | 'rename' | ((context: SpreadContext<R>) => readonly number[]);
			/** How the values show. `false` keeps the choice out of the menu. */
			showAs?: ShowValuesAs | false;
		}
	: {
			/**
			 * For a column that makes groups: the user writes a new value in the row of a group, and its
			 * rows get it. It needs `edit`.
			 */
			groupEdit?: 'rename';
			showAs?: false;
		};

/** `accessorKey` names a field of the rows. It is the id of the column when there is no `id`. */
type KeyColumn<A, K extends Field<A>, C extends string> = Shape<RowsWith<A, K>> &
	Grouped &
	Measures<RowsWith<A, K>, FieldValue<A, K>> &
	Content<RowsWith<A, K>, FieldValue<A, K>> & {
		accessorKey: K;
		id?: C;
		accessor?: never;
		/** Lets the user change the value. It needs the `editing` prop of the grid. */
		edit?: ColumnEdit<RowsWith<A, K>, K>;
		filter?: ColumnFilter<NonNullable<FieldValue<A, K>>>;
		/** The total of each group. It needs `grouping` or `tree`. */
		aggregate?: Total<RowsWith<A, K>, FieldValue<A, K>>;
	};
/** An `id` that is the name of a field shows that field. */
type FieldIdColumn<A, K extends Field<A>> = Shape<RowsWith<A, K>> &
	Grouped &
	Measures<RowsWith<A, K>, FieldValue<A, K>> &
	Content<RowsWith<A, K>, FieldValue<A, K>> & {
		id: K;
		accessorKey?: never;
		accessor?: never;
		edit?: ColumnEdit<RowsWith<A, K>, K>;
		filter?: ColumnFilter<NonNullable<FieldValue<A, K>>>;
		aggregate?: Total<RowsWith<A, K>, FieldValue<A, K>>;
	};
/** A value that `accessor` calculates. */
type ComputedColumn<R, C extends string> = Shape<R> &
	Grouped &
	Content<R, unknown> & {
		id: C;
		accessor: (row: R) => unknown;
		accessorKey?: never;
		edit?: never;
		filter?: ColumnFilter<unknown>;
		/** `ColumnList` checks a name against the result of `accessor`. */
		aggregate?: AggregateFor<number> | CustomTotal<unknown, R>;
		/** How the values show, for a column of numbers. It needs `showingValues`. */
		showAs?: ShowValuesAs | false;
		groupEdit?: never;
	};
/** A column without a value, for example the selection or the buttons of a row. */
type PlainColumn<R, C extends string> = Shape<R> &
	Omit<Content<R, undefined>, 'format'> & {
		id: C;
		accessorKey?: never;
		accessor?: never;
		format?: never;
		edit?: never;
		/** A column without a value can have your own filter: the snippet `filter_<id>`. */
		filter?: boolean;
		aggregate?: never;
		groupable?: never;
		showAs?: false;
		groupEdit?: never;
	};

/** A column as the grid reads it from the markup or from `defineColumns`. */
type ColumnShape<A, C extends string, R> =
	| { [K in Field<A>]: KeyColumn<A, K, C> | FieldIdColumn<A, K> }[Field<A>]
	| ComputedColumn<R, C>
	| PlainColumn<R, C>;
// Marks a column of an annotated array. Its type does not tell its id or the type of its value.
declare const annotated: unique symbol;
/**
 * One column, for an annotation. `A` is the type of the items, `C` the ids that are not fields, and `R` the type
 * of the body rows. An annotation removes the exact ids, so the values of these columns are `unknown`. To keep
 * them, use `defineColumns`.
 */
export type GridColumn<A, C extends string = string, R = A> = ColumnShape<A, C, R> & {
	[annotated]?: never;
};

// The type of an `id` in the contextual type. The `''` makes TypeScript keep the literal that you write.
type AnyId = '' | (string & {});
/** The constraint of the type of one entry of `columns`. `R` is the type of the body rows. */
export type AnyColumn<A, R = A> = ColumnShape<A, AnyId, R>;

type OwnId<E> = 'id' extends keyof E ? E['id' & keyof E] : undefined;
type OwnKey<E> = E extends { accessorKey: infer K extends string } ? K : never;
/** The id of a column: `id`, or `accessorKey` when there is no `id`. */
type IdOf<E> = E extends unknown
	? typeof annotated extends keyof E
		? string
		: Exclude<OwnId<E>, undefined> | (undefined extends OwnId<E> ? OwnKey<E> : never)
	: never;
/** `true` for a column with an id that is only `string`: an annotated column, or an id from a variable. */
type Open<E> = E extends unknown ? (string extends IdOf<E> ? true : never) : never;
type IsOpen<E> = [Open<E>] extends [never] ? false : true;
/** The ids that the columns give as literals. */
type KnownId<E> = E extends unknown ? (string extends IdOf<E> ? never : IdOf<E> & string) : never;
/** The value of one column: the result of `accessor`, or the field of `accessorKey` or of `id`. */
type ValueOf<A, E, I> = E extends { accessor: (row: never) => infer V }
	? V
	: E extends { accessorKey: infer K }
		? FieldValue<A, K>
		: I extends Field<A>
			? FieldValue<A, I>
			: unknown;
/** The value of the column `I`. */
type ValueById<A, E, I> = E extends unknown
	? string extends IdOf<E>
		? never
		: I extends IdOf<E>
			? ValueOf<A, E, I>
			: never
	: never;
// TypeScript infers the columns, so it does not report a property that no column has, for example a typo.
type ColumnProperty =
	| keyof Shape<unknown>
	| keyof Content<unknown, unknown>
	| 'id'
	| 'accessorKey'
	| 'accessor'
	| 'edit'
	| 'filter'
	| 'aggregate'
	| 'groupable'
	| 'showAs'
	| 'groupEdit';
type OtherProperty<E> = E extends unknown ? Exclude<keyof E, ColumnProperty> : never;
/**
 * `'aggregate'` when a computed column has a total that its values do not accept, such as a sum of texts. A
 * type with many names is an annotated column, which this check leaves out.
 */
type BadTotal<E> = E extends { accessor: (row: never) => infer V; aggregate: infer F }
	? 'count' | 'sum' extends Extract<F, string>
		? never
		: [Extract<F, string>] extends [AggregateFor<NonNullable<V>>]
			? never
			: 'aggregate'
	: never;
export type ColumnList<E> = readonly E[] &
	readonly Partial<Record<OtherProperty<E> | BadTotal<E>, never>>[];

/** The ids of the columns: the fields of the rows, and the ids that the columns add. */
export type ColumnId<A, E = never> = Field<A> | (IsOpen<E> extends true ? string : KnownId<E>);

/** The context of a body cell. A check of `id` gives the type of `value`. */
export type AnyCell<T, E = never> =
	| { [I in KnownId<E>]: CellCtx<T, ValueById<T, E, I>, I> }[KnownId<E>]
	| (IsOpen<E> extends true ? CellCtx<T, unknown, string> : never);

/** The fields whose values can make groups. */
type ScalarField<A> = {
	[K in Field<A>]: [NonNullable<FieldValue<A, K>>] extends [Scalar] ? K : never;
}[Field<A>];
type ScalarId<A, E> = E extends unknown
	? string extends IdOf<E>
		? never
		: [NonNullable<ValueOf<A, E, IdOf<E>>>] extends [Scalar]
			? IdOf<E> & string
			: never
	: never;
/** The ids that `groupBy` takes: the fields with simple values, and the columns with simple values. */
export type GroupId<A, E = never> =
	ScalarField<A> | (IsOpen<E> extends true ? string : ScalarId<A, E>);
type GroupValue<A, E, I> = [ValueById<A, E, I>] extends [never]
	? FieldValue<A, I>
	: ValueById<A, E, I>;
/** A group of rows. A check of `field` gives the type of `value`. A `null` is the group of empty values. */
export type RowGroup<A, E = never> = {
	[I in GroupId<A, E>]: GroupInfo<I> & {
		field: I;
		value: NonNullable<GroupValue<A, E, I>> | null;
	};
}[GroupId<A, E>];

type TotalValue<A, E, I> = E extends unknown
	? string extends IdOf<E>
		? never
		: I extends IdOf<E>
			? 'aggregate' extends keyof E
				? Result<Exclude<E['aggregate' & keyof E], undefined>, NonNullable<ValueOf<A, E, I>>>
				: never
			: never
	: never;
type Result<F, V> = F extends 'count'
	? number
	: F extends 'avg'
		? number | null
		: F extends 'sum'
			? [V] extends [bigint]
				? bigint
				: number
			: F extends (...args: never[]) => infer O
				? O | null
				: V | null;
/** The ids of the columns that have `aggregate`. */
type TotalId<E> = E extends unknown
	? 'aggregate' extends keyof E
		? string extends IdOf<E>
			? never
			: IdOf<E> & string
		: never
	: never;
type TotalSnippets<A, T, E> = {
	[Name in `aggregate_${TotalId<E>}`]?: Snippet<
		[Name extends `aggregate_${infer I}` ? AggregateCtx<T, TotalValue<A, E, I>> : never]
	>;
} & {
	[Name in `aggregate_${OpenName<E>}`]?: `aggregate_${string}` extends Name
		? Loose<AggregateCtx<T, never>>
		: Name extends `aggregate_${KnownId<E>}`
			? unknown
			: Loose<AggregateCtx<T, unknown>>;
};
/** The fields that can hold the id of a parent row. */
type KeyField<A> = {
	[K in Field<A>]: [NonNullable<FieldValue<A, K>>] extends [Key] ? K : never;
}[Field<A>];

/** Groups, trees and details. `T` is the type of the body rows, `I` the column ids and `G` the group ids. */
type Hierarchy<A, E, T, I extends string, G extends string, P> = {
	/** Row groups. Pass `grouping` from `@human-kit/ui/grid/group`. */
	grouping?: Module<P, 'grouping', A>;
	/** Tree data. Pass `tree` from `@human-kit/ui/grid/tree`. */
	tree?: Module<P, 'tree', A>;
	/** Content below a row. Pass `detail` from `@human-kit/ui/grid/detail`. */
	detail?: Module<P, 'detail', A>;
	/** The columns of the row groups, the first level first. You can bind it: see `groupsFor`. */
	groupBy?: readonly NoInfer<G>[];
	defaultGroupBy?: readonly NoInfer<G>[];
	onGroupByChange?: (ids: NoInfer<G>[]) => void;
	/** The order of the groups of one parent. */
	groupSort?: 'ascending' | 'descending' | ((a: RowGroup<A, E>, b: RowGroup<A, E>) => number);
	/**
	 * The values that always have a group, also when no row has them. It is for the first level. Without
	 * `groupSort`, the groups are in the order of the list, and the groups of other values come after.
	 */
	groupValues?: {
		readonly [I in ScalarField<A>]?: readonly NonNullable<GroupValue<A, E, I>>[];
	} & {
		// With the id of a column from a variable, the ids are not known.
		readonly [I in NoInfer<Exclude<G, ScalarField<A>>>]?: string extends I
			? readonly Scalar[]
			: readonly NonNullable<GroupValue<A, E, I>>[];
	};
	/** The content of the name of a group. */
	group?: Snippet<[GroupCtx<RowGroup<A, E>>]>;
	/** Which groups and tree rows are open. You can bind it: see `expansionFor`. */
	expanded?: Expansion;
	defaultExpanded?: Expansion;
	/** The rows inside a tree row. */
	getChildren?: (row: T) => readonly NoInfer<A>[] | null | undefined;
	/** The names from the root to a row, for a tree from a list of paths. */
	getPath?: (row: T) => readonly string[];
	/** The field with the id of the parent row, for a tree from a flat list. */
	parentKey?: KeyField<A>;
	/** A row with rows that `loadChildren` gives. */
	hasChildren?: (row: T) => boolean;
	loadChildren?: (row: T) => PromiseLike<readonly NoInfer<A>[]>;
	/** The column with the expander of a tree or of the details. */
	treeColumn?: NoInfer<I>;
	/** The content of the detail of a row. */
	rowDetail?: Snippet<[DetailCtx<T>]>;
	/** The rows that have a detail. The default is all rows. */
	hasDetail?: (row: T) => boolean;
	/** The keys of the rows with an open detail. You can bind it: see `keySet`. */
	detailKeys?: Iterable<Key>;
	defaultDetailKeys?: Iterable<Key>;
	onDetailKeysChange?: (keys: Selection) => void;
};

/** One row of the foot: a text or a snippet for each column id. */
export type GridFooterRow<T = unknown, I extends string = string> = {
	[Id in I]?: string | Snippet<[{ column: ColumnDef<T>; id: Id }]>;
};

// The mapped types of each name have no `as` clause. With one, the snippets inside `<Grid>` lose their types.
//
// When an id is only `string` (`IsOpen`), each other name is also correct. A second mapped type has these names.
// Its template is for two cases, and `Loose` is a method type, so its parameter is bivariant:
// - The index signature, for all the names. `never` makes it accept a snippet with each type of its own.
// - The contextual type of one name. For a name that is known, it gives `unknown`, which changes nothing.
//   For each other name, the value of the column is `unknown`.
type Loose<P> = { snippet(...args: Parameters<Snippet<[P]>>): ReturnType<Snippet<[P]>> }['snippet'];
type OpenName<E> = IsOpen<E> extends true ? string : never;
type CellSnippets<A, T, E> = {
	[Name in `cell_${KnownId<E>}`]?: Snippet<
		[Name extends `cell_${infer I}` ? CellCtx<T, ValueById<A, E, I>, I> : never]
	>;
} & {
	[Name in `cell_${OpenName<E>}`]?: `cell_${string}` extends Name
		? Loose<CellCtx<T, never, never>>
		: Name extends `cell_${KnownId<E>}`
			? unknown
			: Loose<CellCtx<T, unknown, string>>;
};
type HeaderSnippets<T, E> = {
	[Name in `header_${KnownId<E>}`]?: Snippet<
		[Name extends `header_${infer I}` ? HeaderCtx<T, I> : never]
	>;
} & {
	[Name in `header_${OpenName<E>}`]?: `header_${string}` extends Name
		? Loose<HeaderCtx<T, never>>
		: Name extends `header_${KnownId<E>}`
			? unknown
			: Loose<HeaderCtx<T, string>>;
};

/** The ids of the computed columns. */
type ComputedId<E> = E extends { accessor: (row: never) => unknown }
	? string extends IdOf<E>
		? never
		: IdOf<E> & string
	: never;
/** A row as the filter sees it: its fields, and one field for each computed column. */
export type FilterRow<A, E, T = A> = [ComputedId<E>] extends [never]
	? T
	: T extends unknown
		? Omit<T, ComputedId<E>> & { [I in ComputedId<E>]: ValueById<A, E, I> }
		: never;

type Unfielded<C> = C extends unknown ? Omit<C, 'field'> : never;
/** The filter of one column: a condition without its field, or a group of them. */
export type FilterPart<V> =
	NonNullable<unknown> extends V
		? { op: string; value?: unknown } | { and: FilterPart<V>[] } | { or: FilterPart<V>[] }
		: | Unfielded<FilterCondition<{ value: V }>>
			| { and: readonly FilterPart<V>[] }
			| { or: readonly FilterPart<V>[] };
/** What your own filter gets. `set` changes the filter of the column, and `undefined` removes it. */
export type FilterCtx<T, V = unknown, I extends string = string> = {
	/** The id of the column. */
	id: I;
	column: ColumnDef<T>;
	value: FilterPart<V> | undefined;
	set(part: FilterPart<V> | undefined): void;
	close(): void;
};
type FilterSnippets<A, T, E> = {
	[Name in `filter_${KnownId<E>}`]?: Snippet<
		[Name extends `filter_${infer I}` ? FilterCtx<T, NonNullable<ValueById<A, E, I>>, I> : never]
	>;
} & {
	[Name in `filter_${OpenName<E>}`]?: `filter_${string}` extends Name
		? // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the index signature accepts a snippet of each type
			Loose<FilterCtx<T, any, any>>
		: Name extends `filter_${KnownId<E>}`
			? unknown
			: Loose<FilterCtx<T, unknown, string>>;
};

/** The sort by many columns. `I` are the column ids. */
type Sorting<A, I extends string, D extends string, P> = {
	/** A sort by many columns. Pass `multiSort` from `@human-kit/ui/grid/sort`. */
	sorting?: Module<P, 'sorting', A>;
	/** The keys of the sort, the first one first. You can bind it: see `sortsFor`. */
	sortDescriptors?: SortDescriptor<I>[];
	defaultSortDescriptors?: { column: Checked<D, I>; direction: Direction }[];
	onSortDescriptorsChange?: (descriptors: SortDescriptor<I>[]) => void;
	sortMessages?: Partial<GridSortMessages>;
};

/** The side of each pinned column. `null` removes the pin that the column has. */
export type GridColumnPins<I extends string = string> = Partial<Record<I, 'left' | 'right' | null>>;

/** Menus, and the order and the pins of the columns. */
type Menus<A, E, T, I extends string, G extends string, P> = {
	/** A menu in each header, a menu for the cells and a column chooser. Pass `menus` from `.../grid/menu`. */
	menus?: Module<P, 'menus', A>;
	/**
	 * The user moves columns: a drag of a header, or `Ctrl`/`Cmd`+`Shift`+arrows on it. Pass `columnMoving`
	 * from `.../grid/column-move`. The column option `movable: false` keeps a column in its place.
	 */
	columnMoving?: Module<P, 'columnMoving', A>;
	/** Rows that stay at the top or at the bottom. Pass `rowPinning` from `.../grid/pin-rows`. */
	rowPinning?: Module<P, 'rowPinning', A>;
	pinnedTopRows?: readonly NoInfer<A>[];
	pinnedBottomRows?: readonly NoInfer<A>[];
	/** Pages of rows. Pass `pagination` from `.../grid/pagination`, and add `GridPagination` for the controls. */
	pagination?: Module<P, 'pagination', A>;
	/** The page that shows, from 1. You can bind it. */
	page?: number;
	defaultPage?: number;
	onPageChange?: (page: number) => void;
	/** The rows on each page. `'auto'` fits them to the height of the grid. Default 50. */
	pageSize?: number | 'auto';
	defaultPageSize?: number | 'auto';
	onPageSizeChange?: (size: number | 'auto') => void;
	/** For pages from a server: the rows of all the pages. `items` is then the current page. */
	totalRows?: number;
	/**
	 * The user moves rows: add `rowDragHandle()` to `columns`, and pass `rowDragging` from
	 * `.../grid/row-drag`.
	 */
	rowDragging?: Module<P, 'rowDragging', A>;
	/**
	 * Gets each move of rows. With it, the grid changes nothing. Without it, the grid writes the new list to
	 * `items`, which you can bind.
	 */
	onRowMove?: (move: RowMove<T, NoInfer<A>>) => void;
	/**
	 * A tooltip with the full text of a cell that is cut, the text of the column option `tooltip`, or the
	 * snippet `cellTooltip`. Pass `cellTooltips` from `.../grid/tooltip`.
	 */
	tooltips?: Module<P, 'tooltips', A>;
	cellTooltip?: Snippet<[CellTooltipCtx<T, NoInfer<I>>]>;
	/** Notes of cells. Pass `cellNotes` from `.../grid/notes`. */
	notes?: Module<P, 'notes', A>;
	/** The notes. You can bind them: see `cellNotesFor`. */
	cellNotes?: CellNote<NoInfer<I>>[];
	defaultCellNotes?: readonly CellNote<NoInfer<I>>[];
	onCellNotesChange?: (notes: CellNote<NoInfer<I>>[]) => void;
	/** With `false`, the user reads the notes and cannot change them. */
	editableNotes?: boolean;
	/** Skeleton rows, errors with a new try and a bar during a new load. Pass `overlays` from `.../grid/overlays`. */
	overlays?: Module<P, 'overlays', A>;
	loading?: boolean;
	/** `true` for the text of the grid, or your own text. */
	loadError?: boolean | string;
	onRetry?: () => void;
	/** Grids that scroll and resize together: see `gridAlignment` from `.../grid/align`. */
	aligned?: GridPlugin<NoInfer<A>, unknown>;
	/** Printing of all the rows: `grid.print()`. Pass `printing` from `.../grid/print`. */
	printing?: GridPlugin<NoInfer<A>, unknown>;
	/** Export to CSV, Excel and PDF: `grid.exports`. Pass `exporting` from `.../grid/export`. */
	exporting?: Module<P, 'exporting', A>;
	/** The options of each export, such as the name of the file or the value of a cell. */
	exportOptions?: GridExportDefaults<NoInfer<T>, NoInfer<I>>;
	/** Marks the cells whose values change. Pass `cellFlash` from `.../grid/flash`. */
	cellFlash?: GridPlugin<NoInfer<A>, unknown>;
	/**
	 * Changes of rows through `grid.transactions`, many in each second. Pass `transactions` from
	 * `.../grid/transactions`.
	 */
	transactions?: GridPlugin<NoInfer<A>, unknown>;
	/** Cells over more than one row, for columns with `rowSpan`. Pass `rowSpanning` from `.../grid/row-span`. */
	rowSpanning?: GridPlugin<NoInfer<A>, unknown>;
	/** Titles for groups of columns. Pass `headerGroups` from `.../grid/header-groups`, with `columnGroups`. */
	headerGroups?: Module<P, 'headerGroups', A>;
	/** The groups of columns, with their titles. A group can hold other groups. */
	columnGroups?: readonly ColumnGroupDef<NoInfer<I>, G>[];
	/** The ids of the collapsed groups. You can bind it: see `collapsedColumnGroupsFor`. */
	collapsedColumnGroups?: NoInfer<G>[];
	defaultCollapsedColumnGroups?: readonly NoInfer<G>[];
	onCollapsedColumnGroupsChange?: (ids: NoInfer<G>[]) => void;
	/** Gives the items of the menu of a column: add, remove or replace the ones of the grid. */
	headerMenu?: (
		items: GridMenuItem[],
		header: { id: NoInfer<I>; column: ColumnDef<T> }
	) => GridMenuItem[];
	/** The same for the menu of a cell. A check of `id` gives the type of `value`. */
	cellMenu?: (items: GridMenuItem[], cell: AnyCell<T, E>) => GridMenuItem[];
	/** The ids of the columns, in their order. You can bind it: see `columnOrderFor`. */
	columnOrder?: NoInfer<I>[];
	defaultColumnOrder?: NoInfer<I>[];
	onColumnOrderChange?: (ids: NoInfer<I>[]) => void;
	/** You can bind it: see `columnPinsFor`. */
	columnPins?: GridColumnPins<NoInfer<I>>;
	defaultColumnPins?: GridColumnPins<NoInfer<I>>;
	onColumnPinsChange?: (pins: GridColumnPins<NoInfer<I>>) => void;
	menuMessages?: Partial<GridMenuMessages>;
};

/** Filters. `T` is the type of the body rows, and `R` the row with its computed columns. */
type Filtering<A, T, R, P, X extends string = never> = {
	/**
	 * Filters in the grid: a button in each header, a filter row, quick search and a builder. Pass `filtering`
	 * from `@human-kit/ui/grid/filter`.
	 */
	filtering?: Module<P, 'filtering', A>;
	/** The filter, as data that JSON can hold. You can bind it: see `filterFor`. */
	filter?: FilterModel<NoInfer<R>, NoInfer<X>>;
	defaultFilter?: FilterModel<NoInfer<R>, NoInfer<X>>;
	onFilterChange?: (model: FilterModel<NoInfer<R>, NoInfer<X>> | undefined) => void;
	/** A text that each row must have, in some column. You can bind it. */
	quickFilter?: string;
	defaultQuickFilter?: string;
	onQuickFilterChange?: (text: string) => void;
	/** A test of your own, on top of the model. A new function filters again: use `$derived`. */
	externalFilter?: (row: T) => boolean;
	/** With `true`, the application filters the data, for example on a server. */
	manualFilter?: boolean;
	/** Where the filters of the columns show: a button and a panel (the default), a filter row, or both. */
	filterDisplay?: 'menu' | 'row' | 'both';
	/** `'button'`: a panel filters only when the user selects "Apply". */
	filterApply?: 'auto' | 'button';
	/** The wait after a typed character, in ms. The default is 200. */
	filterDebounce?: number;
	filterMessages?: Partial<GridFilterMessages>;
};

/** The ids of the columns that have `edit`. */
type EditableId<E> = E extends unknown
	? 'edit' extends keyof E
		? E['edit' & keyof E] extends false | undefined
			? never
			: string extends IdOf<E>
				? never
				: IdOf<E> & string
		: never
	: never;
type EditSnippets<A, T, E> = {
	[Name in `edit_${EditableId<E>}`]?: Snippet<
		[Name extends `edit_${infer I}` ? EditCtx<T, ValueById<A, E, I>> : never]
	>;
} & {
	[Name in `edit_${OpenName<E>}`]?: `edit_${string}` extends Name
		? Loose<EditCtx<T, never>>
		: Name extends `edit_${KnownId<E>}`
			? unknown
			: Loose<EditCtx<T, unknown>>;
};

/** Pivot. `T` is the type of the body rows, and `R` the row with its computed columns. */
type Pivoting<A, T, R, P> = {
	/** Shows a pivot of the rows. Pass `pivoting` from `@human-kit/ui/grid/pivot`. */
	pivoting?: Module<P, 'pivoting', A>;
	/** The fields of the rows, columns, values and filters. You can bind it: see `pivotFor`. */
	pivot?: PivotModel<NoInfer<R>>;
	defaultPivot?: PivotModel<NoInfer<R>>;
	onPivotChange?: (model: PivotModel<NoInfer<R>>) => void;
	pivotMessages?: Partial<GridPivotMessages>;
	/** The most generated columns of values. The default is 1000. */
	pivotColumnLimit?: number;
	/** `false` turns the list of the source rows of a cell off. A function takes its place. */
	pivotDrill?: false | ((drill: PivotDrill<NoInfer<T>>) => void);
};

/** Charts. `I` are the ids of the columns. */
type Charting<A, I extends string, P> = {
	/** Charts of the rows, the selected cells, the groups or the pivot. Pass `charting` from `@human-kit/ui/grid/chart`. */
	charting?: Module<P, 'charting', A>;
	/** What the chart shows. You can bind it: see `chartFor`. */
	chart?: ChartModel<NoInfer<I>>;
	defaultChart?: ChartModel<NoInfer<I>>;
	onChartChange?: (model: ChartModel<NoInfer<I>>) => void;
	chartMessages?: Partial<GridChartMessages>;
};

/** Formulas. `R` is the type of the body rows. */
type Formulas<R> = {
	/** Formulas in cells. Pass the result of `createFormulas` from `@human-kit/ui/grid/formula`. */
	formulas?: {
		readonly module: unknown;
		/** The rows of the sheet: the grid must show the same ones. */
		readonly items: () => readonly NoInfer<R>[];
	};
};

/** The columns that the user makes and changes. `I` are the ids of the columns, and `G` of the groups. */
type UserColumnProps<A, I extends string, G extends string, P> = {
	/**
	 * The user renames the columns that have `rename`, and the column groups that have it. Pass `renaming`
	 * from `@human-kit/ui/grid/rename`.
	 */
	renaming?: Module<P, 'renaming', A>;
	/** The names that the user gave. You can bind it. */
	columnNames?: ColumnNames<NoInfer<I>>;
	defaultColumnNames?: ColumnNames<NoInfer<I>>;
	onColumnNamesChange?: (names: ColumnNames<NoInfer<I>>) => void;
	columnGroupNames?: ColumnNames<NoInfer<G>>;
	defaultColumnGroupNames?: ColumnNames<NoInfer<G>>;
	onColumnGroupNamesChange?: (names: ColumnNames<NoInfer<G>>) => void;
	renameMessages?: Partial<GridRenameMessages>;
	/** The user makes copies of columns. Pass `duplicating` from `@human-kit/ui/grid/duplicate`. */
	duplicating?: Module<P, 'duplicating', A>;
	/** The copies. You can bind it. */
	columnCopies?: ColumnCopy<NoInfer<I>>[];
	defaultColumnCopies?: ColumnCopy<NoInfer<I>>[];
	onColumnCopiesChange?: (copies: ColumnCopy<NoInfer<I>>[]) => void;
	duplicateMessages?: Partial<GridDuplicateMessages>;
	/** The user makes columns from expressions. Pass `calculating` from `@human-kit/ui/grid/calculated`. */
	calculating?: Module<P, 'calculating', A>;
	/** The calculated columns. You can bind it: see `calculatedColumnsFor`. */
	calculatedColumns?: CalculatedColumn<NoInfer<I>>[];
	defaultCalculatedColumns?: CalculatedColumn<NoInfer<I>>[];
	onCalculatedColumnsChange?: (columns: CalculatedColumn<NoInfer<I>>[]) => void;
	calculatedMessages?: Partial<GridCalculatedMessages>;
	/**
	 * Values as a part of a total, a difference, a running total or a rank. Pass `showingValues` from
	 * `@human-kit/ui/grid/show-as`.
	 */
	showingValues?: Module<P, 'showingValues', A>;
	/** How the values of each column show. You can bind it. */
	shownValues?: ShownValues<NoInfer<I>>;
	defaultShownValues?: ShownValues<NoInfer<I>>;
	onShownValuesChange?: (shown: ShownValues<NoInfer<I>>) => void;
	showValuesMessages?: Partial<GridShowValuesMessages>;
	/** The user changes the total of a group. Pass `groupEditing` from `@human-kit/ui/grid/group-edit`. */
	groupEditing?: Module<P, 'groupEditing', A>;
	groupEditMessages?: Partial<GridGroupEditMessages>;
	/** Marks and counts the matches of a text. Pass `finding` from `@human-kit/ui/grid/find`. */
	finding?: Module<P, 'finding', A>;
	/** The text to find. You can bind it. */
	findText?: string;
	defaultFindText?: string;
	onFindTextChange?: (text: string) => void;
	findMessages?: Partial<GridFindMessages>;
};

/** The ids of the columns that the user makes, in a grid with the modules that make them. */
export type UserIds<P, M, I extends string> =
	| (Has<P, M, 'duplicating'> extends true ? CopyId<I> : never)
	| (Has<P, M, 'calculating'> extends true ? CalculatedId : never);

/**
 * The options of a column that need a module, when the module is off. A column of an annotated array only
 * has optional properties, so this check leaves it out.
 */
type OptionOn<E, K extends string> = E extends unknown
	? E extends Record<K, infer V>
		? [V] extends [false | undefined]
			? never
			: K
		: never
	: never;
/** The module that each option of a column needs. */
type OptionModule = { rename: 'renaming'; showAs: 'showingValues'; groupEdit: 'groupEditing' };
type MissingOptions<E, M, P> =
	| (Has<P, M, 'renaming'> extends true ? never : OptionOn<E, 'rename'>)
	| (Has<P, M, 'showingValues'> extends true ? never : OptionOn<E, 'showAs'>)
	| (Has<P, M, 'groupEditing'> extends true ? never : OptionOn<E, 'groupEdit'>);
/**
 * The type of an option whose module is off. It is an object type, so the error stays at the option and
 * names it: a literal type would turn the whole column into `never`.
 */
type AddTheModule<N extends string> = { readonly 'add the module': N };
/** An error at the option of the column: add its module. */
export type ColumnOptions<E, M, P = object> = readonly Partial<{
	[K in MissingOptions<E, M, P>]: AddTheModule<OptionModule[K]>;
}>[];

/** A grid needs an accessible name. */
type Named =
	| { 'aria-label': string; 'aria-labelledby'?: string }
	| { 'aria-label'?: string; 'aria-labelledby': string };

/** The options of the core that have the same type here. */
type Passed =
	| 'class'
	| 'rowHeight'
	| 'estimatedRowHeight'
	| 'fit'
	| 'headerHeight'
	| 'overscan'
	| 'selectionMode'
	| 'selectionBehavior'
	| 'disabledBehavior'
	| 'disallowEmptySelection'
	| 'keyboardNavigation'
	| 'disabledKeys'
	| 'manualSort'
	| 'locale'
	| 'onColumnResizeEnd'
	| 'onRangeChange'
	| 'groupDisplay'
	| 'groupColumn'
	| 'groupTotals'
	| 'grandTotal'
	| 'pinGrandTotal'
	| 'stickyGroups'
	| 'groupSelects'
	| 'keepGroupedColumns'
	| 'onExpandedChange'
	| 'detailHeight'
	| 'detailKeepAlive'
	| 'hierarchyMessages';

type Props<A, E, S extends A, T, I extends string, D extends string, P> = Pick<
	GridOptions<A>,
	Passed
> & {
	getKey?: (row: A, index: number) => Key;
	/** Texts that replace the ones of the language. The other texts stay. */
	messages?: Partial<Messages>;
	/**
	 * Makes a row a section row. With a type guard, `section` gets the type of the section rows and all the
	 * other props get the type of the other rows. If you write it as an arrow function in the markup, write it
	 * before the other functions of the row, for example `rowClass`.
	 */
	isSection?: ((row: A) => row is S) | ((row: A) => boolean);
	sectionHeight?: number | ((row: SectionRow<A, S>) => number);
	sectionText?: (row: SectionRow<A, S>) => string;
	section?: Snippet<[SectionCtx<SectionRow<A, S>>]>;
	onSectionAction?: (key: Key, row: SectionRow<A, S>) => void;
	/** The class of a row. Not for a section row. */
	rowClass?: (row: T) => string;
	/** The class of a section row. */
	sectionClass?: (row: SectionRow<A, S>) => string;
	/** Attributes for each row. Not for a section row. */
	rowAttributes?: (row: T, index: number) => ReturnType<NonNullable<GridOptions['rowAttributes']>>;
	/** Attributes for each section row, for example `aria-expanded`. */
	sectionAttributes?: (
		row: SectionRow<A, S>,
		index: number
	) => ReturnType<NonNullable<GridOptions['rowAttributes']>>;
	cellAttributes?: (cell: AnyCell<T, E>) => ReturnType<NonNullable<GridOptions['cellAttributes']>>;
	isRowDisabled?: (row: T) => boolean;
	rowTextValue?: (row: T) => string;
	onRowAction?: (key: Key, row: T) => void;
	/** Handlers for the events of the body rows, for example `oncontextmenu`. Not for a section row. */
	rowEvents?: RowEvents<T>;
	/** Handlers for the events of the body cells. They run before `rowEvents`. */
	cellEvents?: CellEvents<T, AnyCell<T, E>>;
	/** Handlers for the events of the header cells. */
	headerEvents?: HeaderEvents<T, I>;
	/** Handlers for the events of the section rows. */
	sectionEvents?: SectionEvents<SectionRow<A, S>>;
	/** Handlers for the events of the foot cells. */
	footerEvents?: FooterEvents<T, I>;
	style?: string;
	empty?: Snippet | string;
	footer?: readonly GridFooterRow<T, I>[];
	renderCheckbox?: Snippet<[CheckboxCtx]>;
	renderResizer?: Snippet<[{ column: ColumnDef<T> }]>;
	/**
	 * The height that a part of the application covers above this row, for example a bar that stays at the
	 * top. A row that gets the focus stops below it.
	 */
	scrollInset?: (row: A) => number;
	/** The class of the handle that changes the width of a column. It has `data-hovered`, `data-resizing` and `data-focus-visible`. */
	resizerClass?: string;
	agent?: AgentOptions;
	/**
	 * Lets the user change the cells of the columns that have `edit`. Pass `editing` from
	 * `@human-kit/ui/grid/edit`.
	 */
	editing?: Module<P, 'editing', A>;
	/**
	 * Gets each change: of one cell, of a row, of a batch, undo and redo. The grid never changes the items.
	 * With a promise, the new values show as pending, and a rejection takes them back.
	 */
	onEdit?: (edits: Edit<T>[], request: EditRequest<T>) => unknown;
	/** `'cell'` (the default) saves each cell. `'row'` saves a row at once. `'batch'` waits for `apply`. */
	editMode?: EditMode;
	/** In the batch mode, the changes that wait. */
	onStage?: (edits: Edit<T>[]) => void;
	editMessages?: Partial<GridEditMessages>;
	/**
	 * Lets the user select rectangles of cells, copy and paste them, and fill them. Pass `ranges` from
	 * `@human-kit/ui/grid/range`. Cells change only with `editing`.
	 */
	ranges?: Module<P, 'ranges', A>;
	/** The selected ranges of cells. The last one is the active one. You can bind it. */
	selectedRanges?: CellRange<I>[];
	defaultSelectedRanges?: CellRange<NoInfer<I>>[];
	onCellSelectionChange?: (ranges: CellRange<I>[]) => void;
	/** How `Ctrl`+`C` writes the cells. */
	copyOptions?: RangeCopyOptions;
	rangeMessages?: Partial<GridRangeMessages>;
	/** The count, sum, average, minimum and maximum of the selected cells. It shows after the grid. */
	rangeStatus?: Snippet<[RangeSummary]>;
	selectedKeys?: Iterable<Key>;
	defaultSelectedKeys?: Iterable<Key>;
	sortDescriptor?: SortDescriptor;
	defaultSortDescriptor?: { column: Checked<D, I>; direction: Direction };
	columnWidths?: Iterable<readonly [string, Width]>;
	defaultColumnWidths?: Iterable<readonly [string, Width]>;
	hiddenColumns?: Iterable<string>;
	defaultHiddenColumns?: Iterable<string>;
	onSelectionChange?: (keys: Selection) => void;
	onSortChange?: (descriptor: SortDescriptor<I> | undefined) => void;
	onColumnWidthsChange?: (widths: Map<I, Width>) => void;
	onColumnResizeStart?: (id: I) => void;
	onHiddenColumnsChange?: (ids: I[]) => void;
	/** A bindable reference to the element with `role="grid"`. */
	element?: HTMLElement;
	[attribute: `data-${string}`]: unknown;
};

/** The modules that have props of their own. */
type Gated =
	| 'editing'
	| 'ranges'
	| 'grouping'
	| 'tree'
	| 'detail'
	| 'filtering'
	| 'sorting'
	| 'menus'
	| 'columnMoving'
	| 'headerGroups'
	| 'rowPinning'
	| 'pagination'
	| 'rowDragging'
	| 'tooltips'
	| 'notes'
	| 'overlays'
	| 'exporting'
	| 'pivoting'
	| 'charting'
	| 'renaming'
	| 'duplicating'
	| 'calculating'
	| 'showingValues'
	| 'groupEditing'
	| 'finding';

declare const NEEDS: unique symbol;
/** The type of a prop whose module is not on. The message of the error has the name of the prop. */
export type NeedsModule<K extends string> = { readonly [NEEDS]: K };
type Off<On, Keys extends string> = On extends true ? never : Keys;
/** `true` for a module in the props, in the handle, or one that server rows bring. */
type Has<P, M, K extends Gated> = [P[K & keyof P]] extends [undefined]
	? K extends keyof M
		? true
		: false
	: true;
type Either<A, B> = A extends true ? true : B;

/** The snippets of the columns for one module. */
type SnippetIds<Prefix extends string, I extends string, Open extends string> =
	`${Prefix}_${I}` | `${Prefix}_${Open}`;

/**
 * Each prop of a module that is not on is an error. `V` is `true` for server rows. It is one mapped type, and
 * its error names the prop and not the module: an intersection of one type for each module, and also the
 * name of the module in each entry, cost the compiler much more time.
 */
type Checks<E, M, P, V> = {
	[N in OffProps<E, M, P, V>]?: NeedsModule<N>;
};
/** The props of each module that is off. */
type OffProps<E, M, P, V> =
	| Off<
			Has<P, M, 'editing'>,
			| 'onEdit'
			| 'editMode'
			| 'onStage'
			| 'editMessages'
			| SnippetIds<'edit', EditableId<E>, OpenName<E>>
	  >
	| Off<
			Has<P, M, 'ranges'>,
			| 'selectedRanges'
			| 'defaultSelectedRanges'
			| 'onCellSelectionChange'
			| 'copyOptions'
			| 'rangeMessages'
			| 'rangeStatus'
	  >
	| Off<
			Either<V, Has<P, M, 'grouping'>>,
			| 'groupBy'
			| 'defaultGroupBy'
			| 'onGroupByChange'
			| 'groupColumn'
			| 'keepGroupedColumns'
			| 'group'
	  >
	| Off<Has<P, M, 'grouping'>, 'groupSort' | 'groupValues' | 'groupDisplay'>
	| Off<
			Either<Has<P, M, 'grouping'>, Has<P, M, 'tree'>>,
			'groupTotals' | 'grandTotal' | 'pinGrandTotal' | 'stickyGroups' | 'groupSelects'
	  >
	| Off<
			Either<V, Either<Has<P, M, 'grouping'>, Has<P, M, 'tree'>>>,
			| 'expanded'
			| 'defaultExpanded'
			| 'onExpandedChange'
			| SnippetIds<'aggregate', TotalId<E>, OpenName<E>>
	  >
	| Off<
			Either<V, Either<Has<P, M, 'grouping'>, Either<Has<P, M, 'tree'>, Has<P, M, 'detail'>>>>,
			'hierarchyMessages'
	  >
	| Off<Has<P, M, 'tree'>, 'getChildren' | 'getPath' | 'parentKey' | 'hasChildren' | 'loadChildren'>
	| Off<Either<Has<P, M, 'tree'>, Has<P, M, 'detail'>>, 'treeColumn'>
	| Off<
			Has<P, M, 'detail'>,
			| 'rowDetail'
			| 'hasDetail'
			| 'detailKeys'
			| 'defaultDetailKeys'
			| 'onDetailKeysChange'
			| 'detailHeight'
			| 'detailKeepAlive'
	  >
	| Off<
			Either<V, Has<P, M, 'filtering'>>,
			| 'filter'
			| 'defaultFilter'
			| 'onFilterChange'
			| 'quickFilter'
			| 'defaultQuickFilter'
			| 'onQuickFilterChange'
			| 'manualFilter'
	  >
	| Off<
			Has<P, M, 'filtering'>,
			| 'externalFilter'
			| 'filterDisplay'
			| 'filterApply'
			| 'filterDebounce'
			| 'filterMessages'
			| SnippetIds<'filter', KnownId<E>, OpenName<E>>
	  >
	| Off<
			Has<P, M, 'sorting'>,
			'sortDescriptors' | 'defaultSortDescriptors' | 'onSortDescriptorsChange' | 'sortMessages'
	  >
	| Off<Has<P, M, 'menus'>, 'headerMenu' | 'cellMenu' | 'menuMessages'>
	| Off<
			Either<Has<P, M, 'menus'>, Either<Has<P, M, 'columnMoving'>, Has<P, M, 'headerGroups'>>>,
			| 'columnOrder'
			| 'defaultColumnOrder'
			| 'onColumnOrderChange'
			| 'columnPins'
			| 'defaultColumnPins'
			| 'onColumnPinsChange'
	  >
	| Off<
			Has<P, M, 'headerGroups'>,
			| 'columnGroups'
			| 'collapsedColumnGroups'
			| 'defaultCollapsedColumnGroups'
			| 'onCollapsedColumnGroupsChange'
	  >
	| Off<Has<P, M, 'rowPinning'>, 'pinnedTopRows' | 'pinnedBottomRows'>
	| Off<
			Has<P, M, 'pagination'>,
			| 'page'
			| 'defaultPage'
			| 'onPageChange'
			| 'pageSize'
			| 'defaultPageSize'
			| 'onPageSizeChange'
			| 'totalRows'
	  >
	| Off<Has<P, M, 'rowDragging'>, 'onRowMove'>
	| Off<Has<P, M, 'tooltips'>, 'cellTooltip'>
	| Off<
			Has<P, M, 'notes'>,
			'cellNotes' | 'defaultCellNotes' | 'onCellNotesChange' | 'editableNotes'
	  >
	| Off<Has<P, M, 'overlays'>, 'loading' | 'loadError' | 'onRetry'>
	| Off<Has<P, M, 'exporting'>, 'exportOptions'>
	| Off<
			Has<P, M, 'renaming'>,
			| 'columnNames'
			| 'defaultColumnNames'
			| 'onColumnNamesChange'
			| 'columnGroupNames'
			| 'defaultColumnGroupNames'
			| 'onColumnGroupNamesChange'
			| 'renameMessages'
	  >
	| Off<
			Has<P, M, 'duplicating'>,
			'columnCopies' | 'defaultColumnCopies' | 'onColumnCopiesChange' | 'duplicateMessages'
	  >
	| Off<
			Has<P, M, 'calculating'>,
			| 'calculatedColumns'
			| 'defaultCalculatedColumns'
			| 'onCalculatedColumnsChange'
			| 'calculatedMessages'
	  >
	| Off<
			Has<P, M, 'showingValues'>,
			'shownValues' | 'defaultShownValues' | 'onShownValuesChange' | 'showValuesMessages'
	  >
	| Off<Has<P, M, 'groupEditing'>, 'groupEditMessages'>
	| Off<Has<P, M, 'finding'>, 'findText' | 'defaultFindText' | 'onFindTextChange' | 'findMessages'>
	| Off<Has<P, M, 'charting'>, 'chart' | 'defaultChart' | 'onChartChange' | 'chartMessages'>
	| Off<
			Has<P, M, 'pivoting'>,
			| 'pivot'
			| 'defaultPivot'
			| 'onPivotChange'
			| 'pivotMessages'
			| 'pivotColumnLimit'
			| 'pivotDrill'
	  >;

/** The props that do not depend on where the items come from. `E` are the columns. */
type Shared<A, E, S extends A, D extends string, G extends string, P, X extends string> = Props<
	A,
	E,
	S,
	BodyRow<A, S>,
	ColumnId<A, E> | X,
	D,
	P
> &
	Hierarchy<BodyRow<A, S>, E, BodyRow<A, S>, ColumnId<A, E> | X, GroupId<BodyRow<A, S>, E>, P> &
	CellSnippets<A, BodyRow<A, S>, E> &
	TotalSnippets<A, BodyRow<A, S>, E> &
	EditSnippets<A, BodyRow<A, S>, E> &
	Filtering<A, BodyRow<A, S>, FilterRow<A, E, BodyRow<A, S>>, P, X> &
	Sorting<A, ColumnId<A, E> | X, D, P> &
	Pivoting<A, BodyRow<A, S>, FilterRow<A, E, BodyRow<A, S>>, P> &
	Charting<A, ColumnId<A, E> | X, P> &
	Formulas<BodyRow<A, S>> &
	Menus<A, E, BodyRow<A, S>, ColumnId<A, E> | X, G, P> &
	UserColumnProps<A, ColumnId<A, E> | X, G, P> &
	FilterSnippets<A, BodyRow<A, S>, E> &
	HeaderSnippets<BodyRow<A, S>, E> &
	Named;

/** A grid with its items and its modules in the props. `Sv` is the type of server rows. */
type FromItems<A, E, Sv> = {
	items: readonly A[] | Source<A> | Sv;
	/** Without it, the grid makes one column for each field of the items: see `autoColumns`. */
	columns?: ColumnList<E>;
	grid?: never;
};
/** A grid with a handle from `gridFor`, which has the items, the modules and can have the columns. */
type FromHandle<A, E, M, HE, V extends boolean> = {
	/** The handle of the grid, from `gridFor`. */
	grid: HandleRef<A, M, HE, V>;
	/** Without it, the grid makes one column for each field of the items: see `autoColumns`. */
	columns?: [HE] extends [never] ? ColumnList<E> : never;
	items?: never;
} & {
	[
		K in Gated | 'rowSpanning' | 'transactions' | 'cellFlash' | 'aligned' | 'printing' | 'formulas'
	]?: never;
};

/** `true` for server rows. */
type ServerRows = { fetchAll(options?: never): unknown };
/**
 * TypeScript gives `Sv` its constraint when the items are an array: only a source has a `length` too.
 */
type IsServer<Sv> = [Sv] extends [never]
	? false
	: Sv extends { readonly length: number }
		? true
		: false;

/**
 * The props of `<Grid>` with the items. The snippets `cell_<id>` and `header_<id>` are the content of the
 * column `<id>`. As a type of its own, it accepts the props of each module.
 */
export type GridProps<
	A = unknown,
	E = AnyColumn<A>,
	S extends A = never,
	D extends string = string,
	G extends string = string
> = FromItems<A, E, never> &
	Shared<
		A,
		E,
		S,
		D,
		G,
		Record<Gated, GridPlugin<never, unknown>>,
		CopyId<ColumnId<A, E>> | CalculatedId
	>;

/**
 * The props of the component. `E` are the columns of the markup and `HE` the ones of the handle, `P` the
 * modules of the props and `M` the ones of the handle.
 */
export type GridComponentProps<
	A,
	E,
	S extends A,
	D extends string,
	G extends string,
	P,
	M,
	HE,
	V extends boolean,
	Sv extends ServerRows
> = (FromItems<A, E, Sv> | FromHandle<A, E, M, HE, V>) &
	Shared<
		A,
		[HE] extends [never] ? E : HE,
		S,
		D,
		G,
		P,
		UserIds<P, M, ColumnId<A, [HE] extends [never] ? E : HE>>
	> &
	Checks<[HE] extends [never] ? E : HE, M, P, Either<IsServer<Sv>, V>> & {
		columns?: ColumnOptions<NoInfer<[HE] extends [never] ? E : HE>, M, P>;
	};

/** The `aggregate` of a column from `defineColumn`, with the type of its result. */
type TotalOf<A, V, F, O> = [F] extends [never]
	? [O] extends [never]
		? unknown
		: { aggregate: CustomTotalOf<NonNullable<V>, A, O> }
	: { aggregate: F };
type CustomTotalOf<V, R, O> = { total(values: V[], rows: R[]): O }['total'];

/** The prop of one module. `P` has the type that the application gave for each one. */
type Module<P, K extends Gated, A> = P[K & keyof P] & ModuleFor<P[K & keyof P], A>;

/** The items, or a function that returns them. A function is for items that come from a prop or a `$derived`. */
type Items<A> = readonly A[] | Source<A> | (() => readonly A[] | Source<A>);

/**
 * Gives the columns their types when you declare them outside of the markup. It returns the same array.
 *
 * ```ts
 * const columns = defineColumns(orders, [{ accessorKey: 'total', format: (total) => total.toFixed(2) }]);
 * ```
 */
export function defineColumns<A, const E extends AnyColumn<A>>(
	_items: Items<A>,
	columns: ColumnList<E>
): E[] {
	return columns as readonly E[] as E[];
}

/**
 * The first value of the variable for `bind:sortDescriptor`. `first` is the first sort, and it can be empty.
 * With the columns, `first` can also use an id that is not a field.
 *
 * ```ts
 * let sort = $state.raw(sortFor(orders, { column: 'total', direction: 'descending' }));
 * ```
 */
export function sortFor<A>(
	items: Items<A>,
	first?: SortDescriptor<NoInfer<Field<A>>>
): SortDescriptor<Field<A>> | undefined;
export function sortFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	first: SortDescriptor<NoInfer<ColumnId<A, E>>> | undefined,
	columns: ColumnList<E>
): SortDescriptor<ColumnId<A, E>> | undefined;
export function sortFor(_items: unknown, first?: SortDescriptor): SortDescriptor | undefined {
	return first;
}

/** One group of columns: a title above the headers of its columns. */
export type ColumnGroupDef<I extends string = string, G extends string = string> = {
	id: G;
	/** The title. Without it, the grid shows the id. */
	header?: string;
	/** For a grid with `renaming`: the user can change the title. */
	rename?: boolean;
	/**
	 * The ids of the columns, and other groups. A child with `show` shows only while this group is open, or
	 * only while it is collapsed. A group with such a child can collapse.
	 */
	columns: readonly (
		| I
		| { column: I; show: 'open' | 'closed' }
		| (ColumnGroupDef<I, G> & { show?: 'open' | 'closed' })
	)[];
	show?: 'open' | 'closed';
};

/** Header groups that are not written in the markup, with the ids of the columns as types. */
export function columnGroupsFor<A, E extends AnyColumn<A>, const G extends string>(
	items: Items<A>,
	columns: ColumnList<E>,
	groups: ColumnGroupDef<NoInfer<ColumnId<A, E>>, G>[]
): ColumnGroupDef<ColumnId<A, E>, G>[];
export function columnGroupsFor(_items: unknown, _columns: unknown, groups: unknown): unknown {
	return groups;
}

/**
 * The first value of the variable for `bind:collapsedColumnGroups`: the ids that you give, or none. `groups`
 * gives the type of the ids.
 *
 * ```ts
 * let collapsed = $state.raw(collapsedColumnGroupsFor(columnGroups, ['address']));
 * ```
 */
export function collapsedColumnGroupsFor<G extends string>(
	groups: readonly ColumnGroupDef<string, G>[],
	first?: readonly NoInfer<G>[]
): G[];
export function collapsedColumnGroupsFor(
	_groups: unknown,
	first: readonly string[] = []
): string[] {
	return [...first];
}

/** The first value of the variable for `bind:cellNotes`, with the type of the column ids. */
export function cellNotesFor<A>(items: Items<A>): CellNote<Field<A>>[];
export function cellNotesFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	columns: ColumnList<E>
): CellNote<ColumnId<A, E>>[];
export function cellNotesFor(): CellNote[] {
	return [];
}

/**
 * The first value of the variable for `bind:columnOrder`, with the type of the column ids. An empty order
 * keeps the order of `columns`.
 */
export function columnOrderFor<A>(items: Items<A>): Field<A>[];
export function columnOrderFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	columns: ColumnList<E>
): ColumnId<A, E>[];
export function columnOrderFor(): string[] {
	return [];
}

/** The first value of the variable for `bind:columnPins`, with the type of the column ids. */
export function columnPinsFor<A>(items: Items<A>): GridColumnPins<Field<A>>;
export function columnPinsFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	columns: ColumnList<E>
): GridColumnPins<ColumnId<A, E>>;
export function columnPinsFor(): GridColumnPins {
	return {};
}

/**
 * The first value of the variable for `bind:sortDescriptors`: the keys that you give, or none.
 *
 * ```ts
 * let sorts = $state.raw(sortsFor(() => orders, [{ column: 'client', direction: 'ascending' }]));
 * ```
 */
export function sortsFor<A>(
	items: Items<A>,
	first?: SortDescriptor<NoInfer<Field<A>>>[]
): SortDescriptor<Field<A>>[];
export function sortsFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	first: SortDescriptor<NoInfer<ColumnId<A, E>>>[] | undefined,
	columns: ColumnList<E>
): SortDescriptor<ColumnId<A, E>>[];
export function sortsFor(_items: unknown, first?: SortDescriptor[]): SortDescriptor[] {
	return first ?? [];
}

/**
 * The first value of the variable for `bind:filter`, with the fields of the rows. With the columns, the model
 * can also use a computed column.
 *
 * ```ts
 * let filter = $state.raw(filterFor(() => orders, { field: 'total', op: '>', value: 100 }));
 * ```
 */
export function filterFor<A>(
	items: Items<A>,
	first?: FilterModel<NoInfer<A>>
): FilterModel<A> | undefined;
export function filterFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	first: FilterModel<NoInfer<FilterRow<A, E>>> | undefined,
	columns: ColumnList<E>
): FilterModel<FilterRow<A, E>> | undefined;
export function filterFor(_items: unknown, first?: unknown): unknown {
	return first;
}

/**
 * The first value of the variable for `bind:pivot`, with the fields of the rows. With the columns, the model
 * can also use a computed column.
 *
 * ```ts
 * let pivot = $state.raw(pivotFor(() => orders, { rows: ['country'], values: [{ field: 'total', fn: 'sum' }] }));
 * ```
 */
export function pivotFor<A>(items: Items<A>, first?: PivotModel<NoInfer<A>>): PivotModel<A>;
export function pivotFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	first: PivotModel<NoInfer<FilterRow<A, E>>> | undefined,
	columns: ColumnList<E>
): PivotModel<FilterRow<A, E>>;
export function pivotFor(_items: unknown, first?: unknown): unknown {
	return first ?? {};
}

/**
 * The first value of the variable for `bind:chart`, with the type of the column ids.
 *
 * ```ts
 * let chart = $state.raw(chartFor(() => orders, { category: 'country', series: ['total'] }));
 * ```
 */
export function chartFor<A>(
	items: Items<A>,
	first?: ChartModel<NoInfer<Field<A>>>
): ChartModel<Field<A>>;
export function chartFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	first: ChartModel<NoInfer<ColumnId<A, E>>> | undefined,
	columns: ColumnList<E>
): ChartModel<ColumnId<A, E>>;
export function chartFor(_items: unknown, first?: unknown): unknown {
	return first ?? {};
}

/**
 * The first value of the variable for `bind:selectedRanges`: no range, with the type of the column ids.
 *
 * ```ts
 * let selectedRanges = $state.raw(rangesFor(() => orders, columns));
 * ```
 */
export function rangesFor<A>(items: Items<A>): CellRange<Field<A>>[];
export function rangesFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	columns: ColumnList<E>
): CellRange<ColumnId<A, E>>[];
export function rangesFor(): CellRange[] {
	return [];
}

/**
 * The first value of the variable for `bind:groupBy`, with the type of the ids that can make groups.
 *
 * ```ts
 * let groupBy = $state.raw(groupsFor(orders, ['country']));
 * ```
 */
export function groupsFor<A>(items: Items<A>, first?: readonly NoInfer<GroupId<A>>[]): GroupId<A>[];
export function groupsFor<A, E extends AnyColumn<A>>(
	items: Items<A>,
	first: readonly NoInfer<GroupId<A, E>>[],
	columns: ColumnList<E>
): GroupId<A, E>[];
export function groupsFor(_items: unknown, first: readonly string[] = []): string[] {
	return [...first];
}

/**
 * The first value of the variable for `bind:expanded`: `true` (the default) opens all groups, `false` closes
 * them, and a number opens that number of levels.
 *
 * ```ts
 * let expanded = $state.raw(expansionFor(1));
 * ```
 */
export function expansionFor(first: Expansion = true): Expansion {
	return first;
}

/**
 * A set of row keys, for the first value of the variable for `bind:selectedKeys`.
 *
 * ```ts
 * let selectedKeys = $state.raw(keySet());
 * ```
 */
export function keySet(keys?: Iterable<Key>): Set<Key> {
	return new Set(keys);
}

/**
 * One column with a calculated value. It gives the type of the result of `accessor` to `format`. In a column that
 * is directly in the array, the value that `format` gets is `unknown`.
 *
 * ```ts
 * defineColumn(orders, { id: 'vat', accessor: (order) => order.total * 0.2, format: (vat) => vat.toFixed(2) })
 * ```
 */
export function defineColumn<
	A,
	// TypeScript checks the options that are not functions before it knows the result of `accessor`. The
	// default lets them pass then, and they get the check with the real type after.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	V = any,
	const C extends string = string,
	const F extends AggregateFor<NonNullable<V>> = never,
	O = never
>(
	_items: Items<A>,
	// Only `_items` gives the type of the row: a `cell` that needs fewer fields must not change it.
	column: Shape<NoInfer<A>> &
		Grouped &
		Omit<Content<NoInfer<A>, NoInfer<V>>, 'format'> & {
			id: C;
			accessor: (row: NoInfer<A>) => V;
			accessorKey?: never;
			format?: (value: NoInfer<V>, row: NoInfer<A>) => string;
			filter?: ColumnFilter<NonNullable<NoInfer<V>>>;
			aggregate?: F | ((values: NonNullable<NoInfer<V>>[], rows: NoInfer<A>[]) => O);
		}
): Shape<A> &
	Grouped & { id: C; accessor: (row: A) => NoInfer<V>; accessorKey?: never } & TotalOf<A, V, F, O> {
	return column as never;
}
