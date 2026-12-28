/**
 * The values of a column in relation to other values: `<Grid {showingValues}>`. A part of the total or of the
 * group, the difference from a row, a running total or a rank. The items do not change, so sorting, filtering
 * and edits work on the values themselves. A grid without this module does not load this file.
 */
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { menuParts } from '../columns/menu-parts.js';
import { among, type Series } from '../data/show-as.js';
import type { Relations } from '../hierarchy/engine.js';
import type { ShowValuesAs, ShowValuesMode, ShownValues } from '../user-columns.js';
import { en, es, type GridShowValuesMessages } from './messages.js';

export type { GridShowValuesMessages } from './messages.js';

/** The way that the values of each column show. It is `grid.shownValues`. */
export type GridShowValuesApi<I extends string = string> = {
	/** What the user and the application chose. A column with no entry has the one of its definition. */
	readonly all: ShownValues<I>;
	/** `undefined` when the column shows its value. */
	get(column: I): ShowValuesAs | undefined;
	/** `null` shows the value. */
	set(column: I, how: ShowValuesAs | null): void;
	/** Takes away what the user chose. */
	reset(): void;
};

type Options = {
	shownValues?: ShownValues;
	defaultShownValues?: ShownValues;
	onShownValuesChange?: (shown: ShownValues) => void;
	showValuesMessages?: Partial<GridShowValuesMessages>;
};
type Settings = Exclude<ShowValuesAs, string>;
type Column<T> = ColumnDef<T> & { shown?: Settings; base?: ColumnDef<T>; aggregate?: unknown };
type Cell = HTMLElement & { _t?: Text };

const settings = (how: ShowValuesAs): Settings => (typeof how === 'string' ? { as: how } : how);
const number = (value: unknown): number | null =>
	typeof value === 'number' && Number.isFinite(value)
		? value
		: typeof value === 'bigint'
			? Number(value)
			: null;

