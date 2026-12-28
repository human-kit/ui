/**
 * Rows that a server has. The source asks for blocks of rows through `load` as the view moves, and it
 * keeps the last ones. It does not use the network itself. A response of an old query never shows.
 */
import type { Source } from '../source.js';
import type { AggregateFor, AggregateName } from './aggregate.js';
import type { CompareOperator, FilterCondition, FilterModel, TextOperator } from './filter.js';
import type { Field, FieldOf, IsoDate, Key, Present, Scalar } from './types.js';

/** A value of a group, as JSON holds it. */
export type GroupKey = string | number | boolean | null;

/** The names of fields in a request. For a row type that is not known, any text. */
export type ServerField<R> = unknown extends R ? string : Field<R>;

/**
 * A value as JSON holds it: a date and a big integer are texts. A pair of `between` stays a pair, so the
 * filter of a request is also a `FilterModel` for `createFilter`.
 */
type Wire<V> = V extends Date
	? IsoDate
	: V extends bigint
		? `${bigint}`
		: V extends readonly unknown[]
			? { readonly [I in keyof V]: Wire<V[I]> }
			: V;
type OnWire<C> = C extends unknown
	? { readonly [K in keyof C]: K extends 'value' ? Wire<C[K]> : C[K] }
	: never;

/** One condition of a filter. With a known row type, the field tells the operators and the value. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ServerCondition<R = any> = unknown extends R
	? {
			readonly field: string;
			readonly op:
				CompareOperator | TextOperator | 'between' | 'in' | 'notIn' | 'blank' | 'notBlank';
			readonly value?: unknown;
		}
	: OnWire<FilterCondition<R>>;

/**
 * The shape of a filter. Its parameters are the field names and the conditions, so a request of one row
 * type fits where a request of any row type goes.
 */
type FilterNodes<F, C> =
	| { readonly and: readonly FilterNodes<F, C>[] }
	| { readonly or: readonly FilterNodes<F, C>[] }
	| { readonly not: FilterNodes<F, C> }
	| { readonly quick: string; readonly fields?: readonly F[] }
	| C;

/** The filter of a request. It has the shape of `FilterModel`, for a server that does not know the rows. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ServerFilter<R = any> = FilterNodes<ServerField<R>, ServerCondition<R>>;

type RequestShape<F, C> = {
	/** The first row of the block, from 0. */
	start: number;
	/** The row after the last one. */
	end: number;
	filter: FilterNodes<F, C> | null;
	sort: { field: F; direction: 'ascending' | 'descending' }[];
	groupBy: F[];
	/** The values of the groups above the rows. With fewer values than `groupBy`, give groups. */
	groupPath: GroupKey[];
	aggregates: { field: F; fn: AggregateName }[];
	pivot: F[];
};

/**
 * What `load` gets. JSON can hold it, so it can go to the server as it is. Without a row type, a request of
 * each row type fits in it.
 */
// `any`, not `unknown`: only with `any` does a function that takes each request accept the request of one row type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ServerRequest<R = any> = RequestShape<ServerField<R>, ServerCondition<R>>;

type Extra = {
	/** The number of rows or groups at this level. Without it, a short block is the last one. */
	total?: number;
	/** The totals of this level. */
	aggregates?: Readonly<Record<string, unknown>>;
	/** The names of the columns that a pivot made. */
	pivotColumns?: readonly string[];
};
export type ServerRows<R> = Extra & { rows: readonly R[]; groups?: never };
export type ServerGroups = Extra & {
	groups: readonly {
		value: GroupKey;
		/** The number of rows or groups inside. */
		count?: number;
		values?: Readonly<Record<string, unknown>>;
	}[];
	rows?: never;
};

/** The row of a group in the source. */
export class ServerGroup {
	constructor(
		/** A text that is the same for the same group. */
		readonly key: string,
		readonly path: readonly GroupKey[],
		readonly field: string,
		readonly value: GroupKey,
		readonly count: number | undefined,
		/** The aggregates that the server gave. */
		readonly values: Readonly<Record<string, unknown>>,
		readonly expanded: boolean
	) {}
	get depth(): number {
		return this.path.length - 1;
	}
}

/** For `isSection` of the grid. */
export function isServerGroup(row: unknown): row is ServerGroup {
	return row instanceof ServerGroup;
}

