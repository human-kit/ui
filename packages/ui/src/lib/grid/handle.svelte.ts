/**
 * The handle of a grid: `gridFor(items, modules)`. It exists from the start, it holds the items and the
 * modules, and its type has the members of those modules only. `<Grid {grid}>` mounts the grid into it.
 */
import { untrack } from 'svelte';
import type { GridApi, GridPlugin, PluginHost } from './core.js';
import type { Key, Source } from './source.js';
import type { PivotRow } from './pivot/view.js';
import type { GridPivotApi } from './pivot/index.js';
import { LINK, type HandleLink } from './link.js';
import type { AnyColumn, ColumnId, ColumnList, ColumnOptions, UserIds } from './types.js';

/** The props of `<Grid>` that take an optional module. They are also the names in `gridFor`. */
export type GridModuleName =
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
	| 'rowSpanning'
	| 'pagination'
	| 'rowDragging'
	| 'transactions'
	| 'cellFlash'
	| 'tooltips'
	| 'notes'
	| 'overlays'
	| 'aligned'
	| 'printing'
	| 'exporting'
	| 'pivoting'
	| 'formulas'
	| 'charting'
	| 'renaming'
	| 'duplicating'
	| 'calculating'
	| 'showingValues'
	| 'groupEditing'
	| 'finding';

declare const HANDLE: unique symbol;
/** What `<Grid>` reads from the type of a handle: the rows, the modules, the columns and the kind of items. */
export type HandleRef<A, M = object, E = never, V extends boolean = boolean> = {
	readonly [HANDLE]: { row: A; modules: M; columns: E; server: V };
};

type Falsy = undefined | null | false;
/** The members of the grid that one module adds, from the return type of the module. */
type PartOf<P> = P extends { module: infer Q }
	? PartOf<Q>
	: P extends (...args: never[]) => { api: infer X }
		? keyof X
		: never;
/** The members of the modules that are there for sure. */
type SureParts<M> = {
	[K in keyof M]-?: [Extract<M[K], Falsy>] extends [never] ? PartOf<M[K]> : never;
}[keyof M];
/** The members of all the modules, also of one that a condition can remove. */
type AllParts<M> = { [K in keyof M]-?: PartOf<Exclude<M[K], Falsy>> }[keyof M];

type PartName =
	| 'edit'
	| 'ranges'
	| 'expansion'
	| 'details'
	| 'sorting'
	| 'filtering'
	| 'menus'
	| 'pagination'
	| 'transactions'
	| 'notes'
	| 'exports'
	| 'print'
	| 'pivot'
	| 'formulas'
	| 'chart'
	| 'names'
	| 'copies'
	| 'calculated'
	| 'shownValues'
	| 'groupEdit'
	| 'finder';

/** The grid that shows a pivot has the export and the printing of the grid. */
type PivotPart<T, M> = Omit<GridPivotApi<T>, 'grid'> & {
	/** The grid that shows the pivot: use it to export or to print what you see. */
	readonly grid:
		| (GridApi<PivotRow> & {
				readonly [K in Extract<SureParts<M>, 'exports' | 'print'>]: NonNullable<
					GridApi<PivotRow>[K]
				>;
		  })
		| undefined;
};
type Part<T, I extends string, M, K extends PartName> = K extends 'pivot'
	? PivotPart<T, M>
	: NonNullable<GridApi<T, I>[K]>;

/** Server rows bring groups and changes of rows. */
type ServerParts<V> = V extends true ? 'expansion' | 'transactions' : never;
type Parts<T, I extends string, M, V> = {
	readonly [K in Extract<SureParts<M> | ServerParts<V>, PartName>]: Part<T, I, M, K>;
} & {
	readonly [K in Exclude<Extract<AllParts<M>, PartName>, SureParts<M> | ServerParts<V>>]?: Part<
		T,
		I,
		M,
		K
	>;
};

