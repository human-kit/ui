/**
 * Rows of a server in the grid. `serverRows` makes a source for the `items` of `<Grid>`: the sort, the
 * filters, the groups and the page of the grid travel to one `load(request)`. A grid without it does not
 * load this file.
 */
import { createSubscriber } from 'svelte/reactivity';
import {
	createServerSource,
	ServerGroup,
	type GroupKey,
	type ServerGroups,
	type ServerRequest,
	type ServerRows
} from '../data/server.js';
import type { StandardSchema } from '../data/edit.js';
import type { Field, Key } from '../data/types.js';
import type { Source } from '../source.js';
import { serverModules, type ServerLink } from './grid.js';

export type { GridServerMessages } from './messages.js';
export { en as serverEn, es as serverEs } from './messages.js';
export type {
	GroupKey,
	ServerCondition,
	ServerField,
	ServerFilter,
	ServerGroups,
	ServerRequest,
	ServerRows
} from '../data/server.js';

/**
 * The rows that the user selected, also the ones that did not load. `'include'`: these keys. `'exclude'`:
 * all the rows of the query except these keys.
 */
export type ServerSelection<K = Key> = { mode: 'include' | 'exclude'; keys: K[] };

/** The part of a request that is the same for each block. */
export type ServerRowsQuery<R = unknown> = Pick<
	ServerRequest<R>,
	'filter' | 'sort' | 'groupBy' | 'aggregates' | 'pivot'
>;

export type ServerRowsChange<R, K = Key> = {
	/** New rows. They go at `at` in the group at `groupPath`. */
	add?: readonly R[];
	/** New versions of rows that loaded. */
	update?: readonly R[];
	remove?: readonly K[];
	groupPath?: readonly GroupKey[];
	at?: number;
};

export type ServerRowSource<R, K extends Key = Key> = Source<R> & {
	/** `undefined` until the server gives it. */
	readonly total: number | undefined;
	readonly loading: boolean;
	/** The totals of all the rows, as the server gave them. */
	readonly aggregates: Readonly<Record<string, unknown>> | undefined;
	/** The names of the columns that a pivot made. */
	readonly pivotColumns: readonly string[] | undefined;
	/** The filter, the sort and the groups that the server has now. */
	readonly query: ServerRowsQuery<R>;
	/** Loads again. The rows, the scroll, the focus, the selection and the open groups stay. */
	refresh(): void;
	/** Tries again the blocks that failed. */
	retry(): void;
	/**
	 * Changes rows that loaded, without a request: for a save or for changes that the server pushes.
	 * `missing` has the keys that no loaded block has.
	 */
	apply(change: ServerRowsChange<R, K>): { missing: K[] };
	readonly selection: ServerSelection<K>;
	setSelection(selection: ServerSelection<K>): void;
	setPivot(fields: readonly Field<R>[]): void;
	/**
	 * All the rows of the query, without groups, in requests of `blockSize` rows or more. For an export of
	 * all the rows.
	 */
	fetchAll(options?: {
		signal?: AbortSignal;
		onProgress?: (loaded: number, total: number | undefined) => void;
		/** Stops with an error above this number of rows. The default is one million. */
		limit?: number;
	}): Promise<R[]>;
	/** Runs after each change of the rows or of the selection. */
	subscribe(listener: () => void): () => void;
	/** Stops all requests. */
	destroy(): void;
};

/** A function that makes a row and throws for a bad value, or a Standard Schema. */
export type ServerRowParser<R> = ((input: unknown) => R) | StandardSchema<unknown, R>;

type KeyOf<R> = R extends { id: infer I extends Key } ? I : Key;
type Known<R> = 0 extends 1 & R ? unknown : R;
type NeedsKey<R> = unknown extends R
	? unknown
	: R extends { id: Key }
		? unknown
		: { getKey: (row: R) => Key };