export type ServerQuery<R, G extends boolean = boolean> = {
	filter?: FilterModel<R> | null;
	sort?: readonly { field: Field<R>; direction?: 'ascending' | 'descending' }[];
	/** Needs the option `groups`. */
	groupBy?: G extends true ? readonly FieldOf<R, Scalar>[] : never;
	aggregates?: { readonly [K in Field<R>]?: AggregateFor<Present<R, K>> };
	pivot?: readonly FieldOf<R, Scalar>[];
};

type KeyOf<R> = R extends { id: infer I extends Key } ? I : Key;
/** A row type of `any`, for example from `response.json()`, gives `unknown`. */
type Known<R> = 0 extends 1 & R ? unknown : R;
type Entry<R, G> = G extends true ? R | ServerGroup : R;

export type ServerSource<R, G extends boolean> = Source<Entry<R, G>> & {
	/**
	 * Call it with the rows that the view shows, `to` not included. Give it to `onRangeChange` of the
	 * grid. It loads what is missing, and it stops the requests for rows that are not in view.
	 */
	view(from: number, to: number): void;
	/** A new query. The rows of the old one go away. */
	setQuery(query: ServerQuery<R, G>): void;
	readonly query: ServerQuery<R, G>;
	/** Loads again: the block of the row at `index`, or all blocks. The old rows stay until then. */
	refresh(index?: number): void;
	/** Tries again the blocks that failed. */
	retry(): void;
	status(index: number): 'loaded' | 'loading' | 'error' | 'empty';
	error(index: number): unknown;
	/** Opens or closes the group at `index`. */
	toggle(index: number): void;
	readonly expandedKeys: string[];
	setExpandedKeys(keys: Iterable<string>): void;
	/**
	 * Changes the rows that the source has, without a request. `add` and `remove` change positions, so
	 * the later blocks load again. `missing` has the keys that no loaded block has.
	 */
	apply(change: {
		add?: readonly R[];
		update?: readonly R[];
		remove?: readonly KeyOf<R>[];
		/** The group of the new rows. */
		groupPath?: readonly GroupKey[];
		/** The position of the new rows in that group. The default is 0. */
		at?: number;
	}): { missing: KeyOf<R>[] };
	/** `undefined` until the server gives it. */
	readonly total: number | undefined;
	readonly loading: boolean;
	readonly aggregates: Readonly<Record<string, unknown>> | undefined;
	readonly pivotColumns: readonly string[] | undefined;
	/** Runs after each change of the rows, one time for changes of the same moment. */
	subscribe(listener: () => void): () => void;
	/** A new object with the same rows, so that a reactive `items` prop sees the change. */
	snapshot(): Source<Entry<R, G>>;
	/** Stops all requests. */
	destroy(): void;
};

type Common<R, G> = {
	/** `true` when the server makes groups. The rows of the source can then be a `ServerGroup`. */
	groups?: G;
	/** The first query. */
	query?: ServerQuery<NoInfer<R>>;
	/** The default is the field `id`. Rows of an unknown type without `id` get their position. */
	getKey?: (row: NoInfer<R>) => Key;
	/** Rows of one request. The default is 100. */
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
	onError?: (error: unknown, request: ServerRequest) => void;
};

/** A row type without `id` needs `getKey`. An unknown row type cannot tell. */
type NeedsKey<R> = unknown extends R
	? unknown
	: R extends { id: Key }
		? unknown
		: { getKey: (row: R) => Key };

export function createServerSource<R, const G extends boolean = false>(
	options: Common<R, G> & {
		/** Makes a row from what `load` gave. It must throw for a value that is not a row. */
		row: (input: unknown) => R;
		load: (
			request: ServerRequest,
			signal: AbortSignal
		) => Promise<ServerRows<unknown> | ServerGroups>;
	} & NeedsKey<Known<NoInfer<R>>>
): ServerSource<Known<R>, G>;
export function createServerSource<R, const G extends boolean = false>(
	options: Common<R, G> & {
		row?: never;
		load: (request: ServerRequest, signal: AbortSignal) => Promise<ServerRows<R> | ServerGroups>;
	} & NeedsKey<Known<NoInfer<R>>>
): ServerSource<Known<R>, G>;
export function createServerSource(options: unknown): unknown {
	return build(options as Options);
}