/** The state and the methods that each grid has. */
type Shared =
	| 'columns'
	| 'visibleColumns'
	| 'columnLayout'
	| 'count'
	| 'sourceLength'
	| 'sort'
	| 'selection'
	| 'selectedRows'
	| 'hiddenColumns'
	| 'columnWidths'
	| 'range'
	| 'active'
	| 'rowAt'
	| 'keyAt'
	| 'indexOfKey'
	| 'rowByKey'
	| 'locate'
	| 'valueAt'
	| 'textAt'
	| 'isSectionAt'
	| 'isDisabledAt'
	| 'isSelectedAt'
	| 'isSelectableAt'
	| 'focus'
	| 'focusRow'
	| 'scrollToRow'
	| 'scrollToIndex'
	| 'setSort'
	| 'toggleSort'
	| 'selectAll'
	| 'clearSelection'
	| 'setFilter'
	| 'setSelectedKeys'
	| 'find'
	| 'setHiddenColumns'
	| 'setColumnWidth'
	| 'autoSizeColumn'
	| 'setColumnWidths'
	| 'pressRow'
	| 'announce'
	| 'withAllRows'
	| 'refresh';

/** The ids of the columns, with the ones that the user makes. */
type HandleId<T, M, E> = ColumnId<T, E> | UserIds<object, M, ColumnId<T, E>>;

/**
 * The handle of a grid. `T` is the type of the rows, `M` the modules, `E` the columns, `V` is `true` for
 * server rows, and `S` is the type of the items. `gridFor` gives it, so the application does not write it.
 */
export type GridHandle<
	T,
	M = Record<never, never>,
	E = never,
	V extends boolean = false,
	S = readonly T[] | Source<T>
> = HandleRef<T, M, E, V> &
	Pick<GridApi<T, HandleId<T, M, E>>, Shared> &
	Parts<T, HandleId<T, M, E>, M, V> & {
		/** `true` from the mount of `<Grid {grid}>` to its end. Reactive. */
		readonly mounted: boolean;
		/** The items of the grid. Reactive. */
		readonly items: S;
	};

type ItemsInput =
	readonly unknown[] | Source<unknown> | (() => readonly unknown[] | Source<unknown>);
type Read<S> = S extends () => infer R ? R : S;
/** It distributes over a union, such as the items of a function that returns an array or a source. */
type ElementOf<I> = I extends Source<infer R> ? R : I extends readonly (infer R)[] ? R : never;
type RowOf<S> = ElementOf<Read<S>>;
type IsServer<S> = Read<S> extends { fetchAll(options?: never): unknown } ? true : false;

type Fits<T, R> = [T] extends [R] ? unknown : never;
/** A module must be for rows of this type. */
export type ModuleFor<P, T> = P extends Falsy
	? unknown
	: P extends { items: () => readonly (infer R)[] }
		? Fits<T, R>
		: P extends (host: PluginHost<infer R>) => unknown
			? Fits<T, R>
			: never;
type Modules<M, T> = {
	[K in keyof M]: K extends GridModuleName ? ModuleFor<M[K], T> : never;
};

/** The names of the members of the grid for each module. */
const MEMBERS: Readonly<Record<string, string>> = {
	editing: 'edit',
	ranges: 'ranges',
	grouping: 'expansion',
	tree: 'expansion',
	detail: 'details',
	sorting: 'sorting',
	filtering: 'filtering',
	menus: 'menus',
	pagination: 'pagination',
	transactions: 'transactions',
	notes: 'notes',
	exporting: 'exports',
	printing: 'print',
	pivoting: 'pivot',
	formulas: 'formulas',
	charting: 'chart',
	renaming: 'names',
	duplicating: 'copies',
	calculating: 'calculated',
	showingValues: 'shownValues',
	groupEditing: 'groupEdit',
	finding: 'finder'
};

type Signal = 'view' | 'sort' | 'selection' | 'columns' | 'active' | 'range';
type Idle = (state: { rows: () => number; modules: Record<string, unknown> }) => unknown;

