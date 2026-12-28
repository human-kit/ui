/**
 * The state that a person gives a grid, as a value that JSON can hold: the order and the width of the
 * columns, which ones show and stay at a side, the sort, the filter and the groups. `parse` reads a value
 * that nobody checked, and tells what it did not take.
 */
import type { Direction, SortDescriptor, Width } from '../core.js';
import type { Expansion } from './flat.js';
import type {
	CalculatedColumn,
	CalculatedId,
	ColumnCopy,
	ColumnNames,
	CopyId,
	ShowValuesAs,
	ShownValues
} from '../user-columns.js';

export const STATE_VERSION = 1;

type Side = 'left' | 'right';

/** The open panel of the side bar, and its width in pixels. */
export type SideBarState = { open: string | null; width?: number };

/** What the user can add and change in the columns. Each one has the name of its prop of `<Grid>`. */
type UserColumns<I extends string> = {
	columnNames?: ColumnNames<I>;
	columnGroupNames?: ColumnNames;
	columnCopies?: ColumnCopy<I>[];
	calculatedColumns?: CalculatedColumn<I>[];
	shownValues?: ShownValues<I>;
};

/** The JSON of a state. */
export type GridState<I extends string = string, F = unknown> = {
	version: typeof STATE_VERSION;
	/** In the order of the grid. */
	columns: {
		id: I;
		width?: Width;
		hidden?: boolean;
		pin?: Side;
		/** The name that the user gave. */
		name?: string;
		/** How its values show, when the user chose it. */
		showAs?: ShowValuesAs | null;
	}[];
	/** The names that the user gave to column groups. Only when `save` got them. */
	columnGroupNames?: ColumnNames;
	/** The copies of columns. Only when `save` got them. */
	columnCopies?: ColumnCopy<I>[];
	/** The calculated columns. Only when `save` got them. */
	calculatedColumns?: CalculatedColumn<I>[];
	sort: SortDescriptor<I>[];
	filter: F | null;
	groups: I[];
	expanded: Expansion;
	/** The collapsed header groups. Only when `save` got them. */
	collapsedColumnGroups?: string[];
	/** The rows on each page. Only when `save` got it. */
	pageSize?: number | 'auto';
	/** Only when `save` got it. */
	sideBar?: SideBarState;
};

/** The state as the parts of an application have it. `L` is the ids that a group level can have. */
export type StateValues<
	I extends string,
	F,
	L extends string = I,
	G extends string = string
> = UserColumns<I> & {
	order: I[];
	widths: Map<I, Width>;
	hidden: I[];
	pinned: Record<Side, I[]>;
	sort: SortDescriptor<I>[];
	filter: F | null;
	groups: L[];
	expanded: Expansion;
	/** Only when the input has them, so the first values of the application stay without them. */
	collapsedColumnGroups?: G[];
	pageSize?: number | 'auto';
	sideBar?: SideBarState;
};

export type StateInput<I extends string, F, G extends string = string> = UserColumns<I> & {
	order?: Iterable<I>;
	widths?: Iterable<readonly [I, Width]>;
	hidden?: Iterable<I>;
	pinned?: { left?: Iterable<I>; right?: Iterable<I> };
	sort?: SortDescriptor<I> | readonly SortDescriptor<I>[];
	filter?: F | null;
	/** Takes each text, such as the `groupBy` of a grid. `parse` drops a level that has no column. */
	groups?: Iterable<I | (string & {})>;
	expanded?: Expansion;
	collapsedColumnGroups?: Iterable<G>;
	pageSize?: number | 'auto';
	sideBar?: SideBarState;
};

/** One part of the input that the state does not have. */
export type Dropped = {
	part:
		| 'state'
		| 'version'
		| 'columns'
		| 'sort'
		| 'filter'
		| 'groups'
		| 'expanded'
		| 'collapsedColumnGroups'
		| 'pageSize'
		| 'sideBar'
		| 'columnGroupNames'
		| 'columnCopies'
		| 'calculatedColumns';
	reason: 'unknown-column' | 'invalid' | 'duplicate' | 'too-large';
	/** The column, when the input names one. */
	id?: string;
};