type Options = Common<unknown, boolean> & {
	/** No request before the first `view`, for a module that sets the query first. */
	lazy?: boolean;
	query?: Query;
	getKey?: (row: unknown) => Key;
	row?: (input: unknown) => unknown;
	load: (request: ServerRequest, signal: AbortSignal) => Promise<unknown>;
};
type Query = {
	filter?: unknown;
	sort?: readonly { field: string; direction?: 'ascending' | 'descending' }[];
	groupBy?: readonly string[];
	aggregates?: Record<string, AggregateName | undefined>;
	pivot?: readonly string[];
};

type Block = { rows: unknown[]; stale: boolean };
type Ticket = {
	controller: AbortController;
	attempt: number;
	timer?: ReturnType<typeof setTimeout>;
};

/** The rows of one level: the top, or the inside of an open group. */
type Store = {
	id: number;
	path: GroupKey[];
	total?: number;
	/** The length before `total` is known. */
	estimate: number;
	blocks: Map<number, Block>;
	pending: Map<number, Ticket>;
	failed: Map<number, unknown>;
	/** The stores of the open groups, by their key. */
	children: Map<string, Store>;
	/** The open groups with a known position. */
	open: Map<number, Store>;
	aggregates?: Readonly<Record<string, unknown>>;
	layout?: Layout;
};
type Layout = {
	revision: number;
	length: number;
	entries: { index: number; at: number; size: number; child: Store }[];
};

const text = (value: unknown) =>
	JSON.stringify(value, (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v));
/** The value as JSON holds it: a date and a big integer become texts. */
const plain = (value: unknown): unknown => JSON.parse(text(value));
const isCount = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;