const none: Idle = () => undefined;
const no: Idle = () => false;
const list: Idle = () => [];
/** What a module gives while no grid is mounted: its values, and the answers to its questions. */
const IDLE: Record<string, { values?: Record<string, Idle>; queries?: Record<string, Idle> }> = {
	edit: { values: { canUndo: no, canRedo: no, changes: list } },
	ranges: { values: { selected: list, summary: none }, queries: { read: list, copy: () => '' } },
	expansion: {
		values: { groupBy: list, groupable: list, expanded: () => true, messages: none },
		queries: { isExpanded: no, list, at: none, aggregate: none }
	},
	details: { values: { keys: list }, queries: { isOpen: no } },
	sorting: { values: { descriptors: list } },
	filtering: {
		values: { model: none, count: (s) => s.rows(), active: no, quick: () => '' },
		queries: { filterable: no }
	},
	menus: { values: { order: list } },
	pagination: {
		values: {
			page: () => 1,
			pageSize: () => 50,
			pageCount: (s) => Math.max(1, Math.ceil(s.rows() / 50)),
			total: (s) => s.rows(),
			totalKnown: () => true,
			from: (s) => Math.min(1, s.rows()),
			to: (s) => Math.min(50, s.rows()),
			locale: none
		}
	},
	transactions: {},
	notes: {},
	exports: {},
	pivot: {
		values: {
			active: no,
			model: () => ({}),
			fields: list,
			busy: no,
			result: none,
			grid: none,
			controller: none
		},
		queries: { values: list, drill: none }
	},
	chart: { values: { model: () => ({}), isOpen: no, controller: none } },
	names: { values: { columns: () => ({}), groups: () => ({}) } },
	copies: { values: { list } },
	calculated: { values: { list } },
	shownValues: { values: { all: () => ({}) }, queries: { get: none } },
	groupEdit: {},
	finder: { values: { text: () => '', count: () => 0, current: () => 0, busy: no } },
	formulas: {
		values: { sheet: (s) => s.modules.formulas, active: none, editing: no, bar: none },
		queries: { get: none }
	}
};

function fail(name: string): never {
	throw new Error(
		`[Grid]: \`grid.${name}()\` needs a mounted grid. Call it from an event or an effect, ` +
			'after `<Grid {grid}>` mounts and before it goes away.'
	);
}