type Common<R, K> = {
	/** The default is the field `id`. */
	getKey?: (row: NoInfer<R>) => K;
	/** Rows of one request. The default is 100. With pages, the size of a page. */
	blockSize?: number;
	/** Blocks that stay in memory. The blocks in view always stay. The default is 20. */
	maxBlocks?: number;
	/** The number of rows before the first response. The default is one block. */
	total?: number;
	/** The default is 3. */
	retries?: number;
	/** Milliseconds before each new try. The default is 200, then 400, 800 and 5000 at most. */
	retryDelay?: (attempt: number) => number;
	/** After the last try. */
	onError?: (error: unknown, request: ServerRequest<NoInfer<R>>) => void;
	/** The selection at the start. */
	selection?: ServerSelection<NoInfer<K>>;
	onSelectionChange?: (selection: ServerSelection<NoInfer<K>>) => void;
	/**
	 * The fields of a pivot. They go to `load` as they are. The response can then give
	 * `pivotColumns`: the grid shows one column for each name, in place of the columns of the values.
	 */
	pivot?: readonly Field<NoInfer<R>>[];
	/**
	 * Reads a name of `pivotColumns`: the titles above the column, and the field of its value.
	 * The format, the align and the aggregate come from the column of that field. By default
	 * the parts of a name have a `|` between them, and the last one is the field: `"West|2024|total"`.
	 */
	pivotColumn?: (name: string) => { path: readonly string[]; field: Field<NoInfer<R>> };
};

export function serverRows<R, K extends Key = KeyOf<R>>(
	options: Common<R, K> & {
		/** Makes a row from what `load` gave. It gives the type of the rows and of the request. */
		row: ServerRowParser<R>;
		load: (
			request: ServerRequest<NoInfer<R>>,
			signal: AbortSignal
		) => Promise<ServerRows<unknown> | ServerGroups>;
	} & NeedsKey<Known<NoInfer<R>>>
): ServerRowSource<Known<R>, K>;
export function serverRows<R, K extends Key = KeyOf<R>>(
	options: Common<R, K> & {
		row?: never;
		load: (request: ServerRequest, signal: AbortSignal) => Promise<ServerRows<R> | ServerGroups>;
	} & NeedsKey<Known<NoInfer<R>>>
): ServerRowSource<Known<R>, K>;
export function serverRows(options: unknown): unknown {
	return build(options as Options);
}

type Options = Common<unknown, Key> & {
	row?: ServerRowParser<unknown>;
	load: (request: ServerRequest, signal: AbortSignal) => Promise<unknown>;
};

const LOADING = '\u0000loading:';

function parserOf(row: ServerRowParser<unknown> | undefined) {
	if (!row || typeof row === 'function') return row;
	return (input: unknown) => {
		const result = row['~standard'].validate(input);
		if (result instanceof Promise)
			throw new Error('The schema of the rows must not be asynchronous.');
		if (result.issues) throw new Error(result.issues[0]?.message ?? 'The row is not valid.');
		return result.value;
	};
}