function build(options: Options) {
	let blockSize = options.blockSize ?? 100;
	const maxBlocks = options.maxBlocks ?? 20;
	const retries = options.retries ?? 3;
	const delay = options.retryDelay ?? ((attempt) => Math.min(5000, 100 * 2 ** attempt));
	const getKey = options.getKey ?? ((row: unknown) => (row as { id?: Key }).id);
	let query: Query = options.query ?? {};
	let queryText = text(query);
	let stores = 0;
	const newStore = (path: GroupKey[], estimate: number): Store => ({
		id: stores++,
		path,
		estimate,
		blocks: new Map(),
		pending: new Map(),
		failed: new Map(),
		children: new Map(),
		open: new Map()
	});
	let root = newStore([], options.total ?? blockSize);
	const expanded = new Set<string>();
	/** The blocks of all stores, the last used one at the end. */
	const used = new Map<string, [Store, number]>();
	let visible = new Set<string>();
	let range: [number, number] = [0, 0];
	/** A row whose block stays, such as the one with the focus. */
	let held = -1;
	let revision = 0;
	let pivotColumns: readonly string[] | undefined;
	let destroyed = false;
	const listeners = new Set<() => void>();
	let notifying = false;

	const notify = () => {
		revision++;
		if (notifying) return;
		notifying = true;
		// Not at once: the grid can call `view` while it writes its rows.
		queueMicrotask(() => {
			notifying = false;
			for (const listener of listeners) listener();
		});
	};

	const groupFields = () => query.groupBy ?? [];
	const isGroupLevel = (store: Store) => store.path.length < groupFields().length;
	const ownLength = (store: Store) => store.total ?? store.estimate;
	const pathKey = (path: readonly GroupKey[]) =>
		JSON.stringify([groupFields().slice(0, path.length), path]);

	const layoutOf = (store: Store): Layout => {
		if (store.layout?.revision === revision) return store.layout;
		const own = ownLength(store);
		let extra = 0;
		const entries = [...store.open]
			.filter(([index]) => index < own)
			.sort((a, b) => a[0] - b[0])
			.map(([index, child]) => {
				const size = layoutOf(child).length;
				const entry = { index, at: index + extra, size, child };
				extra += size;
				return entry;
			});
		return (store.layout = { revision, length: own + extra, entries });
	};

	/** The level and the position in it of a row of the flat list. */
	const locate = (i: number): { store: Store; index: number } | null => {
		let store = root;
		if (!(i >= 0 && i < layoutOf(root).length)) return null;
		for (;;) {
			const { entries } = layoutOf(store);
			let low = 0;
			for (let high = entries.length; low < high;) {
				const middle = (low + high) >> 1;
				if (entries[middle].at < i) low = middle + 1;
				else high = middle;
			}
			const entry = entries[low - 1];
			if (!entry) return { store, index: i };
			if (i > entry.at + entry.size)
				return { store, index: entry.index + i - entry.at - entry.size };
			i -= entry.at + 1;
			store = entry.child;
		}
	};

	const rowAt = (i: number): unknown => {
		const found = locate(i);
		if (!found) return undefined;
		const { store, index } = found;
		return store.blocks.get(Math.floor(index / blockSize))?.rows[index % blockSize];
	};

	const stop = (store: Store, b: number) => {
		const ticket = store.pending.get(b);
		if (!ticket) return;
		store.pending.delete(b);
		clearTimeout(ticket.timer);
		ticket.controller.abort();
	};
	const each = (store: Store, run: (store: Store) => void) => {
		run(store);
		for (const child of store.children.values()) each(child, run);
	};
	const stopAll = (store: Store) =>
		each(store, (s) => {
			for (const b of [...s.pending.keys()]) stop(s, b);
		});

	const drop = (store: Store, b: number) => {
		store.blocks.delete(b);
		used.delete(`${store.id}:${b}`);
	};
	const touch = (store: Store, b: number) => {
		const name = `${store.id}:${b}`;
		used.delete(name);
		used.set(name, [store, b]);
	};
	const evict = () => {
		if (used.size <= maxBlocks) return;
		const found = held < 0 ? null : locate(held);
		const keep = found && `${found.store.id}:${Math.floor(found.index / blockSize)}`;
		for (const [name, [store, b]] of used) {
			if (used.size <= maxBlocks) break;
			if (!visible.has(name) && name !== keep) drop(store, b);
		}
	};

	const request = (store: Store, b: number): ServerRequest => {
		const aggregates = Object.entries(query.aggregates ?? {}).flatMap(([field, fn]) =>
			fn ? [{ field, fn }] : []
		);
		return {
			start: b * blockSize,
			end: (b + 1) * blockSize,
			filter: plain(query.filter ?? null) as ServerFilter | null,
			sort: (query.sort ?? []).map((s) => ({
				field: s.field,
				direction: s.direction ?? 'ascending'
			})),
			groupBy: [...groupFields()],
			groupPath: [...store.path],
			aggregates,
			pivot: [...(query.pivot ?? [])]
		};
	};

	/** The group at `index` is open: its store gets that position. */
	const attach = (store: Store, index: number, group: ServerGroup) => {
		let child = store.children.get(group.key);
		if (!child) {
			const leaf = group.path.length === groupFields().length;
			// The count of a group is the length of its rows until the first response.
			const estimate = leaf && isCount(group.count) && group.count > 0 ? group.count : 1;
			child = newStore([...group.path], estimate);
			store.children.set(group.key, child);
		}
		for (const [at, other] of store.open) if (other === child) store.open.delete(at);
		store.open.set(index, child);
	};

	/** The rows of a response. It throws for a response that does not fit the request. */
	const read = (store: Store, response: unknown): unknown[] => {
		const data = response as Partial<{ rows: unknown; groups: unknown }> | null;
		const grouped = isGroupLevel(store);
		const list = grouped ? data?.groups : data?.rows;
		if (!Array.isArray(list))
			throw new Error(`The response must have the list "${grouped ? 'groups' : 'rows'}"`);
		const slice = list.slice(0, blockSize);
		if (!grouped) return options.row ? slice.map((input) => options.row!(input)) : slice;
		const field = groupFields()[store.path.length];
		return (slice as ServerGroups['groups']).map((given) => {
			const path = [...store.path, given.value];
			const key = pathKey(path);
			return new ServerGroup(
				key,
				path,
				field,
				given.value,
				given.count,
				given.values ?? {},
				expanded.has(key)
			);
		});
	};

	const receive = (store: Store, b: number, response: unknown, rows: unknown[]) => {
		const { total, aggregates, pivotColumns: names } = response as Extra;
		const start = b * blockSize;
		if (isCount(total)) store.total = Math.max(total, start + rows.length);
		else if (rows.length < blockSize) store.total = start + rows.length;
		else {
			store.total = undefined;
			store.estimate = Math.max(store.estimate, start + 2 * blockSize);
		}
		if (aggregates) store.aggregates = aggregates;
		if (names) pivotColumns = names;
		store.blocks.set(b, { rows, stale: false });
		const length = ownLength(store);
		for (const other of [...store.blocks.keys()])
			if (other * blockSize >= length && other !== b) drop(store, other);
		if (isGroupLevel(store)) {
			for (const index of [...store.open.keys()])
				if (index >= start && index < start + blockSize) store.open.delete(index);
			rows.forEach((row, i) => {
				const group = row as ServerGroup;
				if (group.expanded) attach(store, start + i, group);
			});
		}
		touch(store, b);
		evict();
	};

	const run = (store: Store, b: number, ticket: Ticket) => {
		const sent = request(store, b);
		/** A response counts only when no newer request, query or change replaced its own. */
		const current = () => store.pending.get(b) === ticket;
		const fail = (error: unknown) => {
			store.pending.delete(b);
			store.failed.set(b, error);
			notify();
			options.onError?.(error, sent);
		};
		new Promise((resolve) => resolve(options.load(sent, ticket.controller.signal))).then(
			(response) => {
				if (!current()) return;
				let rows: unknown[];
				try {
					rows = read(store, response);
				} catch (error) {
					// The same response would fail again.
					return fail(error);
				}
				store.pending.delete(b);
				receive(store, b, response, rows);
				notify();
				ensure();
			},
			(error: unknown) => {
				if (!current()) return;
				if (ticket.attempt >= retries) return fail(error);
				ticket.attempt++;
				ticket.timer = setTimeout(() => run(store, b, ticket), delay(ticket.attempt));
			}
		);
	};

	/** Starts the requests for the view, and stops each other one. */
	function ensure(): void {
		if (destroyed) return;
		const needed = new Map<string, [Store, number]>();
		const need = (store: Store, b: number) => needed.set(`${store.id}:${b}`, [store, b]);
		// The first block tells the total, also before the first view.
		if (root.total === undefined && !root.blocks.has(0)) need(root, 0);
		const end = Math.min(range[1], layoutOf(root).length);
		for (let i = Math.max(0, range[0]); i < end;) {
			const { store, index } = locate(i)!;
			const b = Math.floor(index / blockSize);
			need(store, b);
			// Jumps to the end of the block, or to the next open group.
			const entry = layoutOf(store).entries.find((e) => e.index >= index);
			const last = Math.min((b + 1) * blockSize, ownLength(store), (entry?.index ?? Infinity) + 1);
			i += Math.max(1, last - index);
		}
		visible = new Set(needed.keys());
		each(root, (store) => {
			for (const b of [...store.pending.keys()])
				if (!needed.has(`${store.id}:${b}`)) stop(store, b);
		});
		let started = false;
		for (const [store, b] of needed.values()) {
			const block = store.blocks.get(b);
			if (block) touch(store, b);
			if ((block && !block.stale) || store.pending.has(b) || store.failed.has(b)) continue;
			const ticket: Ticket = { controller: new AbortController(), attempt: 0 };
			store.pending.set(b, ticket);
			started = true;
			run(store, b, ticket);
		}
		if (started) notify();
	}

	const reset = (estimate: number) => {
		stopAll(root);
		used.clear();
		visible = new Set();
		pivotColumns = undefined;
		root = newStore([], estimate);
	};

	/** The store that holds a row and the block of the row. */
	const blockOf = (index: number) => {
		const found = locate(index);
		return found && { ...found, b: Math.floor(found.index / blockSize) };
	};

	const setOpen = (store: Store, index: number, group: ServerGroup, open: boolean) => {
		const block = store.blocks.get(Math.floor(index / blockSize))!;
		block.rows[index % blockSize] = new ServerGroup(
			group.key,
			group.path,
			group.field,
			group.value,
			group.count,
			group.values,
			open
		);
		if (open) {
			expanded.add(group.key);
			attach(store, index, group);
		} else {
			expanded.delete(group.key);
			const child = store.open.get(index);
			if (child) stopAll(child);
			store.open.delete(index);
		}
	};

	/** The loaded position of each key. */
	const find = (keys: Set<unknown>) => {
		const out: { store: Store; b: number; i: number; key: unknown }[] = [];
		each(root, (store) => {
			if (isGroupLevel(store)) return;
			for (const [b, block] of store.blocks) {
				for (let i = 0; i < block.rows.length; i++) {
					const row = block.rows[i];
					if (row === undefined) continue;
					const key = getKey(row);
					if (keys.has(key)) out.push({ store, b, i, key });
				}
			}
		});
		return out;
	};

	/** The positions after `b` moved: those blocks go away. */
	const shifted = (store: Store, b: number) => {
		for (const other of [...store.blocks.keys()]) if (other > b) drop(store, other);
		const block = store.blocks.get(b);
		if (block) block.stale = true;
	};

	const apply = ({
		add = [],
		update = [],
		remove = [],
		groupPath = [],
		at = 0
	}: {
		add?: readonly unknown[];
		update?: readonly unknown[];
		remove?: readonly Key[];
		groupPath?: readonly GroupKey[];
		at?: number;
	}) => {
		const changed = new Set<Store>();
		const found = new Set<unknown>();
		const replaced = new Map<unknown, unknown>(update.map((row) => [getKey(row), row]));
		for (const { store, b, i, key } of find(new Set(replaced.keys()))) {
			store.blocks.get(b)!.rows[i] = replaced.get(key);
			found.add(key);
			changed.add(store);
		}
		// From the end, so that the earlier positions stay correct.
		const removed = find(new Set(remove)).sort((x, y) => y.b - x.b || y.i - x.i);
		for (const { store, b, i, key } of removed) {
			found.add(key);
			changed.add(store);
			const block = store.blocks.get(b);
			if (block) block.rows.splice(i, 1);
			shifted(store, b);
			if (store.total !== undefined) store.total--;
		}
		if (add.length) {
			// A group that never opened has no store: its rows come with its first request.
			let store: Store | undefined = root;
			for (let depth = 1; store && depth <= groupPath.length; depth++)
				store = store.children.get(pathKey(groupPath.slice(0, depth)));
			if (store && !isGroupLevel(store)) {
				const b = Math.floor(at / blockSize);
				const block = store.blocks.get(b);
				if (block) {
					block.rows.splice(at % blockSize, 0, ...add);
					block.rows.length = Math.min(block.rows.length, blockSize);
				}
				shifted(store, b);
				if (store.total !== undefined) store.total += add.length;
				else store.estimate += add.length;
				changed.add(store);
			}
		}
		// A request that left before the change would bring the old rows.
		for (const store of changed) for (const b of [...store.pending.keys()]) stop(store, b);
		if (changed.size) notify();
		ensure();
		return {
			missing: [...replaced.keys(), ...remove].filter((key) => !found.has(key)) as Key[]
		};
	};

	/** The position of a row of a level in the list of that level, with the open groups inside. */
	const flatIn = (entries: Layout['entries'], index: number) => {
		let low = 0;
		for (let high = entries.length; low < high;) {
			const middle = (low + high) >> 1;
			if (entries[middle].index < index) low = middle + 1;
			else high = middle;
		}
		const last = entries[low - 1];
		return last ? index + last.at + last.size - last.index : index;
	};
	/** Calls `run` for each row that a block holds, with its position in the flat list. */
	const walk = (store: Store, offset: number, run: (flat: number, row: unknown) => void) => {
		const { entries } = layoutOf(store);
		const length = ownLength(store);
		for (const [b, { rows }] of store.blocks) {
			for (let i = 0; i < rows.length && b * blockSize + i < length; i++)
				if (rows[i] !== undefined) run(offset + flatIn(entries, b * blockSize + i), rows[i]);
		}
		for (const e of entries) walk(e.child, offset + e.at + 1, run);
	};
	/**
	 * The same for each block that failed, with its first position and the one after the last. `kept`: the
	 * block still has its old rows, so a refresh of it failed.
	 */
	const fails = (
		store: Store,
		offset: number,
		run: (from: number, to: number, error: unknown, kept: boolean) => void
	) => {
		const { entries } = layoutOf(store);
		const length = ownLength(store);
		for (const [b, error] of store.failed) {
			const from = b * blockSize,
				to = Math.min(length, from + blockSize);
			if (from < to)
				run(
					offset + flatIn(entries, from),
					offset + flatIn(entries, to - 1) + 1,
					error,
					store.blocks.has(b)
				);
		}
		for (const e of entries) fails(e.child, offset + e.at + 1, run);
	};

	const source = {
		/** Not in the public type: for the module of the grid. */
		request: () => request(root, 0),
		walk: (run: (flat: number, row: unknown) => void) => walk(root, 0, run),
		fails: (run: (from: number, to: number, error: unknown, kept: boolean) => void) =>
			fails(root, 0, run),
		/** The level of a row, and its place in it. */
		place(i: number) {
			const found = locate(i);
			return (
				found && {
					depth: found.store.path.length,
					index: found.index,
					size: found.store.total
				}
			);
		},
		hold(i: number) {
			held = i;
		},
		get blockSize() {
			return blockSize;
		},
		/** A new size of block. The rows load again. */
		setBlockSize(size: number) {
			if (size === blockSize || !(size >= 1)) return;
			blockSize = Math.floor(size);
			reset(root.total ?? options.total ?? blockSize);
			notify();
		},
		get length() {
			return layoutOf(root).length;
		},
		get query() {
			return query;
		},
		get expandedKeys() {
			return [...expanded];
		},
		get total() {
			return root.total;
		},
		get loading() {
			let busy = false;
			each(root, (store) => (busy ||= store.pending.size > 0));
			return busy;
		},
		get aggregates() {
			return root.aggregates;
		},
		get pivotColumns() {
			return pivotColumns;
		},
		row: rowAt,
		key(i: number): Key {
			const row = rowAt(i);
			if (row === undefined) return `\u0000loading:${i}`;
			if (row instanceof ServerGroup) return row.key;
			return getKey(row) ?? `\u0000row:${i}`;
		},
		value(i: number, field: string): unknown {
			const row = rowAt(i);
			if (row instanceof ServerGroup) return field === row.field ? row.value : row.values[field];
			return (row as Record<string, unknown> | undefined)?.[field];
		},
		view(from: number, to: number) {
			range = [from, to];
			ensure();
		},
		setQuery(next: Query) {
			const written = text(next);
			if (written === queryText) return;
			const grouped = text(next.groupBy ?? []) !== text(groupFields());
			// The old total keeps the scroll position until the new one comes.
			const length = grouped ? blockSize : Math.max(1, ownLength(root));
			query = next;
			queryText = written;
			reset(length);
			notify();
			ensure();
		},
		refresh(index?: number) {
			if (index === undefined) {
				stopAll(root);
				each(root, (store) => {
					store.failed.clear();
					for (const block of store.blocks.values()) block.stale = true;
				});
			} else {
				const found = blockOf(index);
				if (!found) return;
				const { store, b } = found;
				stop(store, b);
				store.failed.delete(b);
				const block = store.blocks.get(b);
				if (block) block.stale = true;
			}
			ensure();
		},
		retry() {
			each(root, (store) => store.failed.clear());
			notify();
			ensure();
		},
		status(index: number) {
			const found = blockOf(index);
			if (!found) return 'empty';
			const { store, b } = found;
			if (rowAt(index) !== undefined) return 'loaded';
			if (store.failed.has(b)) return 'error';
			return store.pending.has(b) ? 'loading' : 'empty';
		},
		error(index: number) {
			const found = blockOf(index);
			return found?.store.failed.get(found.b);
		},
		toggle(index: number) {
			const found = locate(index);
			const row = rowAt(index);
			if (!found || !(row instanceof ServerGroup)) return;
			setOpen(found.store, found.index, row, !row.expanded);
			notify();
			ensure();
		},
		setExpandedKeys(keys: Iterable<string>) {
			expanded.clear();
			for (const key of keys) expanded.add(key);
			each(root, (store) => {
				if (!isGroupLevel(store)) return;
				for (const [b, block] of store.blocks) {
					block.rows.forEach((row, i) => {
						const group = row as ServerGroup;
						if (group.expanded !== expanded.has(group.key))
							setOpen(store, b * blockSize + i, group, !group.expanded);
					});
				}
			});
			notify();
			ensure();
		},
		apply,
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
		snapshot: () => ({
			get length() {
				return source.length;
			},
			row: source.row,
			key: source.key,
			value: source.value
		}),
		destroy() {
			destroyed = true;
			stopAll(root);
			listeners.clear();
		}
	};

	if (!options.lazy) ensure();
	return source;
}