function createShowing<T>(host: PluginHost<T>) {
	const o = () => host.options() as GridOptions<T> & Options;
	let shown: ShownValues = { ...(o().shownValues ?? o().defaultShownValues) };
	/** The filtered items. `null` is all of them. */
	let filtered: Uint32Array | null = null;
	/** The rows of the grid, in their order, for a grid without groups. */
	let list: Uint32Array | null = null;
	/** The values of each column and group, made one time for each state of the rows. */
	const totals = new Map<string, number | null>();
	const series = new Map<string, Series & { at: Map<number, number> }>();
	const forget = () => {
		totals.clear();
		series.clear();
	};
	const ac = new AbortController();
	let listening = false;

	const words = (): GridShowValuesMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().showValuesMessages
	});
	const columns = () => host.columns() as Column<T>[];
	const column = (id: string) => columns().find((c) => c.id === id);
	const nameOf = (c: ColumnDef<T>) => c.textValue ?? c.header ?? c.id;
	const redefine = () => host.grid.update({ columns: [...host.options().columns] });
	const relations = () => (host.grid.expansion as { relations?: Relations } | undefined)?.relations;
	const grouped = () => !!(o().grouping && o().groupBy?.length) || !!o().tree;

	const given = (c: ColumnDef<T>): Settings | undefined => {
		const own = c.id in shown ? shown[c.id] : (c as { showAs?: ShowValuesAs | false }).showAs;
		return own ? settings(own) : undefined;
	};

	// ───── the numbers ─────
	/** The value of a row: of an item, or the total of a group. */
	function read(c: Column<T>, i: number): number | null {
		const tree = relations();
		if (tree && grouped() && tree.kind(i) !== 'leaf') {
			if (!c.aggregate) return null;
			return number(aggregateAt(c, tree.kind(i) === 'total' ? tree.parent(i) : i));
		}
		return i < host.source().length ? number(host.value(i, c)) : null;
	}
	const aggregateAt = (c: Column<T>, i: number) => relations()!.aggregate(i, c.id);
	function sum(c: Column<T>, items: ArrayLike<number> | null): number | null {
		let total = 0,
			any = false;
		const length = items ? items.length : host.source().length;
		for (let k = 0; k < length; k++) {
			const v = number(host.value(items ? items[k] : k, c));
			if (v !== null) {
				total += v;
				any = true;
			}
		}
		return any ? total : null;
	}
	/** The total of the rows under a row. -1 is all the rows that the filter keeps. */
	function totalOf(c: Column<T>, node: number): number | null {
		const id = `${c.id}\u0000${node}`;
		let found = totals.get(id);
		if (found === undefined) {
			const tree = relations();
			found =
				tree && grouped()
					? c.aggregate
						? number(aggregateAt(c, node))
						: sum(c, tree.leaves(node))
					: sum(c, filtered);
			totals.set(id, found);
		}
		return found;
	}
	/** The rows next to each other: the ones of one group, or all the rows of the grid. */
	function membersOf(c: Column<T>, parent: number) {
		const id = `${c.id}\u0000${parent}`;
		let found = series.get(id);
		if (!found) {
			const tree = relations();
			const members =
				tree && grouped()
					? tree.children(parent)
					: (list ?? Uint32Array.from({ length: host.source().length }, (_, i) => i));
			const at = new Map<number, number>();
			const values = new Array<number | null>(members.length);
			for (let k = 0; k < members.length; k++) {
				at.set(members[k], k);
				values[k] = read(c, members[k]);
			}
			series.set(id, (found = { at, values }));
		}
		return found;
	}

	let waiting = false;
	function later() {
		if (waiting) return;
		waiting = true;
		queueMicrotask(() => {
			waiting = false;
			if (!ac.signal.aborted && relations()) host.grid.refresh();
		});
	}

	/** The value that shows in a row. `undefined` for a row that the module does not change. */
	function valueOf(c: Column<T>, i: number): number | null | undefined {
		const { as, from, order } = c.shown!;
		const tree = relations();
		// The first paint is before the grid has its groups. The value comes in the same frame, after them.
		if (!tree && grouped()) {
			later();
			return null;
		}
		const nested = !!tree && grouped();
		if (!nested && i >= host.source().length) return undefined;
		const kind = nested ? tree.kind(i) : 'leaf';
		if (kind === 'other') return undefined;
		const value = read(c, i);
		if (value === null) return null;
		if (as === 'percentOfTotal' || as === 'percentOfParent') {
			let above = -1;
			if (as === 'percentOfParent' && nested) {
				const own = kind === 'total' ? tree.parent(i) : i;
				above = own < 0 ? -1 : tree.parent(own);
			}
			const total = totalOf(c, above);
			const part = total === null ? NaN : value / total;
			return Number.isFinite(part) ? part : null;
		}
		if (kind === 'total') return null;
		const members = membersOf(c, nested ? tree.parent(i) : -1);
		const at = members.at.get(i);
		if (at === undefined) return null;
		return among(members, at, as, { from, order }) as number | null;
	}

	const formats = new Map<string, Intl.NumberFormat>();
	function text(c: Column<T>, i: number, value: number | null): string {
		if (value === null) return '';
		const { as, decimals = 1 } = c.shown!;
		const locale = o().locale;
		if (as.startsWith('percent')) {
			const id = `${locale} ${decimals}`;
			let format = formats.get(id);
			if (!format)
				formats.set(
					id,
					(format = new Intl.NumberFormat(locale, {
						style: 'percent',
						minimumFractionDigits: decimals,
						maximumFractionDigits: decimals
					}))
				);
			return format.format(value);
		}
		if (as === 'rank') return value.toLocaleString(locale);
		// A difference and a running total are values of the column, so they take its form.
		const row = i < host.source().length ? host.source().row(i) : undefined;
		const format = c.base?.format;
		if (format && row !== undefined) return format(value, row);
		return value.toLocaleString(locale, { maximumFractionDigits: 10 });
	}

	// ───── changes ─────
	function paint() {
		forget();
		host.grid.refresh();
	}
	function set(id: string, how: ShowValuesAs | null) {
		const c = column(id);
		if (!c) return;
		shown = { ...shown, [id]: how };
		forget();
		redefine();
		o().onShownValuesChange?.({ ...shown });
		const name = nameOf(c);
		host.say(how ? words().changed(name, words().short[settings(how).as]) : words().restored(name));
	}

	const api: GridShowValuesApi = {
		get all() {
			return { ...shown };
		},
		get(id) {
			const c = column(id);
			return c?.base ? given(c.base) : undefined;
		},
		set,
		reset() {
			shown = {};
			forget();
			redefine();
			o().onShownValuesChange?.({});
		}
	};

	/** A column of numbers, from its first values. */
	function numeric(c: Column<T>): boolean {
		if ((c as { showAs?: unknown }).showAs || c.shown) return true;
		const source = host.source();
		for (let i = 0; i < Math.min(source.length, 50); i++) {
			const v = host.value(i, c.base ?? c);
			if (v !== null && v !== undefined) return number(v) !== null;
		}
		return false;
	}

	menuParts(host).push((id) => {
		const c = column(id);
		if (!c || c.kind === 'selection') return [];
		const own = c.base ?? c;
		if ((own as { showAs?: unknown }).showAs === false || !numeric(c)) return [];
		const w = words();
		const now = c.shown;
		const item = (key: string, label: string, as: ShowValuesMode, more?: Partial<Settings>) => ({
			id: `show-as-${key}`,
			label,
			checked:
				now?.as === as &&
				(now.from ?? 'previous') === (more?.from ?? 'previous') &&
				(now.order ?? 'descending') === (more?.order ?? 'descending'),
			onAction: () => set(id, more ? { as, ...more } : as)
		});
		return [
			{
				id: 'show-as',
				label: w.showAs,
				items: [
					{ id: 'show-as-raw', label: w.raw, checked: !now, onAction: () => set(id, null) },
					item('total', w.percentOfTotal, 'percentOfTotal'),
					...(grouped() ? [item('parent', w.percentOfParent, 'percentOfParent')] : []),
					item('difference', w.difference, 'difference'),
					item('difference-first', w.differenceFirst, 'difference', { from: 'first' }),
					item('percent-difference', w.percentDifference, 'percentDifference'),
					item('percent-difference-first', w.percentDifferenceFirst, 'percentDifference', {
						from: 'first'
					}),
					item('running', w.runningTotal, 'runningTotal'),
					item('percent-running', w.percentRunningTotal, 'percentRunningTotal'),
					item('rank', w.rank, 'rank'),
					item('rank-ascending', w.rankAscending, 'rank', { order: 'ascending' })
				]
			}
		];
	});

	const hooks: PluginHooks<T, { shownValues: GridShowValuesApi }> = {
		define(defs) {
			return (defs as Column<T>[]).map((c) => {
				if (c.kind === 'selection') return c;
				const how = given(c);
				if (!how) return { ...c, base: c } as Column<T>;
				const header = `${c.header ?? c.id} (${words().short[how.as]})`;
				return {
					...c,
					base: c,
					shown: how,
					header,
					textValue: nameOf(c),
					align: 'right' as const,
					// The cell has the text of this module, not the content of the application.
					cell: undefined,
					aggregateCell: undefined
				} as Column<T>;
			});
		},
		view(ids) {
			filtered = ids;
			forget();
			return ids;
		},
		shape(ids) {
			list = ids;
			series.clear();
			return ids;
		},
		cell(cell, index, _position, c) {
			const col = c as Column<T>;
			const node = (cell as Cell)._t;
			if (!col.shown || !node) return;
			const value = valueOf(col, index);
			if (value === undefined) return;
			const next = text(col, index, value);
			if (node.data !== next) node.data = next;
		},
		refresh() {
			// The values can be new: the totals are made again when a cell asks.
			if (columns().some((c) => c.shown)) forget();
		},
		chrome() {
			if (listening) return;
			listening = true;
			host.root.addEventListener('hkg-rows', paint, { signal: ac.signal });
		},
		update(next) {
			const changed = next as Options & { data?: unknown; groupBy?: unknown };
			if (changed.data !== undefined || changed.groupBy !== undefined) forget();
			if ('shownValues' in changed) {
				shown = { ...changed.shownValues };
				forget();
				queueMicrotask(redefine);
			} else if ('locale' in changed || 'showValuesMessages' in changed)
				// The header names how the column shows its values, in the language of the grid.
				queueMicrotask(redefine);
			return undefined;
		},
		api: {
			shownValues: Object.assign(api, {
				/** For the export: the value and the text of a cell, when the module changes them. */
				read(index: number, id: string) {
					const c = column(id);
					if (!c?.shown) return;
					const value = valueOf(c, index);
					return value === undefined ? undefined : { value, text: text(c, index, value) };
				}
			})
		},
		destroy() {
			ac.abort();
		}
	};
	return hooks;
}

/** The module that shows values in relation to others, for `<Grid {showingValues}>`. */
export const showingValues = <T>(
	host: PluginHost<T>
): PluginHooks<T, { shownValues: GridShowValuesApi }> => createShowing(host);

export type { ShowValuesAs, ShowValuesMode, ShownValues } from '../user-columns.js';
