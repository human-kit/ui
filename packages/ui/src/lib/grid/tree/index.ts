/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/**
 * Tree data: `<Grid {tree} getChildren={(row) => row.children}>`. The rows can also have a path
 * (`getPath`) or the id of their parent (`parentKey`).
 */
import type { ColumnDef, GridOptions, PluginHooks, PluginHost, GridExpansionApi } from '../core.js';
import { aggregate, type Aggregates } from '../data/aggregate.js';
import { totalsWatch } from '../hierarchy/totals.js';
import { treeFromChildren, treeFromParents, treeFromPaths, type TreeData } from '../data/tree.js';
import { compareValues, isBlank, read } from '../data/values.js';
import { engineOf, GROUP, type Forest, type Provider } from '../hierarchy/engine.js';
import { tools } from '../hierarchy/tool.js';
import type { Key, Source } from '../source.js';

export type {
	ExpansionEntry,
	GridExpansionApi,
	GridHierarchyMessages,
	GroupInfo
} from '../core.js';
export type { Expansion } from '../data/flat.js';

const NO_ROWS: number[] = [];

function provider<T>(host: PluginHost<T>): Provider<T> {
	const o = () => host.options();
	let source: Source<T>;
	let items: T[] = [];
	let data: TreeData<T> | undefined;
	/** The rows that `loadChildren` gave, by the key of their parent. */
	const loaded = new Map<Key, readonly T[]>();
	let n = 0;
	/** The group of a row that has rows inside, or -1. */
	let own = new Int32Array(0);
	/** The rows of the view that each group shows, in their order. Slot 0 is the top level. */
	let lists: number[][] = [];
	/** `true` for a group whose rows have no rows inside. */
	let flat: Uint8Array = new Uint8Array(0);
	let order: Uint32Array | null = null;
	let values: Aggregates<any, Record<string, unknown>> | undefined;
	const custom = new Map<string, unknown>();
	let everything: number[][] | undefined;

	const keyOf = (row: T): Key => (o().getKey ? o().getKey!(row, -1) : (read(row, 'id') as Key));
	const nested = () => !o().getPath && !o().parentKey;
	const childrenOf = (row: T) => o().getChildren?.(row) ?? loaded.get(keyOf(row));
	const groupCode = (g: number) => n + 4 * g + GROUP;
	const node = (g: number) => (data!.groupRow[g] >= 0 ? data!.groupRow[g] : groupCode(g));
	const groupOf = (i: number) => (i < 0 ? -1 : i < n ? own[i] : (i - n) >>> 2);
	const lazy = (i: number) => {
		if (i >= n || own[i] >= 0 || !o().loadChildren) return false;
		const row = items[i];
		if (row === undefined || loaded.has(source.key(i))) return false;
		if (nested() && o().getChildren?.(row)?.length) return false;
		return o().hasChildren?.(row) ?? false;
	};

	function build() {
		const path = o().getPath;
		const parent = o().parentKey;
		if (path) data = treeFromPaths(items, path);
		else if (parent)
			data = treeFromParents(items, { id: 'hkg:key', parent } as never, {
				computed: [{ id: 'hkg:key', accessor: keyOf as (row: any) => unknown }] as never
			}) as TreeData<T>;
	}

	// ───── aggregates ─────
	const columnOf = (id: string) => (host.columns() as ColumnDef<any>[]).find((c) => c.id === id);
	const newTotals = totalsWatch(() => host.columns() as ColumnDef<any>[]);
	const filtered = () => !!order && order.length < n;
	function computeValues() {
		const out: Record<string, { field: string; fn: string }> = {};
		const computed: { id: string; accessor: (row: any) => unknown }[] = [];
		for (const c of host.columns() as ColumnDef<any>[]) {
			if (typeof c.aggregate !== 'string') continue;
			if (c.accessor) computed.push({ id: c.id, accessor: c.accessor });
			out[c.id] = { field: c.accessor ? c.id : (c.accessorKey ?? c.id), fn: c.aggregate };
		}
		let rowGroup = data!.rowGroup;
		if (filtered()) {
			rowGroup = new Int32Array(n).fill(-2);
			for (let k = 0; k < order!.length; k++) rowGroup[order![k]] = data!.rowGroup[order![k]];
		}
		values = aggregate(
			{
				groupCount: data!.groupCount,
				parents: data!.parents,
				rowGroup,
				order: order ?? undefined
			},
			items as any[],
			out as never,
			{ computed: computed as never }
		) as unknown as Aggregates<any, Record<string, unknown>>;
	}
	const valueOfRow = (i: number, c: ColumnDef<any>) =>
		c.accessor ? c.accessor(items[i]) : read(items[i], c.accessorKey ?? c.id);
	/** The rows without rows inside, below a group. */
	function leaves(g: number, out: number[] = []): number[] {
		for (const i of lists[g + 1] ?? NO_ROWS) {
			const inner = groupOf(i);
			if (inner < 0) out.push(i);
			else leaves(inner, out);
		}
		return out;
	}
	function aggregateOf(g: number, column: string): unknown {
		const c = columnOf(column);
		if (!c?.aggregate || !data) return undefined;
		if (newTotals()) {
			values = undefined;
			custom.clear();
		}
		if (typeof c.aggregate === 'function') {
			const id = `${g}\u001f${column}`;
			if (!custom.has(id)) {
				const rows: T[] = [];
				const list: unknown[] = [];
				for (const i of leaves(g)) {
					const v = valueOfRow(i, c);
					rows.push(items[i]);
					if (!isBlank(v)) list.push(v);
				}
				custom.set(id, (c.aggregate as (v: unknown[], r: T[]) => unknown)(list, rows));
			}
			return custom.get(id);
		}
		if (!values) computeValues();
		return values!.value(g, column as never);
	}

	/** A sort of a column with totals puts the parents in the order of their totals. */
	function sortByTotals() {
		const sort = host.sort();
		const column = sort && !o().manualSort ? columnOf(sort.column) : undefined;
		if (!column?.aggregate) return;
		const sign = sort!.direction === 'descending' ? -1 : 1;
		const value = (i: number) => {
			const g = groupOf(i);
			return g < 0 ? valueOfRow(i, column) : aggregateOf(g, column.id);
		};
		for (const list of lists)
			if (list && list.length > 1) {
				const by = new Map(list.map((i) => [i, value(i)]));
				list.sort((a, b) => {
					const x = by.get(a),
						y = by.get(b);
					if (isBlank(x) || isBlank(y)) return Number(isBlank(x)) - Number(isBlank(y));
					return compareValues(x as never, y as never) * sign;
				});
			}
	}

	return {
		kind: 'tree',
		data(given) {
			const rows = Array.isArray(given)
				? (given as readonly T[])
				: Array.from({ length: (given as Source<T>).length }, (_, i) =>
						(given as Source<T>).row(i)
					);
			if (nested()) {
				data = treeFromChildren(rows as T[], childrenOf, { key: keyOf });
				return data.rows;
			}
			if (!loaded.size) return rows as T[];
			const all = [...(rows as T[])];
			const known = new Set(all.map(keyOf));
			for (const list of loaded.values())
				for (const row of list)
					if (!known.has(keyOf(row))) {
						known.add(keyOf(row));
						all.push(row);
					}
			return all;
		},
		source(next) {
			source = next;
			n = next.length;
			items = Array.from({ length: n }, (_, i) => next.row(i) as T);
			build();
			// Until the next list, no row of the new source has a group.
			own = new Int32Array(0);
			values = undefined;
			everything = undefined;
			return next;
		},
		patch(changed) {
			for (const i of changed) items[i] = host.source().row(i) as T;
			values = undefined;
			custom.clear();
		},
		prepare(next): Forest {
			order = next;
			values = undefined;
			custom.clear();
			const tree = data!;
			const total = tree.groupCount;
			const { parents, rowGroup, groupRow } = tree;
			own = new Int32Array(n).fill(-1);
			for (let g = 0; g < total; g++) if (groupRow[g] >= 0) own[groupRow[g]] = g;
			lists = new Array(total + 1);
			lists[0] = [];
			flat = new Uint8Array(total).fill(1);
			const length = next ? next.length : n;
			const shown = next && next.length < n ? new Uint8Array(n) : undefined;
			if (shown) for (let k = 0; k < length; k++) shown[next![k]] = 1;
			const placed = new Uint8Array(total);
			const push = (parent: number, i: number) => (lists[parent + 1] ??= []).push(i);
			const add = (g: number) => {
				if (placed[g]) return;
				placed[g] = 1;
				const up = parents[g];
				if (up >= 0) {
					ensure(up);
					flat[up] = 0;
				}
				push(up, node(g));
			};
			// A parent without a row, or with a row that the filter removes, goes where its first row is.
			const ensure = (g: number) => {
				const row = groupRow[g];
				if (row < 0 || (shown && !shown[row])) add(g);
			};
			for (let k = 0; k < length; k++) {
				const i = next ? next[k] : k;
				const g = own[i];
				if (g >= 0) {
					add(g);
					continue;
				}
				const up = rowGroup[i];
				if (up >= 0) {
					ensure(up);
					if (lazy(i)) flat[up] = 0;
				}
				push(up, i);
			}
			sortByTotals();
			return {
				roots: lists[0],
				children(i) {
					const g = groupOf(i);
					return g < 0 ? undefined : lists[g + 1];
				},
				run(i) {
					const g = groupOf(i);
					return g >= 0 && flat[g] === 1;
				},
				groups: total
			};
		},
		key: (i) => (i < n ? source.key(i) : `hkg:g:${data!.key(groupOf(i))}`),
		label: (i) => (i < n ? host.rowName(i) : data!.label(groupOf(i))),
		info: (i) => ({ field: undefined, value: i < n ? undefined : data!.label(groupOf(i)) }),
		aggregate: (i, column) =>
			i >= 0 && groupOf(i) < 0 ? undefined : aggregateOf(groupOf(i), column),
		columns: (columns: ColumnDef<T>[]) => columns,
		holds: (_i, column) => !!column.tree,
		gives: (i) => i < n && own[i] >= 0,
		all(i) {
			const tree = data!;
			if (!everything) {
				everything = Array.from({ length: tree.groupCount }, () => [] as number[]);
				for (let row = 0; row < n; row++)
					for (let g = own[row] >= 0 ? own[row] : tree.rowGroup[row]; g >= 0; g = tree.parents[g])
						everything[g].push(row);
			}
			return everything[groupOf(i)];
		},
		lazy,
		load(i) {
			const key = source.key(i);
			return o().loadChildren!(items[i]).then((rows) => void loaded.set(key, rows));
		},
		setChildren(key, rows) {
			if (rows) loaded.set(key, rows);
			else loaded.delete(key);
		},
		update: (changed: Partial<GridOptions<T>>) => ('parentKey' in changed ? 'load' : undefined)
	};
}

/** The plugin of tree data. */
export function tree<T>(host: PluginHost<T>): PluginHooks<T, { expansion: GridExpansionApi<T> }> {
	const engine = engineOf(host);
	engine.use(provider(host));
	engine.expansion.tools = (kit) => tools(engine.expansion, kit);
	return engine.hooks as PluginHooks<T, { expansion: GridExpansionApi<T> }>;
}