function build(options: Options) {
	const parse = parserOf(options.row);
	const inner = createServerSource({
		...options,
		row: parse,
		groups: true,
		lazy: true,
		query: options.pivot ? { pivot: options.pivot } : undefined
	} as never) as unknown as ServerLink['inner'];
	const listeners = new Set<() => void>();
	const emit = () => {
		for (const listener of listeners) listener();
	};
	const subscribe = createSubscriber((update) => {
		listeners.add(update);
		const stop = inner.subscribe(update);
		return () => {
			listeners.delete(update);
			stop();
		};
	});
	const keyOfRow = (row: unknown): Key =>
		options.getKey ? options.getKey(row) : (row as { id: Key }).id;

	/** The selection: the keys that are in it, or the ones that are out of "all". */
	let mode: ServerSelection['mode'] = options.selection?.mode ?? 'include';
	let keys = new Set<Key>(options.selection?.keys);
	const watchers = new Set<(fromApi: boolean) => void>();
	const selection = (): ServerSelection => ({ mode, keys: [...keys] });

	const link: ServerLink = {
		inner,
		parse,
		keyOfRow,
		pivot: [...(options.pivot ?? [])],
		pivotColumn: options.pivotColumn,
		/** A change from `apply`: the grid keeps the rows that the user sees in their place. */
		moved: false,
		selection: {
			get mode() {
				return mode;
			},
			keys: () => keys,
			has: (key) => (mode === 'include' ? keys.has(key) : !keys.has(key)),
			set(next, set, fromApi) {
				if (next === mode && set.size === keys.size && [...set].every((key) => keys.has(key)))
					return false;
				mode = next;
				keys = set;
				for (const watch of watchers) watch(fromApi);
				emit();
				options.onSelectionChange?.(selection());
				return true;
			},
			watch: (watch) => {
				watchers.add(watch);
				return () => watchers.delete(watch);
			}
		},
		source: undefined as never
	};
	const modules = serverModules(link);

	/** The first position of a failed first load: the grid shows one row with the error. */
	const dead = () => inner.total === undefined && inner.status(0) === 'error';

	const source = {
		get length() {
			return dead() ? 1 : inner.length;
		},
		row(i: number) {
			const row = inner.row(i);
			return row instanceof ServerGroup ? undefined : row;
		},
		key(i: number): Key {
			const row = inner.row(i);
			if (row === undefined) return LOADING + i;
			return row instanceof ServerGroup ? 'hkg:g:' + row.key : keyOfRow(row);
		},
		value(i: number, field: string): unknown {
			const row = inner.row(i);
			return row instanceof ServerGroup
				? undefined
				: (row as Record<string, unknown> | undefined)?.[field];
		},
		indexOf(key: Key): number {
			if (typeof key === 'string' && key.startsWith(LOADING)) return Number(key.slice(9));
			let found = -1;
			inner.walk((i, row) => {
				if (found < 0 && !(row instanceof ServerGroup) && keyOfRow(row) === key) found = i;
			});
			return found;
		},
		get total() {
			subscribe();
			return inner.total;
		},
		get loading() {
			subscribe();
			return inner.loading;
		},
		get aggregates() {
			subscribe();
			return inner.aggregates;
		},
		get pivotColumns() {
			subscribe();
			return inner.pivotColumns;
		},
		get query(): ServerRowsQuery {
			subscribe();
			const { filter, sort, groupBy, aggregates, pivot } = inner.request();
			return { filter, sort, groupBy, aggregates, pivot };
		},
		refresh: () => inner.refresh(),
		retry: () => inner.retry(),
		apply(change: ServerRowsChange<unknown>) {
			link.moved = !!(change.add?.length || change.remove?.length);
			const result = inner.apply(change);
			// A row that went away is not selected.
			if (change.remove?.length && change.remove.some((key) => keys.has(key))) {
				const next = new Set(keys);
				for (const key of change.remove) next.delete(key);
				link.selection.set(mode, next, true);
			}
			return result;
		},
		get selection() {
			subscribe();
			return selection();
		},
		setSelection(next: ServerSelection) {
			link.selection.set(next.mode, new Set(next.keys), true);
		},
		setPivot(fields: readonly string[]) {
			link.pivot = [...fields];
			inner.setQuery({ ...inner.query, pivot: link.pivot });
		},
		async fetchAll({
			signal = new AbortController().signal,
			onProgress,
			limit = 1_000_000
		}: {
			signal?: AbortSignal;
			onProgress?: (loaded: number, total: number | undefined) => void;
			limit?: number;
		} = {}) {
			const query = inner.request();
			const size = Math.max(inner.blockSize, 1000);
			const rows: unknown[] = [];
			for (;;) {
				signal.throwIfAborted();
				const response = (await options.load(
					{ ...query, start: rows.length, end: rows.length + size, groupBy: [], groupPath: [] },
					signal
				)) as ServerRows<unknown>;
				signal.throwIfAborted();
				if (!Array.isArray(response?.rows))
					throw new Error('The response must have the list "rows"');
				const list = response.rows.slice(0, size);
				for (const row of list) rows.push(parse ? parse(row) : row);
				onProgress?.(rows.length, response.total);
				if (rows.length > limit) throw new RangeError(`More than ${limit} rows`);
				if (!list.length || (response.total ?? Infinity) <= rows.length) return rows;
				// A server can give fewer rows than the grid asked for only at the end.
				if (response.total === undefined && list.length < size) return rows;
			}
		},
		subscribe(listener: () => void) {
			listeners.add(listener);
			const stop = inner.subscribe(listener);
			return () => {
				listeners.delete(listener);
				stop();
			};
		},
		destroy() {
			inner.destroy();
			listeners.clear();
		}
	};
	link.source = source;
	/** The grid reads this to connect the source. */
	Object.defineProperty(source, 'wiring', { value: modules });
	// For the export of the selected rows.
	Object.defineProperty(source, 'keyOf', { value: link.keyOfRow });
	return source;
}
