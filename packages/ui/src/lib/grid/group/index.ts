/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/** Row groups: `<Grid {grouping} groupBy={['country']}>`. */
import type {
	ColumnDef,
	GridOptions,
	PluginHooks,
	PluginHost,
	Width,
	GridExpansionApi
} from '../core.js';
import { totalsWatch } from '../hierarchy/totals.js';
import { aggregate, type Aggregates } from '../data/aggregate.js';
import { groupRows, type Grouping } from '../data/group.js';
import { applyToAggregates, applyToGrouping } from '../data/transaction.js';
import { compareValues, isBlank, read } from '../data/values.js';
import { engineOf, GROUP, type Forest, type Provider } from '../hierarchy/engine.js';
import { tools } from '../hierarchy/tool.js';
import type { Key, Source } from '../source.js';
import { dragHubOf } from '../columns/drag.js';

export { default as GroupPanel } from './group-panel.svelte';
export type {
	ExpansionEntry,
	GridExpansionApi,
	GridHierarchyMessages,
	GroupCtx,
	GroupInfo
} from '../core.js';
export type { Expansion } from '../data/flat.js';

/** The computed column of the section of a row. No field of a row has this name. */
const SECTION = 'hkg:section';
const EMPTY: ArrayLike<number> = [];
type Any = Grouping<any, any, any>;
type Level = { id: string; field: string; column: ColumnDef<any> | undefined };