function create(input: unknown, modules: Record<string, unknown>, columns: unknown): object {
	const read = (typeof input === 'function' ? input : () => input) as () => unknown;
	const ownColumns = (typeof columns === 'function' ? columns : () => columns) as () =>
		readonly unknown[] | undefined;
	// A writable derived: rows that the user moved stay until the items of the application change.
	let items = $derived(read());
	let api: GridApi<unknown> | undefined = $state.raw();
	const changes = $state({ view: 0, sort: 0, selection: 0, columns: 0, active: 0, range: 0 });
	let claimed = false;
	/** `true` after the application read `grid.range`: only then the scroll has a cost. */
	let ranged = false;

	const bump = (signal: Signal) => untrack(() => changes[signal]++);
	/** The grid, for a read that must run again when one of these changes. */
	const now = (...signals: Signal[]) => {
		for (const signal of signals) void changes[signal];
		return api;
	};
	const rows = () => (items as { length: number }).length;
	const state = { rows, modules };
	const server = () => !!(untrack(read) as { wiring?: unknown }).wiring;

	/** A method that goes to the grid of the moment of the call. */
	const action =
		(
			name: string,
			get: (live: GridApi<unknown>) => unknown,
			self: (live: GridApi<unknown>) => unknown
		) =>
		(...args: unknown[]) =>
			untrack(() => {
				// A grid far from the view did not start yet: a call starts it.
				if (!api) link.begin?.();
				const live = api;
				if (!live) fail(name);
				return (get(live) as (...args: unknown[]) => unknown).apply(self(live), args);
			});

	const handle: Record<string | symbol, unknown> = {};
	const getter = (name: string, get: () => unknown) =>
		Object.defineProperty(handle, name, { get, enumerable: true });

	getter('mounted', () => !!api);
	getter('items', () => items);

	// The state of the grid: the signals that change it, and its value without a grid.
	const values: Record<string, [Signal[], () => unknown]> = {
		count: [['view'], rows],
		sourceLength: [['view'], rows],
		sort: [['sort'], () => undefined],
		selection: [['selection', 'view'], () => new Set<Key>()],
		selectedRows: [['selection', 'view'], () => []],
		columns: [['columns'], () => []],
		visibleColumns: [['columns'], () => []],
		columnLayout: [['columns'], () => []],
		hiddenColumns: [['columns'], () => []],
		columnWidths: [['columns'], () => new Map()],
		active: [['active', 'view'], () => ({ header: true, column: undefined })],
		range: [['range', 'view'], () => [0, 0]]
	};
	for (const [name, [signals, idle]] of Object.entries(values))
		getter(name, () => {
			if (name === 'range') ranged = true;
			const live = now(...signals);
			return live ? live[name as keyof typeof live] : idle();
		});

	const rowAt = (p: number) => {
		const data = items as readonly unknown[] | Source<unknown>;
		return Array.isArray(data) ? data[p] : (data as Source<unknown>).row(p);
	};
	// The questions about the rows: each one has an answer without a grid.
	const queries: Record<string, (...args: never[]) => unknown> = {
		rowAt,
		rowByKey: () => undefined,
		indexOfKey: () => -1,
		locate: () => undefined,
		valueAt: () => undefined,
		textAt: () => '',
		isSectionAt: () => false,
		isDisabledAt: () => false,
		isSelectedAt: () => false,
		isSelectableAt: () => false,
		keyAt: () => fail('keyAt')
	};
	for (const [name, idle] of Object.entries(queries))
		handle[name] = (...args: never[]) => {
			const live = now('view', 'selection', 'columns');
			return live
				? (live[name as 'rowAt'] as (...args: never[]) => unknown)(...args)
				: idle(...args);
		};

	for (const name of [
		'focus',
		'focusRow',
		'scrollToRow',
		'scrollToIndex',
		'setSort',
		'toggleSort',
		'selectAll',
		'clearSelection',
		'setFilter',
		'setSelectedKeys',
		'find',
		'setHiddenColumns',
		'setColumnWidth',
		'autoSizeColumn',
		'setColumnWidths',
		'pressRow',
		'announce',
		'withAllRows',
		'refresh'
	] as const)
		handle[name] = action(
			name,
			(live) => live[name],
			(live) => live
		);

	/** The member of one module: an object that is the same before, while and after the grid is mounted. */
	function part(name: string): object {
		const { values = {}, queries = {} } = IDLE[name];
		const made: Record<string, unknown> = Object.create(null);
		const own = (live: GridApi<unknown>) =>
			live[name as keyof typeof live] as unknown as Record<string, unknown>;
		return new Proxy(Object.create(null) as object, {
			get(_, key) {
				// `then`: an `await` of the member must not call a method.
				if (typeof key !== 'string' || key === 'then') return undefined;
				const live = now('view', 'columns');
				if (Object.hasOwn(values, key)) return live ? own(live)[key] : values[key](state);
				if (live && !Object.hasOwn(queries, key) && typeof own(live)[key] !== 'function')
					return own(live)[key];
				let method = made[key];
				if (!method) {
					const full = `${name}.${key}`;
					method = Object.hasOwn(queries, key)
						? (...args: unknown[]) => {
								const grid = now('view', 'columns');
								return grid
									? (own(grid)[key] as (...args: unknown[]) => unknown)(...args)
									: queries[key](state);
							}
						: action(full, (grid) => own(grid)[key], own);
					made[key] = method;
				}
				return method;
			}
		});
	}

	const given = new Set(
		Object.keys(modules)
			.filter((name) => modules[name])
			.map((name) => MEMBERS[name])
	);
	for (const name of new Set(Object.values(MEMBERS))) {
		const fromServer = name === 'expansion' || name === 'transactions';
		if (!given.has(name) && !fromServer) continue;
		const member =
			name === 'print'
				? action(
						'print',
						(live) => live.print,
						(live) => live
					)
				: part(name);
		getter(name, () => (given.has(name) || server() ? member : undefined));
	}

	/** Tells the handle what changed in the grid. */
	const watch = (host: PluginHost<unknown>) => {
		let sort: unknown;
		let shown = '';
		let others = new Set<Key>();
		const root = host.root;
		const moved = () => bump('active');
		const changed = () => bump('view');
		root.addEventListener('focusin', moved);
		// The module of transactions changes rows in place.
		root.addEventListener('hkg-rows', changed);
		return {
			shape(view: Uint32Array | null) {
				changed();
				return view;
			},
			paint() {
				if (host.sort() !== sort) {
					sort = host.sort();
					bump('sort');
				}
				if (!ranged) return;
				const g = host.geometry,
					y = root.scrollTop,
					next = `${g.rowAt(y)} ${g.rowAt(y + g.height)}`;
				if (next !== shown) {
					shown = next;
					bump('range');
				}
			},
			laid: () => bump('columns'),
			pick(
				next: Parameters<NonNullable<ReturnType<GridPlugin>['pick']>>[0],
				off: Set<Key>,
				_replace: boolean,
				current: typeof next
			): [typeof next, Set<Key>] {
				if (
					!next.equals(current) ||
					off.size !== others.size ||
					[...off].some((key) => !others.has(key))
				) {
					others = new Set(off);
					bump('selection');
				}
				return [next, off];
			},
			api: {},
			destroy() {
				root.removeEventListener('focusin', moved);
				root.removeEventListener('hkg-rows', changed);
			}
		};
	};

	const link: HandleLink = {
		api: () => api,
		items: () => items,
		setItems: (next) => {
			items = next;
		},
		modules,
		columns: ownColumns,
		claim() {
			if (claimed)
				throw new Error(
					'[Grid]: this handle is already in a different <Grid>. Call `gridFor` one time for each grid.'
				);
			claimed = true;
			return () => {
				claimed = false;
				api = undefined;
			};
		},
		attach: (next) => {
			api = next;
		},
		watch
	};
	handle[LINK] = link;
	return handle;
}