/** A column of the grid, or its id. */
export type StateColumnSource = string | { id?: string; accessorKey?: string };
type IdOf<E> = E extends string
	? E
	: E extends { id: infer I extends string }
		? I
		: E extends { accessorKey: infer K extends string }
			? K
			: never;

/** A column with no value cannot group, so it is not a level. */
type LevelOf<E, I extends string> = string extends I
	? I
	: E extends string
		? E
		: E extends { accessorKey: string } | { accessor: unknown }
			? IdOf<E> & I
			: never;

/** Groups of columns, with the ids of the groups inside them. */
type Bands<G extends string> = readonly { id: G; columns: readonly unknown[] }[];

const bandIds = (groups: readonly unknown[]): string[] =>
	groups.flatMap((g) =>
		isRecord(g) && Array.isArray(g.columns)
			? [String(g.id), ...bandIds(g.columns as unknown[])]
			: []
	);

const MAX_TEXT = 1 << 20;
const MAX_LIST = 100_000;
const MAX_DEPTH = 32;

const isRecord = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

const isWidth = (v: unknown): v is Width =>
	typeof v === 'number'
		? v >= 0 && v <= 1e6
		: typeof v === 'string' && v.length < 16 && /^\d+(\.\d+)?(px|%|fr)?$/.test(v);

const isDirection = (v: unknown): v is Direction => v === 'ascending' || v === 'descending';

const isText = (v: unknown): v is string =>
	typeof v === 'string' && v.length > 0 && v.length <= 200;

const oneOf = (v: unknown, list: readonly string[]) => typeof v === 'string' && list.includes(v);
const MODES = [
	'percentOfTotal',
	'percentOfParent',
	'difference',
	'percentDifference',
	'runningTotal',
	'percentRunningTotal',
	'rank'
];

/** `undefined` for a value that is not one. `null` shows the value. */
function readShowAs(v: unknown): ShowValuesAs | null | undefined {
	if (v === null || oneOf(v, MODES)) return v as ShowValuesAs | null;
	if (!isRecord(v) || !oneOf(v.as, MODES)) return undefined;
	const { as, from, order, decimals } = v;
	return {
		as,
		...(oneOf(from, ['previous', 'first']) && { from }),
		...(oneOf(order, ['ascending', 'descending']) && { order }),
		...(isDigits(decimals) && { decimals })
	} as ShowValuesAs;
}
const isDigits = (v: unknown) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 10;

/** Reads the columns that the user made. It adds their ids to `ids`. */
function readUserColumns(
	data: Record<string, unknown>,
	ids: Set<string>,
	values: object,
	list: (part: Dropped['part'], value: unknown) => unknown[],
	drop: (part: Dropped['part'], reason: Dropped['reason'], id?: unknown) => void
) {
	const out = values as UserColumns<string>;
	const calculated: CalculatedColumn<string>[] = [];
	for (const item of list('calculatedColumns', data.calculatedColumns)) {
		const c = isRecord(item) ? item : {};
		const { id, header, expression, format, decimals, currency, aggregate, after, readOnly } = c;
		if (
			!isText(id) ||
			!id.startsWith('calc:') ||
			!isText(header) ||
			typeof expression !== 'string' ||
			expression.length > 8192
		)
			drop('calculatedColumns', 'invalid');
		else if (ids.has(id)) drop('calculatedColumns', 'duplicate', id);
		else {
			ids.add(id);
			calculated.push({
				id: id as CalculatedId,
				header,
				expression,
				...(oneOf(format, ['auto', 'number', 'integer', 'percent', 'currency', 'text']) && {
					format
				}),
				...(isDigits(decimals) && { decimals }),
				...(typeof currency === 'string' && /^[A-Za-z]{3}$/.test(currency) && { currency }),
				...(oneOf(aggregate, ['sum', 'avg', 'min', 'max', 'count']) && { aggregate }),
				...(isText(after) && { after }),
				...(readOnly === true && { readOnly })
			} as CalculatedColumn<string>);
		}
	}
	if (data.calculatedColumns !== undefined) out.calculatedColumns = calculated;
	const copies: ColumnCopy<string>[] = [];
	for (const item of list('columnCopies', data.columnCopies)) {
		const { id, of } = isRecord(item) ? item : ({} as Record<string, unknown>);
		if (!isText(id) || !isText(of) || !id.startsWith(`${of}~`) || !/~\d+$/.test(id))
			drop('columnCopies', 'invalid');
		else if (!ids.has(of)) drop('columnCopies', 'unknown-column', of);
		else if (ids.has(id)) drop('columnCopies', 'duplicate', id);
		else {
			ids.add(id);
			copies.push({ id: id as CopyId<string>, of });
		}
	}
	if (data.columnCopies !== undefined) out.columnCopies = copies;
	const { columnGroupNames } = data;
	if (columnGroupNames !== undefined) {
		if (!isRecord(columnGroupNames)) drop('columnGroupNames', 'invalid');
		else {
			const names: Record<string, string> = {};
			for (const [id, name] of Object.entries(columnGroupNames).slice(0, 1000)) {
				// A key such as `__proto__` would change the object, not add an entry.
				if (isText(name) && id !== '__proto__') names[id] = name;
				else drop('columnGroupNames', 'invalid');
			}
			out.columnGroupNames = names;
		}
	}
}