function provider<T>(host: PluginHost<T>): Provider<T> {
	const o = () => host.options();
	let source: Source<T>;
	/** The rows as the groups know them, and their keys. */
	let items: T[] = [];
	let keys: Key[] = [];
	let data: unknown;
	let grouping: Any | undefined;
	let levels: Level[] = [];
	/** What the groups came from. A change of it makes new groups. */
	let made = '';
	let accessors: unknown[] = [];
	let sectionRows: number[] = [];
	let sectionOf = new WeakMap<object, number>();

	let order: Uint32Array | null = null;
	/** The number of rows that pass the filter in each group. */
	let counts = new Int32Array(0);
	/** The rows of each group of the last level, in the order of the view. */
	let start = new Int32Array(0);
	let leaves = new Uint32Array(0);
	let inside: (number[] | undefined)[] = [];
	let n = 0;

	let values: Aggregates<any, Record<string, unknown>> | undefined;
	/** The aggregates follow a change of rows without a new pass. */
	let steady = false;
	const custom = new Map<string, unknown>();
	let everything: number[][] | undefined;

	const columnOf = (id: string) => (host.columns() as ColumnDef<any>[]).find((c) => c.id === id);
	const groupCode = (g: number) => n + 4 * g + GROUP;
	const idOf = (i: number) => (i - n) >>> 2;
	const depthOf = (g: number) => grouping!.group(g).depth;
	const hidden = () => (o().isSection ? 1 : 0);
	const signature = () => {
		const ids = o().groupBy ?? [];
		return JSON.stringify([ids, !!o().isSection, keep()?.map(String)]);
	};
	/** The values of the first level that always have a group. */
	const keep = () => (o().isSection ? undefined : o().groupValues?.[o().groupBy?.[0] ?? '']);
	const computed = () => {
		const list = levels
			.filter((l) => l.column?.accessor)
			.map((l) => ({ id: l.field, accessor: l.column!.accessor! as (row: any) => unknown }));
		if (o().isSection) list.push({ id: SECTION, accessor: (row: any) => sectionOf.get(row) ?? -1 });
		return list;
	};
	const sections = () => {
		sectionRows = [];
		sectionOf = new WeakMap();
		const is = o().isSection;
		if (!is) return;
		for (let i = 0; i < items.length; i++) {
			const row = items[i];
			if (row === undefined) continue;
			if (is(row)) sectionRows.push(i);
			else sectionOf.set(row as object, sectionRows.length);
		}
	};
	function regroup() {
		levels = (o().groupBy ?? []).map((id) => {
			const column = columnOf(id);
			return { id, field: column?.accessor ? id : (column?.accessorKey ?? id), column };
		});
		accessors = levels.map((l) => l.column?.accessor);
		sections();
		const by: any[] = levels.map((l) => l.field);
		if (hidden() && by.length) by.unshift(SECTION);
		const is = o().isSection;
		grouping = groupRows(items as any[], by as never, {
			computed: computed() as never,
			keep: keep() as never,
			filter: is ? (row: any) => row !== undefined && !is(row) : undefined
		}) as unknown as Any;
		made = signature();
		values = undefined;
		everything = undefined;
	}
	/** Takes a new list of rows. Only the rows that changed go to a group again. */
	function change(next: T[], nextKeys: Key[]): boolean {
		if (!grouping || made !== signature() || o().isSection) return false;
		const added: number[] = [],
			updated: number[] = [],
			removed: number[] = [];
		const same = next.length === items.length && nextKeys.every((k, i) => k === keys[i]);
		if (same) {
			for (let i = 0; i < next.length; i++) if (next[i] !== items[i]) updated.push(i);
		} else {
			const old = new Map(keys.map((k, i) => [k, i]));
			let last = -1;
			const kept = new Uint8Array(keys.length);
			for (let i = 0; i < next.length; i++) {
				const at = old.get(nextKeys[i]);
				if (at === undefined) added.push(i);
				else {
					// Rows that moved need new groups: the order of the rows is the order of the list.
					if (at <= last || kept[at]) return false;
					last = at;
					kept[at] = 1;
					if (next[i] !== items[at]) updated.push(i);
				}
			}
			for (let i = 0; i < keys.length; i++) if (!kept[i]) removed.push(i);
		}
		if (added.length + removed.length + updated.length > next.length / 4 + 8) return false;
		const rows = { items: next, added, updated, removed };
		applyToGrouping(grouping, rows as never);
		if (values && steady) applyToAggregates(values, rows as never);
		else values = undefined;
		return true;
	}

	// ───── aggregates ─────
	const measures = () => {
		const out: Record<string, { field: string; fn: string }> = {};
		const made: { id: string; accessor: (row: any) => unknown }[] = [];
		let steady = true;
		for (const c of host.columns() as ColumnDef<any>[]) {
			if (typeof c.aggregate !== 'string') continue;
			if (c.accessor) made.push({ id: c.id, accessor: c.accessor });
			out[c.id] = { field: c.accessor ? c.id : (c.accessorKey ?? c.id), fn: c.aggregate };
			if (c.aggregate === 'first' || c.aggregate === 'last') steady = false;
		}
		return { out, made, steady };
	};
	const newTotals = totalsWatch(() => host.columns() as ColumnDef<any>[]);
	function freshen() {
		if (!newTotals()) return;
		values = undefined;
		custom.clear();
	}
	const filtered = () => !!order && order.length + sectionRows.length < items.length;
	function computeValues() {
		const { out, made, steady: fine } = measures();
		const all = !filtered();
		const passes = () => {
			const rowGroup = new Int32Array(items.length).fill(-2);
			for (let k = 0; k < order!.length; k++) rowGroup[order![k]] = grouping!.rowGroup[order![k]];
			return rowGroup;
		};
		const masked = all ? undefined : passes();
		// The getters give the new arrays of the groups after a change.
		const hierarchy = {
			get groupCount() {
				return grouping!.groupCount;
			},
			get parents() {
				return grouping!.parents;
			},
			get rowGroup() {
				return masked ?? grouping!.rowGroup;
			},
			get order() {
				return fine ? undefined : (order ?? undefined);
			}
		};
		values = aggregate(hierarchy, items as any[], out as never, {
			computed: made as never
		}) as unknown as Aggregates<any, Record<string, unknown>>;
		steady = all && fine;
	}
	/** The rows of a group that pass the filter, in the order of the view. */
	function rowsOf(g: number, out: number[] = []): number[] {
		if (g < 0) {
			const list = order ?? undefined;
			const length = list ? list.length : items.length;
			const is = o().isSection;
			for (let k = 0; k < length; k++) {
				const i = list ? list[k] : k;
				if (!is || !is(items[i])) out.push(i);
			}
			return out;
		}
		if (depthOf(g) === levels.length + hidden() - 1) {
			for (let k = start[g]; k < start[g + 1]; k++) out.push(leaves[k]);
		} else for (const c of inside[g + 1] ?? EMPTY_LIST) rowsOf(c, out);
		return out;
	}
	const EMPTY_LIST: number[] = [];
	function aggregateOf(g: number, column: string): unknown {
		const c = columnOf(column);
		if (!c?.aggregate || !grouping) return undefined;
		freshen();
		if (typeof c.aggregate === 'function') {
			const id = `${g}\u001f${column}`;
			if (!custom.has(id)) {
				const rows: T[] = [];
				const list: unknown[] = [];
				for (const i of rowsOf(g)) {
					const row = items[i];
					const v = c.accessor ? c.accessor(row) : read(row, c.accessorKey ?? c.id);
					rows.push(row);
					if (!isBlank(v)) list.push(v);
				}
				custom.set(id, (c.aggregate as (v: unknown[], r: T[]) => unknown)(list, rows));
			}
			return custom.get(id);
		}
		if (!values) computeValues();
		return values!.value(g, column as never);
	}

	// ───── labels ─────
	function label(g: number): string {
		const info = grouping!.group(g);
		const level = levels[info.depth - hidden()];
		const value = info.value;
		const words = o().hierarchyMessages;
		if (value === null)
			return words?.blank ?? (o().locale?.toLowerCase().startsWith('es') ? '(Vacío)' : '(Blank)');
		const column = level?.column;
		if (column?.format && column.format.length < 2) return column.format(value, undefined as never);
		if (column?.format) {
			const row = items[firstRow(g)];
			if (row !== undefined) return column.format(value, row as never);
		}
		if (typeof value === 'boolean') return o().messages![value ? 'yes' : 'no'];
		return value instanceof Date ? value.toLocaleDateString(o().locale) : String(value);
	}
	const firstRow = (g: number): number => {
		let at = g;
		while (at >= 0 && depthOf(at) < levels.length + hidden() - 1) at = inside[at + 1]?.[0] ?? -1;
		return at >= 0 && counts[at] ? leaves[start[at]] : -1;
	};

	// ───── the order of the groups ─────
	function sorter(): ((a: number, b: number) => number) | undefined {
		const given = o().groupSort;
		const sort = host.sort();
		const field = (g: number) => levels[depthOf(g) - hidden()];
		const byValue = (a: number, b: number) => {
			const x = grouping!.group(a).value as never,
				y = grouping!.group(b).value as never;
			if (x === null || y === null) return 0;
			return compareValues(x, y);
		};
		const blanks = (a: number, b: number) =>
			Number(grouping!.group(a).value === null) - Number(grouping!.group(b).value === null);
		const column = sort && columnOf(sort.column);
		const sign = sort?.direction === 'descending' ? -1 : 1;
		return (a, b) => {
			if (typeof given === 'function') {
				const info = (g: number) => {
					const { field, value, depth, key } = grouping!.group(g);
					return {
						field,
						value,
						level: depth + 1 - hidden(),
						count: counts[g],
						key: `hkg:g:${key}`
					};
				};
				return given(info(a), info(b));
			}
			const level = field(a);
			if (sort && !o().manualSort) {
				const own =
					sort.column === 'hkg:group' ||
					sort.column === `hkg:group:${level.id}` ||
					sort.column === level.id;
				if (own) return blanks(a, b) || byValue(a, b) * sign;
				if (column?.aggregate) {
					const x = aggregateOf(a, column.id),
						y = aggregateOf(b, column.id);
					if (isBlank(x) || isBlank(y)) return Number(isBlank(x)) - Number(isBlank(y));
					const d = compareValues(x as never, y as never);
					if (d) return d * sign;
				}
			}
			// The groups of `groupValues` keep the order of the list. They have the first ids.
			const listed = (g: number) =>
				!given && grouping!.internals.infos[g].kept ? g : n + counts.length;
			return (
				listed(a) - listed(b) || blanks(a, b) || byValue(a, b) * (given === 'descending' ? -1 : 1)
			);
		};
	}

	return {
		kind: 'group',
		source(next, given) {
			const rows = Array.from({ length: next.length }, (_, i) => next.row(i) as T);
			const nextKeys = rows.map((_, i) => next.key(i));
			// The same list again is a change in place: each row can be different.
			if (!grouping || given === data || !change(rows, nextKeys)) grouping = undefined;
			source = next;
			data = given;
			items = rows;
			keys = nextKeys;
			n = next.length;
			custom.clear();
			everything = undefined;
			return next;
		},
		patch(changed) {
			items = items.slice();
			for (const i of changed) items[i] = host.source().row(i) as T;
			custom.clear();
			if (values && steady)
				applyToAggregates(values, {
					items,
					added: [],
					updated: [...changed],
					removed: []
				} as never);
			else values = undefined;
		},
		prepare(next): Forest {
			order = next;
			custom.clear();
			const stale = () => {
				const ids = o().groupBy ?? [];
				return ids.some((id, k) => columnOf(id)?.accessor !== accessors[k]);
			};
			if (!grouping || made !== signature() || stale()) regroup();
			const g = grouping!;
			const total = g.groupCount;
			const rowGroup = g.rowGroup;
			const length = next ? next.length : items.length;
			const is = o().isSection;
			if (!levels.length) {
				// Without groups, the rows stay as they are.
				if (values && (filtered() || !steady)) values = undefined;
				counts = new Int32Array(total);
				const roots = next ?? Uint32Array.from({ length: n }, (_, i) => i);
				return { roots, children: () => undefined, run: () => false, groups: 0 };
			}
			counts = new Int32Array(total);
			start = new Int32Array(total + 2);
			for (let k = 0; k < length; k++) {
				const group = rowGroup[next ? next[k] : k];
				if (group >= 0) start[group + 2]++;
			}
			for (let s = 2; s < start.length; s++) start[s] += start[s - 1];
			leaves = new Uint32Array(start[total + 1]);
			for (let k = 0; k < length; k++) {
				const i = next ? next[k] : k;
				const group = rowGroup[i];
				if (group >= 0) leaves[start[group + 1]++] = i;
			}
			for (let group = 0; group < total; group++) counts[group] = start[group + 1] - start[group];
			const parents = g.parents;
			inside = new Array(total + 1);
			// A parent has a smaller number than its children.
			for (let group = total - 1; group >= 0; group--) {
				if (!counts[group] && !g.internals.infos[group].kept) continue;
				const up = parents[group];
				if (up >= 0) counts[up] += counts[group];
				(inside[up + 1] ??= []).push(group);
			}
			freshen();
			if (values && (filtered() || !steady)) values = undefined;
			const compare = sorter();
			// The groups of the sections have no column, and they stay in the order of the sections.
			if (compare)
				for (const list of inside)
					if (list && list.length > 1 && depthOf(list[0]) >= hidden()) list.sort(compare);

			const top = inside[0] ?? EMPTY_LIST;
			let roots: number[];
			if (is) {
				// Each section keeps its groups. The group of the section itself does not show.
				const groups = new Map<number, number>();
				for (const s of top) groups.set(g.group(s).value as number, s);
				roots = [];
				const add = (section: number) => {
					const s = groups.get(section);
					if (s !== undefined) for (const c of inside[s + 1]!) roots.push(groupCode(c));
				};
				add(0);
				const passes = next ? new Set(next) : undefined;
				sectionRows.forEach((i, k) => {
					if (passes && !passes.has(i)) return;
					roots.push(i);
					add(k + 1);
				});
			} else roots = top.map(groupCode);
			const last = levels.length + hidden() - 1;
			const lists: (ArrayLike<number> | undefined)[] = new Array(total);
			return {
				roots,
				children(i) {
					if (i < n) return undefined;
					const group = idOf(i);
					return (lists[group] ??=
						depthOf(group) === last
							? leaves.subarray(start[group], start[group + 1])
							: (inside[group + 1] ?? EMPTY).length
								? (inside[group + 1] as number[]).map(groupCode)
								: undefined);
				},
				run: (i) => i >= n && depthOf(idOf(i)) === last,
				groups: total
			};
		},
		key: (i) => (i < n ? source.key(i) : `hkg:g:${grouping!.group(idOf(i)).key}`),
		label: (i) => (i < n ? host.rowName(i) : label(idOf(i))),
		info(i) {
			const info = grouping!.group(idOf(i));
			return { field: levels[info.depth - hidden()]?.id, value: info.value };
		},
		aggregate: (i, column) =>
			i >= 0 && i < n ? undefined : aggregateOf(i < 0 ? -1 : idOf(i), column),
		count: (i) => counts[idOf(i)],
		columns(columns) {
			const by = o().groupBy ?? [];
			if (!by.length) return columns;
			const rest = o().keepGroupedColumns ? columns : columns.filter((c) => !by.includes(c.id));
			const display = o().groupDisplay ?? 'column';
			if (display === 'rows') return rest;
			if (display === 'inline') {
				const main = mainOf(rest);
				return rest.map((c) => (c === main ? { ...c, tree: true } : c));
			}
			const given = o().groupColumn;
			const header = (id: string) => {
				const c = columnOf(id);
				return c?.textValue ?? c?.header ?? id;
			};
			// The column of the groups is wider than a column of values.
			const made = (id: string, text: string, share: string): ColumnDef<T> => ({
				id,
				header: text,
				width: given?.width,
				defaultWidth: share as Width,
				minWidth: given?.minWidth ?? 160,
				pin: given?.pin,
				sortable: true,
				tree: true
			});
			const added =
				display === 'column'
					? [made('hkg:group', given?.header ?? by.map(header).join(' / '), '1.4fr')]
					: by.map((id) => made(`hkg:group:${id}`, header(id), '1fr'));
			let at = 0;
			while (rest[at]?.kind === 'selection') at++;
			return [...rest.slice(0, at), ...added, ...rest.slice(at)];
		},
		holds(i, column) {
			const display = o().groupDisplay ?? 'column';
			if (display === 'column') return column.id === 'hkg:group';
			if (display === 'inline') return !!column.tree;
			return column.id === `hkg:group:${levels[depthOf(idOf(i)) - hidden()]?.id}`;
		},
		gives: () => false,
		all(i) {
			if (!everything) {
				everything = Array.from({ length: grouping!.groupCount }, () => [] as number[]);
				const rowGroup = grouping!.rowGroup,
					parents = grouping!.parents;
				for (let k = 0; k < items.length; k++)
					for (let g = rowGroup[k]; g >= 0; g = parents[g]) everything[g].push(k);
			}
			return everything[idOf(i)];
		},
		update(changed: Partial<GridOptions<T>>) {
			custom.clear();
			return ('groupBy' in changed || 'groupValues' in changed) && made !== signature()
				? 'view'
				: undefined;
		}
	};
}