/**
 * Makes the handle of a grid. It exists from the start, so it needs no `$state` and no `bind:`. It holds the
 * items and the modules, and `<Grid {grid}>` reads them from it.
 *
 * ```ts
 * const grid = gridFor(() => orders, { exporting });
 * // <Grid {grid} {columns} aria-label="Orders" />
 * // <button onclick={() => grid.exports.xlsx()}>Excel</button>
 * ```
 *
 * If the items come from state, a prop or a `$derived`, give a function. The type of the handle has the
 * members of the modules that you pass, and no other. Its values are reactive. Before the mount they are
 * empty, and a method that does something throws.
 *
 * With `columns`, the methods also accept the ids that are not fields, and `<Grid>` takes the columns from
 * the handle. Without modules, give them as the second argument: `gridFor(orders, columns)`.
 */
export function gridFor<S extends ItemsInput, const E extends AnyColumn<RowOf<S>>>(
	items: S,
	columns:
		| (ColumnList<E> & ColumnOptions<E, Record<never, never>>)
		| (() => ColumnList<E> & ColumnOptions<E, Record<never, never>>)
): GridHandle<RowOf<S>, Record<never, never>, E, IsServer<S>, Read<S>>;
export function gridFor<S extends ItemsInput, M extends object = Record<never, never>>(
	items: S,
	modules?: M & Modules<M, RowOf<S>>
): GridHandle<RowOf<S>, M, never, IsServer<S>, Read<S>>;
export function gridFor<
	S extends ItemsInput,
	M extends object,
	// `const` keeps the texts of options that are objects, such as `{ type: 'set' }`.
	const E extends AnyColumn<RowOf<S>>
>(
	items: S,
	modules: M & Modules<M, RowOf<S>>,
	columns: (ColumnList<E> & ColumnOptions<E, M>) | (() => ColumnList<E> & ColumnOptions<E, M>)
): GridHandle<RowOf<S>, M, E, IsServer<S>, Read<S>>;
export function gridFor(items: unknown, modules: object = {}, columns?: unknown): object {
	// Without modules, the columns can be the second argument.
	return Array.isArray(modules) || typeof modules === 'function'
		? create(items, {}, modules)
		: create(items, modules as Record<string, unknown>, columns);
}