/** `bigint` as text, a date as its ISO text and a set as a list. */
const plain = <T>(value: T): T =>
	JSON.parse(
		JSON.stringify(value, (_, v: unknown) =>
			typeof v === 'bigint' ? String(v) : v instanceof Set ? [...v] : v
		)
	) as T;

/**
 * Reads and writes the state of a grid with these columns. The ids of the columns are the ids of the
 * state. `filter` checks the filter, for example with `parseFilter`, and gives it its type.
 */
export function defineState<
	const C extends readonly StateColumnSource[],
	F = unknown,
	G extends string = string,
	U extends boolean = false
>(
	columns: C,
	options: {
		/** The header groups of the grid. With them, `parse` drops the ids that no group has. */
		columnGroups?: Bands<G>;
		filter?: (input: unknown) => F | undefined;
		/** Fields that a filter can use and that have no column. */
		fields?: readonly string[];
		/** For a grid with `duplicating` or `calculating`: the ids of those columns are also ids. */
		userColumns?: U;
	} = {}
) {
	type Own = IdOf<C[number]>;
	type I = Own | (U extends true ? CopyId<Own> | CalculatedId : never);
	type L = LevelOf<C[number], Own> | Exclude<I, Own>;
	const ids = columns.map((c) =>
		typeof c === 'string' ? c : (c.id ?? c.accessorKey ?? '')
	) as I[];
	const known = new Set<string>(ids);
	const bands = options.columnGroups && new Set(bandIds(options.columnGroups));
	const filterable = new Set<string>([...ids, ...(options.fields ?? [])]);

	const save = ({
		order = [],
		widths = [],
		hidden = [],
		pinned = {},
		sort = [],
		filter = null,
		groups = [],
		expanded = true,
		collapsedColumnGroups,
		pageSize,
		sideBar,
		columnNames,
		columnGroupNames,
		columnCopies,
		calculatedColumns,
		shownValues
	}: StateInput<NoInfer<I>, NoInfer<F>, NoInfer<G>> = {}): GridState<I, F> => {
		const width = new Map(widths);
		const out = new Set(hidden);
		const left = new Set(pinned.left);
		const right = new Set(pinned.right);
		return {
			version: STATE_VERSION,
			columns: [
				...new Set([
					...order,
					...ids,
					...((columnCopies ?? []).map((c) => c.id) as I[]),
					...((calculatedColumns ?? []).map((c) => c.id) as I[])
				])
			].map((id) => ({
				id,
				...(columnNames?.[id] ? { name: columnNames[id] } : {}),
				...(shownValues && id in shownValues ? { showAs: plain(shownValues[id]) } : {}),
				...(width.has(id) ? { width: width.get(id) } : {}),
				...(out.has(id) ? { hidden: true } : {}),
				...(left.has(id)
					? { pin: 'left' as const }
					: right.has(id)
						? { pin: 'right' as const }
						: {})
			})),
			sort: (Array.isArray(sort) ? sort : [sort]) as SortDescriptor<I>[],
			filter: plain(filter) as F | null,
			groups: [...groups] as I[],
			expanded: plain(expanded),
			...(collapsedColumnGroups && { collapsedColumnGroups: [...collapsedColumnGroups] }),
			...(pageSize !== undefined && { pageSize }),
			...(sideBar && { sideBar: { ...sideBar } }),
			...(columnGroupNames && { columnGroupNames: { ...columnGroupNames } }),
			...(columnCopies && { columnCopies: columnCopies.map((c) => ({ ...c })) as ColumnCopy<I>[] }),
			...(calculatedColumns && { calculatedColumns: calculatedColumns.map((c) => ({ ...c })) })
		};
	};

	const parse = (input: unknown): { values: StateValues<I, F, L, G>; dropped: Dropped[] } => {
		const dropped: Dropped[] = [];
		const values: StateValues<I, F, L, G> = {
			order: [...ids],
			widths: new Map(),
			hidden: [],
			pinned: { left: [], right: [] },
			sort: [],
			filter: null,
			groups: [],
			expanded: true
		};
		const drop = (part: Dropped['part'], reason: Dropped['reason'], id?: unknown) => {
			if (dropped.length < 1000)
				dropped.push(
					typeof id === 'string' ? { part, reason, id: id.slice(0, 200) } : { part, reason }
				);
		};
		const result = { values, dropped };
		let data = input;
		if (typeof data === 'string') {
			if (data.length > MAX_TEXT) return (drop('state', 'too-large'), result);
			try {
				data = JSON.parse(data);
			} catch {
				return (drop('state', 'invalid'), result);
			}
		}
		// Nothing saved is not a problem.
		if (data === null || data === undefined) return result;
		if (!isRecord(data)) return (drop('state', 'invalid'), result);
		if (data.version !== STATE_VERSION) return (drop('version', 'invalid'), result);

		const list = (part: Dropped['part'], value: unknown): unknown[] => {
			if (value === undefined) return [];
			if (!Array.isArray(value)) return (drop(part, 'invalid'), []);
			if (value.length > MAX_LIST) return (drop(part, 'too-large'), []);
			return value;
		};
		// The columns of the user come first: the other parts can name them.
		const own = new Set(known);
		if (options.userColumns) readUserColumns(data, own, values, list, drop);
		/** A known id that the part does not have yet. */
		const column = (part: Dropped['part'], id: unknown, seen: Set<string>): id is I => {
			if (typeof id !== 'string') return (drop(part, 'invalid'), false);
			if (!own.has(id)) return (drop(part, 'unknown-column', id), false);
			if (seen.has(id)) return (drop(part, 'duplicate', id), false);
			seen.add(id);
			return true;
		};

		const order: I[] = [];
		const inColumns = new Set<string>();
		for (const item of list('columns', data.columns)) {
			if (!isRecord(item)) {
				drop('columns', 'invalid');
				continue;
			}
			const { id, width, hidden, pin, name, showAs } = item;
			if (!column('columns', id, inColumns)) continue;
			order.push(id);
			if (name !== undefined) {
				if (isText(name)) ((values.columnNames ??= {}) as Record<string, string>)[id] = name;
				else drop('columns', 'invalid', id);
			}
			if (showAs !== undefined) {
				const how = readShowAs(showAs);
				if (how !== undefined)
					((values.shownValues ??= {}) as Record<string, ShowValuesAs | null>)[id] = how;
				else drop('columns', 'invalid', id);
			}
			if (width !== undefined) {
				if (isWidth(width)) values.widths.set(id, width);
				else drop('columns', 'invalid', id);
			}
			if (hidden === true) values.hidden.push(id);
			if (pin === 'left' || pin === 'right') values.pinned[pin].push(id);
			else if (pin !== undefined) drop('columns', 'invalid', id);
		}
		// A new column goes after the saved ones.
		values.order = [...order, ...([...own] as I[]).filter((id) => !inColumns.has(id))];

		const inSort = new Set<string>();
		for (const item of list('sort', data.sort)) {
			if (!isRecord(item) || !isDirection(item.direction)) drop('sort', 'invalid');
			else if (column('sort', item.column, inSort))
				values.sort.push({ column: item.column, direction: item.direction });
		}

		const inGroups = new Set<string>();
		for (const id of list('groups', data.groups))
			if (column('groups', id, inGroups)) values.groups.push(id as L);

		const collapsed = new Set<string>();
		for (const id of list('collapsedColumnGroups', data.collapsedColumnGroups)) {
			if (typeof id !== 'string' || id.length > 200) drop('collapsedColumnGroups', 'invalid');
			else if (bands && !bands.has(id)) drop('collapsedColumnGroups', 'unknown-column', id);
			else collapsed.add(id);
		}
		if (data.collapsedColumnGroups !== undefined)
			values.collapsedColumnGroups = [...collapsed] as G[];
		const { pageSize } = data;
		if (pageSize === 'auto' || (Number.isSafeInteger(pageSize) && (pageSize as number) > 0))
			values.pageSize = pageSize as number | 'auto';
		else if (pageSize !== undefined) drop('pageSize', 'invalid');

		const { sideBar } = data;
		if (sideBar !== undefined) {
			const open = isRecord(sideBar) ? sideBar.open : undefined;
			const width = isRecord(sideBar) ? sideBar.width : undefined;
			if (open !== null && !(typeof open === 'string' && open.length <= 200))
				drop('sideBar', 'invalid');
			else {
				const sized = typeof width === 'number' && width > 0 && width <= 1e4;
				if (width !== undefined && !sized) drop('sideBar', 'invalid');
				values.sideBar = sized ? { open, width } : { open };
			}
		}

		const { expanded } = data;
		const level = (v: unknown): v is boolean | number =>
			typeof v === 'boolean' || (Number.isSafeInteger(v) && (v as number) >= 0);
		if (level(expanded)) values.expanded = expanded;
		else if (isRecord(expanded) && (expanded.open === undefined || level(expanded.open))) {
			values.expanded = {
				...(level(expanded.open) ? { open: expanded.open } : {}),
				toggled: list('expanded', expanded.toggled).filter((k) => typeof k === 'string')
			};
		} else if (expanded !== undefined) drop('expanded', 'invalid');

		/**
		 * The filter without the conditions of unknown columns. It never hides a row that the saved filter
		 * showed: an `or` or a `not` that loses a part goes away whole.
		 */
		const prune = (node: unknown, depth: number): { node: unknown; whole: boolean } | null => {
			if (depth > MAX_DEPTH) return (drop('filter', 'too-large'), null);
			if (!isRecord(node)) return (drop('filter', 'invalid'), null);
			const group = node.and !== undefined ? 'and' : node.or !== undefined ? 'or' : null;
			if (group) {
				const children = node[group];
				if (!Array.isArray(children) || children.length > MAX_LIST)
					return (drop('filter', 'invalid'), null);
				const kept = children.map((child) => prune(child, depth + 1));
				const whole = kept.every((k) => k?.whole);
				if (group === 'or' && !whole) return null;
				return { node: { [group]: kept.flatMap((k) => (k ? [k.node] : [])) }, whole };
			}
			if (node.not !== undefined) {
				const inner = prune(node.not, depth + 1);
				return inner?.whole ? { node: { not: inner.node }, whole: true } : null;
			}
			if (node.quick !== undefined) {
				if (typeof node.quick !== 'string') return (drop('filter', 'invalid'), null);
				if (node.fields === undefined) return { node: { quick: node.quick }, whole: true };
				const given = list('filter', node.fields);
				const fields = given.filter((f) => {
					if (typeof f === 'string' && filterable.has(f)) return true;
					drop('filter', 'unknown-column', f);
					return false;
				});
				// With fewer fields the text is in fewer places, which can hide rows.
				return fields.length === given.length
					? { node: { quick: node.quick, fields }, whole: true }
					: null;
			}
			const { field, op, value } = node;
			if (typeof field !== 'string' || typeof op !== 'string')
				return (drop('filter', 'invalid'), null);
			if (!filterable.has(field) && !own.has(field))
				return (drop('filter', 'unknown-column', field), null);
			return {
				node: value === undefined ? { field, op } : { field, op, value },
				whole: true
			};
		};
		if (data.filter !== null && data.filter !== undefined) {
			const pruned = prune(data.filter, 0);
			if (pruned) {
				let filter: F | undefined;
				try {
					filter = options.filter ? options.filter(pruned.node) : (pruned.node as F);
				} catch {
					filter = undefined;
				}
				if (filter === undefined) drop('filter', 'invalid');
				else values.filter = filter;
			}
		}
		return result;
	};

	return { columns: ids as readonly I[], save, parse };
}