/** With `groupDisplay="inline"`, the column that has the names of the groups: the name of the rows, or the first one. */
const mainOf = <T>(columns: ColumnDef<T>[]) =>
	columns.find((c) => c.rowHeader) ?? columns.find((c) => c.kind !== 'selection');

/** The plugin of row groups. */
export function grouping<T>(
	host: PluginHost<T>
): PluginHooks<T, { expansion: GridExpansionApi<T> }> {
	const engine = engineOf(host);
	engine.use(provider(host));
	const hub = dragHubOf(host);
	engine.listen((root, signal) => signal.addEventListener('abort', hub.listen(root)));
	engine.expansion.dropZone = (element, drop) => {
		const mark = (name: string, on: boolean) => element.toggleAttribute(name, on);
		return hub.zone(
			{
				takes: (item) =>
					item.group ? undefined : engine.expansion.groupable.find((c) => c.id === item.id)?.label,
				move(_, x, y) {
					const box = element.getBoundingClientRect();
					const on = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
					mark('data-grid-drop', on);
					return on;
				},
				leave: () => mark('data-grid-drop', false),
				drop: (item, x) => drop(item.id as never, x),
				start: () => mark('data-grid-dragging', true),
				end: () => mark('data-grid-dragging', false)
			},
			true
		);
	};
	engine.expansion.tools = (kit) => tools(engine.expansion, kit);
	return engine.hooks as PluginHooks<T, { expansion: GridExpansionApi<T> }>;
}
