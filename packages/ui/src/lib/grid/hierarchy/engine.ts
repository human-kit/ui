/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/**
 * The rows that `grouping`, `tree` and `detail` add to a grid. The three modules share one list. An
 * application that imports none of them does not load this file.
 *
 * The list of the view has two kinds of indexes. An index below the number of items is an item. The others
 * are rows of this module: `n + 4 * x + kind`, so an index says what it is without a table.
 */
import { createSubscriber } from 'svelte/reactivity';
import type {
	ColumnDef,
	ExpansionEntry,
	GridDetailApi,
	GridExpansionApi,
	GridHierarchyMessages,
	GridOptions,
	GroupInfo,
	PluginHooks,
	PluginHost,
	Renderer,
	RowModel
} from '../core.js';
import { join, type RowHost } from './join.js';
import { toggleExpanded, type Expansion } from '../data/flat.js';
import { KeySet, type Key, type Source } from '../source.js';
import { en, es } from './messages.js';
import { ownControl } from './control.js';
import { HIERARCHY_CSS } from './styles.js';
import { gridStyles } from '../style-sheets.js';

/** The tree of the rows of a grid with groups or a tree, by the index of each row. */
export type Relations = {
	/** -1 for a row at the top. */
	parent(i: number): number;
	kind(i: number): 'node' | 'leaf' | 'total' | 'other';
	children(i: number): ArrayLike<number>;
	/** The items under a row. */
	leaves(i: number): ArrayLike<number>;
	/** The total of the column under a row. */
	aggregate(i: number, column: string): unknown;
	/** The name of a node. */
	label(i: number): string;
};

export const GROUP = 0,
	TOTAL = 1,
	DETAIL = 2,
	STATUS = 3;

/** The nodes of one view: items and groups, with their children. */
export type Forest = {
	roots: ArrayLike<number>;
	/** The entries below an entry, in their order. `undefined` for an entry that has none. */
	children(i: number): ArrayLike<number> | undefined;
	/** `true` when no child of this entry has children, such as the rows of a group. */
	run(i: number): boolean;
	/** The number of ids of group entries. */
	groups: number;
};

/** What `grouping` and `tree` give to the list. */
export type Provider<T = unknown> = {
	kind: 'group' | 'tree';
	/** The rows that the grid reads, when they are not the items of the application. */
	data?(data: readonly T[] | Source<T>): readonly T[] | Source<T>;
	source(source: Source<T>, data: readonly T[] | Source<T>): Source<T>;
	prepare(order: Uint32Array | null): Forest;
	/** The key of a node: a row key, or a text that starts with `hkg:` for a group. */
	key(i: number): Key;
	label(i: number): string;
	info(i: number): { field: string | undefined; value: unknown };
	/** The aggregate of a column for a node, or for all rows with -1. */
	aggregate(i: number, column: string): unknown;
	/** The number of rows below a node. */
	count?(i: number): number;
	columns(columns: ColumnDef<T>[]): ColumnDef<T>[];
	/** `true` when the expander and the label of this group are in this column. */
	holds(i: number, column: ColumnDef<T>): boolean;
	/** `true` when this column shows an aggregate in this row of the items. */
	gives(i: number, column: ColumnDef<T>): boolean;
	/** All the rows of a node, also the ones that the filter removes. */
	all(i: number): number[];
	/** `true` for a node whose rows the application did not give yet. */
	lazy?(i: number): boolean;
	load?(i: number): PromiseLike<unknown>;
	setChildren?(key: Key, rows: readonly T[] | undefined): void;
	update(changed: Partial<GridOptions<T>>): 'load' | 'view' | undefined;
	/** These rows of the source have new values, and the list is the same: a total can be different. */
	patch?(changed: ReadonlySet<number>): void;
};

/** What `detail` gives to the list. */
export type Details = {
	readonly size: number;
	/** A row can have a detail. */
	has(i: number): boolean;
	isOpen(i: number): boolean;
	set(i: number, open: boolean): void;
	keys(): Key[];
	replace(keys: Iterable<Key>): void;
	/** New rows. */
	load(): void;
	height(i: number): number;
	/** `row` is the index of the row of the detail in the list, for `host.resize`. */
	fill(cell: HTMLElement, i: number, row: number): void;
	paint(): void;
	destroy(): void;
};

type Cell = HTMLElement & {
	_t?: Text | null;
	_s?: string;
	_c: number;
	/** The core: the role of the cell is right. */
	_h?: boolean;
	/** The parts that this module put in the cell. */
	_hx?: Parts;
};
type Parts = {
	toggle?: HTMLElement;
	detail?: HTMLElement;
	count?: HTMLElement;
	content?: { element: HTMLElement; update(ctx: unknown): void; destroy?(): void; by: unknown };
	padded?: boolean;
	full?: string;
};
type Row = HTMLElement & { _p: number; _i: number };

const CSS = [
	...HIERARCHY_CSS,
	'.hkg-cb[hidden]{display:none}',
	// In a tree, the detail has its own picture, next to the expander of the tree.
	':where(.hkg-dt[data-icon])::before{content:"" / "";width:12px;height:10px;box-sizing:border-box;border:1.5px solid currentColor;border-block-start-width:4px;border-radius:var(--hkg-radius,2px);opacity:.55}',
	':where(.hkg-dt[data-icon][data-open])::before{opacity:1;background:color-mix(in srgb,currentColor 35%,transparent)}',
	'div:where(.hkg-head>.hkg-r[data-total],.hkg-foot>.hkg-r[data-total]){background:var(--hkg-group-bg,color-mix(in srgb,CanvasText 4%,var(--hkg-bg,Canvas)));border-block:0}',
	':where(.hkg-stick){position:absolute;inset-inline-start:0;z-index:2}',
	':where(.hkg-stick>.hkg-r){position:absolute;top:0;inset-inline-start:0;box-shadow:0 1px 0 color-mix(in srgb,CanvasText 18%,transparent)}',
	':where(.hkg-stick .hkg-c){cursor:pointer}',
	// A pinned cell covers its row. In these rows, it keeps the color of the row.
	'div:where(:is(.hkg-r[data-group],.hkg-r[data-total],.hkg-stick>.hkg-r)>.hkg-c[data-pinned]){background:inherit}',
	// Rows that grow with their content have no line height, so the text of a stuck row needs this.
	'div:where(.hkg-auto .hkg-stick>.hkg-r>.hkg-c){align-content:center}',
	':where(.hkg-full>.hkg-fa){flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;opacity:.75;font-weight:normal;margin-inline-start:8px}',
	'.hkg-c.hkg-sec.hkg-detail{display:block;padding:0;white-space:normal;overflow:auto;contain:layout;font-weight:normal;text-align:start;align-content:normal}',
	':where(.hkg-auto>.hkg-space>.hkg-view>.hkg-body>.hkg-r>.hkg-c.hkg-detail){padding:0}',
	':where(.hkg-detail-content){display:flow-root}'
];
const adoptStyles = gridStyles(...CSS);
const engines = new WeakMap<object, Engine<any>>();

const set = (e: Element, name: string, value: string | number | boolean | null | undefined) => {
	if (value === null || value === undefined) {
		if (e.hasAttribute(name)) e.removeAttribute(name);
	} else if (e.getAttribute(name) !== String(value)) e.setAttribute(name, String(value));
};
const element = (tag: string, cls: string) => {
	const e = document.createElement(tag);
	e.className = cls;
	return e;
};
/** A button that the pointer and a screen reader use. The keyboard uses the arrows. */
function button(cls: string) {
	const b = element('button', cls) as HTMLButtonElement;
	b.type = 'button';
	b.tabIndex = -1;
	return b;
}

export type Engine<T> = ReturnType<typeof createEngine<T>>;
/** The list of one grid. The three modules get the same one. */
export function engineOf<T>(host: PluginHost<T>): Engine<T> {
	let e = engines.get(host);
	if (!e) engines.set(host, (e = createEngine(host)));
	return e as Engine<T>;
}

function createEngine<T>(grid: PluginHost<T>) {
	// `join` adds these when the grid asks the module to extend it.
	const host = grid as PluginHost<T> & RowHost;
	let provider: Provider<T> | undefined;
	let details: Details | undefined;
	let source: Source<T>;
	let n = 0;
	let forest: Forest;
	/** The items in the order of the view, before the groups. */
	let order: Uint32Array | null = null;
	let sorted: unknown;
	let dirty = true;
	/** The list of the view. */
	let list = new Uint32Array(0);
	// One entry for each node: items first, then groups.
	let parent = new Int32Array(0),
		level = new Uint16Array(0),
		pos = new Int32Array(0),
		size = new Int32Array(0),
		from = new Int32Array(0),
		to = new Int32Array(0),
		/** The position of a node in the list, and the position after its rows. */
		at = new Int32Array(0),
		end = new Int32Array(0);
	/** The items of the view, parents before children. The rows of a node are one part of it. */
	let pre = new Uint32Array(0);
	let depth = 0;
	/** Running totals of the selected and the selectable rows, in the order of `pre`. */
	let chosen: Int32Array | undefined, choosable: Int32Array | undefined;
	let state: Expansion | undefined;
	let toggled = new Set<string>();
	/** The nodes that the user opened before their rows came. */
	const asked = new Set<string>();
	const loading = new Set<string>();
	const failed = new Set<string>();
	/** The content of the application in cells, to destroy it when its cell goes away. */
	const mounted = new Set<NonNullable<Parts['content']>>();
	let keys: Map<string, number> | undefined;
	let signature = '';
	let columns: unknown;
	let attached = false;
	let styled = false;
	let dead = false;
	const ac = new AbortController();
	const listeners: ((root: HTMLElement, signal: AbortSignal) => void)[] = [];
	let notify: (() => void) | undefined;
	const subscribe = createSubscriber((update) => {
		notify = update;
		return () => (notify = undefined);
	});

	const o = () => host.options();
	/** The columns that show. The grid gives them also before `grid` exists. */
	const shown = () => host.geometry.columns as unknown as ColumnDef<T>[];
	const words = (): GridHierarchyMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().hierarchyMessages
	});
	const display = () => o().groupDisplay ?? 'column';
	const code = (kind: number, x: number) => n + 4 * x + kind;
	const kindOf = (i: number) => (i < n ? -1 : (i - n) & 3);
	const xOf = (i: number) => (i - n) >>> 2;
	const slot = (i: number) => (i < n ? i : n + ((i - n) >>> 2));
	const codeOf = (s: number) => (s < n ? s : code(GROUP, s - n));

	const childrenOf = (i: number) =>
		kindOf(i) < 1 && forest ? (forest.children(i) as ArrayLike<number> | undefined) : undefined;
	const lazy = (i: number) => kindOf(i) < 1 && !!provider?.lazy?.(i);
	const isNode = (i: number) => kindOf(i) < 1 && (childrenOf(i) !== undefined || lazy(i));
	const keyText = (i: number) => String(key(i));

	function levelOf(i: number): number {
		const kind = kindOf(i);
		if (kind < 1) return level[slot(i)] ?? 0;
		const up = parentOf(i);
		return up < 0 ? 0 : level[slot(up)] + 1;
	}
	function parentOf(i: number): number {
		const kind = kindOf(i);
		if (kind < 1) return parent[slot(i)] ?? -1;
		if (kind === TOTAL) return xOf(i) ? code(GROUP, xOf(i) - 1) : -1;
		return xOf(i);
	}

	function stateOpen(i: number, k?: string): boolean {
		const given = typeof state === 'object' ? state.open : state;
		const open = given ?? true;
		const base = typeof open === 'number' ? levelOf(i) < open : open;
		return toggled.size ? base !== toggled.has(k ?? keyText(i)) : base;
	}
	function isOpen(i: number): boolean {
		if (lazy(i)) {
			const k = keyText(i);
			return asked.has(k) && stateOpen(i, k);
		}
		return stateOpen(i);
	}
	function readState(next: Expansion | undefined) {
		state = next;
		toggled = new Set(typeof next === 'object' ? next.toggled : undefined);
	}

	// ───── the list ─────
	/** Reads the nodes once for each new order: levels, siblings and the rows of each node. */
	function prepare() {
		forest = provider ? provider.prepare(order) : flat();
		const slots = n + forest.groups;
		if (parent.length !== slots) {
			parent = new Int32Array(slots);
			level = new Uint16Array(slots);
			pos = new Int32Array(slots);
			size = new Int32Array(slots);
			from = new Int32Array(slots);
			to = new Int32Array(slots);
			at = new Int32Array(slots);
			end = new Int32Array(slots);
		}
		parent.fill(-1);
		level.fill(0);
		if (pre.length !== n) pre = new Uint32Array(n);
		depth = 0;
		keys = undefined;
		chosen = choosable = undefined;
		let k = 0;
		// Without recursion: a chain of parents can be very long.
		const lists: ArrayLike<number>[] = [forest.roots];
		const nodes: number[] = [-1];
		const next: number[] = [0];
		while (lists.length) {
			const top = lists.length - 1,
				children = lists[top],
				j = next[top]++;
			if (j >= children.length) {
				const node = nodes[top];
				if (node >= 0) to[slot(node)] = k;
				lists.pop();
				nodes.pop();
				next.pop();
				continue;
			}
			const i = children[j],
				s = slot(i),
				up = nodes[top];
			parent[s] = up;
			level[s] = top;
			pos[s] = j + 1;
			size[s] = children.length;
			from[s] = k;
			if (i < n) pre[k++] = i;
			const inside = forest.children(i);
			if (inside === undefined) {
				to[s] = k;
				continue;
			}
			depth = Math.max(depth, top + 1);
			if (forest.run(i)) {
				for (let c = 0, len = inside.length; c < len; c++) {
					const r = inside[c];
					parent[r] = i;
					level[r] = top + 1;
					pos[r] = c + 1;
					size[r] = len;
					from[r] = k;
					pre[k++] = r;
					to[r] = k;
				}
				to[s] = k;
			} else {
				lists.push(inside);
				nodes.push(i);
				next.push(0);
			}
		}
		if (k < pre.length) pre = pre.subarray(0, k);
		dirty = false;
		sorted = host.sort();
	}
	/** The items without groups, for a grid that has only details. */
	function flat(): Forest {
		const roots = order ?? Uint32Array.from({ length: n }, (_, i) => i);
		return { roots, children: () => undefined, run: () => false, groups: 0 };
	}
	/** Writes the list of the open nodes. A group of rows is one copy. */
	function emit() {
		const opened = details?.size ?? 0;
		const totals = provider?.kind === 'group' ? (o().groupTotals ?? 'none') : 'none';
		const grand = provider && !o().pinGrandTotal ? (o().grandTotal ?? 'none') : 'none';
		const out = new Uint32Array(n + 4 * forest.groups + opened + loading.size + failed.size + 2);
		let len = 0;
		at.fill(-1);
		const lists: ArrayLike<number>[] = [forest.roots];
		const nodes: number[] = [-1];
		const next: number[] = [0];
		if (grand === 'top') out[len++] = code(TOTAL, 0);
		const close = (node: number) => {
			if (totals === 'bottom' && node >= n) out[len++] = code(TOTAL, xOf(node) + 1);
			end[slot(node)] = len;
		};
		while (lists.length) {
			const top = lists.length - 1,
				children = lists[top],
				j = next[top]++;
			if (j >= children.length) {
				const node = nodes[top];
				if (node >= 0) close(node);
				lists.pop();
				nodes.pop();
				next.pop();
				continue;
			}
			const i = children[j],
				s = slot(i);
			at[s] = len;
			out[len++] = i;
			if (opened && i < n && details!.isOpen(i)) out[len++] = code(DETAIL, i);
			const inside = forest.children(i);
			const waits = lazy(i);
			if (inside === undefined && !waits) continue;
			if (!isOpen(i)) {
				end[s] = len;
				if (waits && loading.has(keyText(i))) out[len++] = code(STATUS, i);
				continue;
			}
			if (totals === 'top' && i >= n) out[len++] = code(TOTAL, xOf(i) + 1);
			if (waits) {
				out[len++] = code(STATUS, i);
				end[s] = len;
			} else if (forest.run(i)) {
				if (!opened) {
					out.set(inside!, len);
					len += inside!.length;
				} else
					for (let c = 0; c < inside!.length; c++) {
						const r = inside![c];
						out[len++] = r;
						if (details!.isOpen(r)) out[len++] = code(DETAIL, r);
					}
				close(i);
			} else {
				lists.push(inside!);
				nodes.push(i);
				next.push(0);
			}
		}
		if (grand === 'bottom') out[len++] = code(TOTAL, 0);
		list = out.subarray(0, len);
		return list;
	}

	// ───── keys and lookups ─────
	function key(i: number): Key {
		const kind = kindOf(i);
		if (kind < 0) return provider ? provider.key(i) : source.key(i);
		if (kind === GROUP) return provider!.key(i);
		if (kind === TOTAL) {
			const up = parentOf(i);
			return up < 0 ? 'hkg:t:' : `hkg:t:${keyText(up).slice(6)}`;
		}
		return `hkg:${kind === DETAIL ? 'd' : 's'}:${String(source.key(xOf(i)))}`;
	}
	/** The index of a node or a row from its key. */
	function indexOf(k: Key): number {
		if (typeof k === 'string' && k.startsWith('hkg:')) {
			if (!keys) {
				keys = new Map();
				for (let g = 0; g < (forest?.groups ?? 0); g++) {
					const i = code(GROUP, g);
					if (childrenOf(i)) keys.set(keyText(i), i);
				}
			}
			const found = keys.get(k);
			if (found !== undefined) return found;
			if (k[4] === 't') {
				if (k.length === 6) return code(TOTAL, 0);
				const group = indexOf(`hkg:g:${k.slice(6)}`);
				return group < 0 ? -1 : code(TOTAL, xOf(group) + 1);
			}
			const kind = k[4] === 'd' ? DETAIL : k[4] === 's' ? STATUS : -1;
			if (kind < 0) return -1;
			const row = indexOfRow(k.slice(6));
			return row < 0 ? -1 : code(kind, row);
		}
		if (typeof k === 'number' && k >= 0 && k < n && source.key(k) === k) return k;
		for (let i = 0; i < n; i++) if (source.key(i) === k) return i;
		return -1;
	}
	const indexOfRow = (text: string) => {
		for (let i = 0; i < n; i++) if (String(source.key(i)) === text) return i;
		return -1;
	};
	const current = () => {
		const active = host.grid.active;
		return active.header ? -1 : (list[active.row] ?? -1);
	};

	// ───── texts ─────
	/** The text of an aggregate, or of the value of a group. */
	function show(v: unknown, column: ColumnDef<T> | undefined, fn?: unknown): string {
		if (v === null || v === undefined) return '';
		// A format with a second parameter needs a row, and a group has none.
		if (column?.format && column.format.length < 2 && fn !== 'count')
			return column.format(v, undefined as never);
		if (v instanceof Date) return v.toLocaleDateString(o().locale);
		if (typeof v === 'boolean') return o().messages![v ? 'yes' : 'no'];
		if (typeof v === 'number' && !Number.isInteger(v))
			return String(fn === 'avg' ? Math.round(v * 100) / 100 : Number(v.toPrecision(12)));
		return String(v);
	}
	// Not the column of the boxes or of the row numbers: they are too narrow for a name.
	const firstData = () => shown().find((c) => c.kind !== 'selection' && !c.fitRows);
	/** The column of a row of this module that has its name. */
	const named = (i: number, column: ColumnDef<T>) =>
		display() === 'rows'
			? column.id === firstData()?.id
			: kindOf(i) === TOTAL
				? column.id === (shown().find((c) => c.tree) ?? firstData())?.id
				: provider!.holds(i, column);
	function label(i: number): string {
		if (kindOf(i) === TOTAL) {
			const up = parentOf(i);
			return up < 0 ? words().grandTotal : words().total(provider!.label(up));
		}
		return provider!.label(i);
	}
	/** The node whose aggregates a row shows. */
	const measured = (i: number) => (kindOf(i) === TOTAL ? parentOf(i) : i);

	function value(i: number, column: ColumnDef<T>): unknown {
		const kind = kindOf(i);
		if (kind > TOTAL) return undefined;
		if (kind >= 0 && named(i, column)) return label(i);
		return column.aggregate ? provider!.aggregate(measured(i), column.id) : undefined;
	}
	function text(i: number, column: ColumnDef<T>): string {
		const kind = kindOf(i);
		if (kind > TOTAL) return '';
		if (kind >= 0 && named(i, column)) return label(i);
		return column.aggregate
			? show(provider!.aggregate(measured(i), column.id), column, column.aggregate)
			: '';
	}

	// ───── selection ─────
	const hierarchical = () =>
		!!provider && o().selectionMode !== 'none' && (o().groupSelects ?? 'filtered') !== 'self';
	function counts() {
		if (chosen) return;
		chosen = new Int32Array(pre.length + 1);
		choosable = new Int32Array(pre.length + 1);
		for (let k = 0; k < pre.length; k++) {
			const i = pre[k],
				can = host.isSelectable(i);
			choosable[k + 1] = choosable[k] + +can;
			chosen[k + 1] = chosen[k] + +(can && host.isSelected(i));
		}
	}
	/** All, some or none of the rows of a node. */
	function selected(i: number): boolean | 'mixed' | undefined {
		if (!hierarchical() || kindOf(i) > GROUP || !isNode(i)) return undefined;
		let some = 0,
			all = 0;
		if (o().groupSelects === 'all') {
			for (const r of provider!.all(i))
				if (host.isSelectable(r)) {
					all++;
					if (host.isSelected(r)) some++;
				}
		} else {
			counts();
			const s = slot(i);
			some = chosen![to[s]] - chosen![from[s]];
			all = choosable![to[s]] - choosable![from[s]];
		}
		return some === 0 ? false : some >= all ? true : 'mixed';
	}
	const owns = (i: number) => i >= n || (hierarchical() && isNode(i));
	function select(i: number) {
		if (!hierarchical() || kindOf(i) > GROUP || !isNode(i)) return;
		const on = selected(i) !== true;
		const rows =
			o().groupSelects === 'all' ? provider!.all(i) : pre.subarray(from[slot(i)], to[slot(i)]);
		host.select(rows, on, o().selectionMode === 'single' && on);
	}
	function checkbox(cell: HTMLElement, i: number) {
		const state = selected(i);
		const box = cell.querySelector<HTMLElement>(':scope>.hkg-cb');
		if (state === undefined) {
			if (box) box.hidden = true;
			return;
		}
		host.box(cell, { checked: state, disabled: false, header: false, key: key(i) });
		const made = cell.querySelector<HTMLElement>(':scope>.hkg-cb')!;
		made.hidden = false;
		set(made, 'aria-label', words().selectGroup(provider!.label(i)));
	}

	// ───── open and close ─────
	function changed() {
		keys = undefined;
		o().onExpandedChange?.(state ?? true);
		host.relayout();
		notify?.();
	}
	function load(i: number) {
		const k = keyText(i);
		if (loading.has(k) || !provider?.load) return;
		loading.add(k);
		failed.delete(k);
		host.grid.announce(words().loading);
		provider.load(i).then(
			() => {
				if (dead) return;
				loading.delete(k);
				host.reload();
				notify?.();
			},
			() => {
				if (dead) return;
				loading.delete(k);
				failed.add(k);
				host.relayout();
				host.grid.announce(words().failed);
			}
		);
	}
	/** Changes one node, without a new list. */
	function mark(i: number, open: boolean): boolean {
		if (!isNode(i) || isOpen(i) === open) return false;
		const k = keyText(i),
			waits = lazy(i);
		if (waits && open) asked.add(k);
		if (stateOpen(i, k) !== open) readState(toggleExpanded(state, k));
		if (waits && open) load(i);
		return true;
	}
	function setOpen(i: number, open: boolean) {
		if (mark(i, open)) changed();
	}
	function openAll(next: Expansion) {
		if (next === false || next === 0) asked.clear();
		readState(typeof next === 'object' ? next : { open: next, toggled: [] });
		changed();
	}
	function emitKeys() {
		const keys = details!.keys();
		o().onDetailKeysChange?.(new KeySet(keys.length, () => keys));
	}
	function setDetail(i: number, open: boolean): boolean {
		if (!details || kindOf(i) !== -1 || !details.has(i) || details.isOpen(i) === open) return false;
		details.set(i, open);
		emitKeys();
		host.relayout();
		notify?.();
		return true;
	}

	// ───── cells ─────
	const parts = (cell: Cell) => (cell._hx ??= {});
	function place(cell: Cell, name: 'toggle' | 'detail' | 'count', cls: string, on: boolean) {
		const p = cell._hx;
		let e = p?.[name];
		if (!on) {
			if (e?.parentElement === cell) e.remove();
			return undefined;
		}
		if (!e) e = parts(cell)[name] = name === 'count' ? element('span', cls) : button(cls);
		if (e.parentElement !== cell) cell.append(e);
		return e;
	}
	/** Content of the application in a cell or in a full row. */
	function content(cell: Cell, renderer: Renderer<any> | undefined, ctx: unknown) {
		let c = cell._hx?.content;
		if (c && (!renderer || c.by !== renderer || !c.element.isConnected)) {
			c.destroy?.();
			c.element.remove();
			mounted.delete(c);
			c = parts(cell).content = undefined;
		}
		if (!renderer) return;
		if (c) return c.update(ctx);
		const holder = element('span', 'hkg-gc');
		cell.append(holder);
		const made = renderer(holder, ctx);
		c = parts(cell).content = {
			element: holder,
			by: renderer,
			update: (x) => made.update(x as never),
			destroy: () => made.destroy?.()
		};
		mounted.add(c);
	}
	/** Removes all that this module put in a cell. */
	function strip(cell: Cell) {
		const p = cell._hx;
		if (!p) return;
		p.toggle?.remove();
		p.detail?.remove();
		p.count?.remove();
		content(cell, undefined, undefined);
		if (p.padded) cell.style.paddingInlineStart = '';
		p.padded = false;
	}
	function expander(b: HTMLElement | undefined, i: number, name: () => string) {
		if (!b) return;
		const open = isOpen(i);
		set(b, 'data-open', open ? '' : null);
		set(b, 'aria-label', open ? words().collapse(name()) : words().expand(name()));
	}
	function detailButton(b: HTMLElement | undefined, i: number) {
		if (!b) return;
		const open = details!.isOpen(i);
		set(b, 'data-open', open ? '' : null);
		set(b, 'aria-expanded', open);
		const name = host.rowName(i);
		set(b, 'aria-label', open ? words().hideDetail(name) : words().showDetail(name));
	}
	const info = (i: number): GroupInfo => {
		const s = slot(i),
			{ field, value } = provider!.info(i);
		return {
			key: key(i),
			level: level[s] + 1,
			count: provider!.count?.(i) ?? to[s] - from[s] - (i < n ? 1 : 0),
			expanded: isOpen(i),
			field,
			value,
			label: provider!.label(i)
		};
	};
	/** The snippet `group` is for row groups. A level of a path in a tree shows its name. */
	const groupSnippet = () => (provider!.kind === 'group' ? o().group : undefined);
	const groupContext = (i: number) => ({
		group: info(i),
		expanded: isOpen(i),
		toggle: () => setOpen(indexOf(key(i)), !isOpen(indexOf(key(i))))
	});
	const aggregateContext = (i: number, column: ColumnDef<T>) => {
		const node = measured(i);
		return {
			value: provider!.aggregate(node, column.id),
			group: node >= n ? info(node) : undefined,
			row: node >= 0 && node < n ? source.row(node) : undefined,
			column
		};
	};
	/** The places of the expanders and of the text, in the column of the hierarchy. */
	function places(column: ColumnDef<T>, deep: number, toggles: boolean, more = 0) {
		const width = (column as { w?: number }).w ?? 200;
		const levels = Math.max(1, depth);
		const step = Math.max(0, Math.min(16, (width - 96) / levels));
		const start = 4 + deep * step;
		const slots = (toggles ? 24 : 0) + more;
		return { start, detail: start + slots - more, space: start + slots + (slots ? 2 : 4) };
	}
	/** The indent and the expander of the column of the hierarchy. */
	function indent(cell: Cell, column: ColumnDef<T>, deep: number, toggles: boolean, more = 0) {
		const { start, detail: at, space } = places(column, deep, toggles, more);
		cell.style.paddingInlineStart = `${space}px`;
		if (cell.style.overflow) cell.style.overflow = '';
		parts(cell).padded = true;
		const { toggle, detail } = cell._hx!;
		if (toggle) toggle.style.insetInlineStart = `${start}px`;
		if (detail) detail.style.insetInlineStart = `${at}px`;
	}

	/** The same places as `itemCell` and `extraCell`, for the HTML of the server. */
	function firstPlaces(i: number, column: ColumnDef<T>) {
		if (i >= n) {
			const kind = kindOf(i);
			if (kind > TOTAL) return undefined;
			const node = kind === GROUP && (display() === 'rows' || provider!.holds(i, column)),
				name = named(i, column);
			if (!node && !(name && (kind !== TOTAL || depth))) return undefined;
			const deep = column.id === 'hkg:group' || display() !== 'columns' ? levelOf(i) : 0;
			const { start, space } = places(column, deep, true);
			const counted = name && kind === GROUP && provider!.kind === 'group';
			return {
				space,
				open: isOpen(i),
				toggle: node ? start : undefined,
				named: name,
				count: counted ? `(${info(i).count.toLocaleString(o().locale)})` : undefined
			};
		}
		if (!column.tree) return undefined;
		const hasDetail = !!details?.has(i);
		if (display() === 'inline' && provider?.kind === 'group' && !hasDetail) return undefined;
		const node = provider?.kind === 'tree' && isNode(i);
		const room = !!provider && (provider.kind === 'tree' || column.id.startsWith('hkg:'));
		const deep = provider?.kind === 'tree' || column.id === 'hkg:group' ? level[i] : 0;
		const { start, detail, space } = places(column, deep, room || node, hasDetail ? 24 : 0);
		return {
			space,
			open: node ? isOpen(i) : hasDetail && details!.isOpen(i),
			toggle: node ? start : undefined,
			detail: hasDetail ? detail : undefined
		};
	}

	/** A cell of an item in the column of the hierarchy, or with an aggregate. */
	function itemCell(cell: Cell, i: number, column: ColumnDef<T>) {
		const node = provider?.kind === 'tree' && isNode(i);
		if (node && column.aggregate && cell._t) {
			const s = column.aggregateCell
				? ''
				: show(provider!.aggregate(i, column.id), column, column.aggregate);
			if (s !== cell._s) cell._t.data = cell._s = s;
		}
		if (node && column.aggregate && column.aggregateCell && cell._t) {
			content(cell, column.aggregateCell, aggregateContext(i, column));
			return;
		}
		if (!column.tree) return strip(cell);
		// The names of the rows stay in their place when the names of the groups are in the same column.
		if (display() === 'inline' && provider?.kind === 'group' && !details?.has(i))
			return strip(cell);
		content(cell, undefined, undefined);
		place(cell, 'count', 'hkg-gn', false);
		const hasDetail = !!details && details.has(i);
		// In a tree and in groups, each row keeps the room of the expander, so that the texts align.
		const room = !!provider && (provider.kind === 'tree' || column.id.startsWith('hkg:'));
		const toggle = place(cell, 'toggle', 'hkg-tg', node);
		const detail = place(cell, 'detail', 'hkg-dt', hasDetail);
		if (detail) set(detail, 'data-icon', provider?.kind === 'tree' ? '' : null);
		expander(toggle, i, () => host.rowName(i));
		detailButton(detail, i);
		if (provider || details)
			indent(
				cell,
				column,
				provider?.kind === 'tree' || column.id === 'hkg:group' ? level[i] : 0,
				room || node,
				hasDetail ? 24 : 0
			);
		set(cell, 'aria-expanded', node ? isOpen(i) : null);
	}
	function extraCell(cell: Cell, i: number, column: ColumnDef<T>) {
		if (column.kind === 'selection') {
			checkbox(cell, i);
			return;
		}
		const kind = kindOf(i);
		const name = kind <= TOTAL && named(i, column);
		const node = kind === GROUP && provider!.holds(i, column);
		const custom = name
			? kind === GROUP
				? groupSnippet()
				: // The column of the names is a column of the application: its total is where the name of the total is.
					display() === 'inline' && column.aggregate
					? column.aggregateCell
					: undefined
			: kind <= TOTAL && column.aggregate
				? column.aggregateCell
				: undefined;
		const s = kind > TOTAL || custom ? '' : text(i, column);
		if (cell._t && s !== cell._s) cell._t.data = cell._s = s;
		content(
			cell,
			custom,
			custom ? (name && kind === GROUP ? groupContext(i) : aggregateContext(i, column)) : undefined
		);
		const counted = name && kind === GROUP && provider!.kind === 'group';
		const count = place(cell, 'count', 'hkg-gn', counted && !custom);
		if (count) count.textContent = `(${info(i).count.toLocaleString(o().locale)})`;
		const toggle = place(cell, 'toggle', 'hkg-tg', node);
		place(cell, 'detail', 'hkg-dt', false);
		expander(toggle, i, () => provider!.label(i));
		// A total of a grid with no groups has no expander beside it: its name starts as the other texts.
		if ((name && (kind !== TOTAL || depth)) || node) {
			const deep = column.id === 'hkg:group' || display() === 'inline' ? levelOf(i) : 0;
			indent(cell, column, deep, true);
		} else if (cell._hx?.padded) {
			cell.style.paddingInlineStart = '';
			cell._hx.padded = false;
		}
		set(cell, 'aria-expanded', node ? isOpen(i) : null);
		// The name of the row is its header. The core sets the role again when the cell has an item.
		set(cell, 'role', name ? 'rowheader' : 'gridcell');
		cell._h = undefined;
	}

	/** The only cell of a row as wide as the grid. */
	function fill(d: HTMLElement, i: number) {
		const cell = d as Cell,
			kind = kindOf(i),
			role = kind === DETAIL ? 'detail' : kind === STATUS ? 'status' : 'group';
		const p = parts(cell);
		if (p.full !== role) {
			strip(cell);
			cell.textContent = '';
			cell._hx = { full: role };
			cell.className = `hkg-c hkg-sec ${role === 'detail' ? 'hkg-detail' : 'hkg-full'}`;
			cell.style.paddingInlineStart = '';
		}
		if (kind === DETAIL) return details!.fill(cell, xOf(i), i);
		if (kind === STATUS) {
			const node = xOf(i),
				k = keyText(node),
				error = failed.has(k);
			let message = cell.querySelector<HTMLElement>(':scope>.hkg-fl');
			if (!message) cell.append((message = element('span', 'hkg-fl')));
			const words_ = words();
			message.textContent = error ? words_.failed : words_.loading;
			let retry = cell.querySelector<HTMLElement>(':scope>.hkg-retry');
			if (error && !retry) {
				retry = button('hkg-btn hkg-retry');
				cell.append(retry);
			}
			if (retry) {
				retry.textContent = words_.retry;
				if (!error) retry.remove();
			}
			cell.style.paddingInlineStart = `${8 + (level[node] + 1) * 16 + 24}px`;
			return;
		}
		// A group or a total as one line.
		const node = kind === GROUP;
		const up = node ? i : parentOf(i);
		cell.style.paddingInlineStart = `${4 + (node ? levelOf(i) : levelOf(i)) * 16}px`;
		let toggle = cell.querySelector<HTMLElement>(':scope>.hkg-tg');
		if (!toggle) {
			toggle = button('hkg-tg');
			cell.prepend(toggle);
		}
		toggle.style.visibility = node ? '' : 'hidden';
		if (node) expander(toggle, i, () => provider!.label(i));
		const boxed = node && hierarchical() && o().selectionMode === 'multiple';
		let box = cell.querySelector<HTMLElement>(':scope>.hkg-cb');
		if (boxed) {
			if (!box) {
				box = element('span', 'hkg-cb');
				box.setAttribute('role', 'checkbox');
				toggle.after(box);
			}
			const state = selected(i)!;
			box.hidden = false;
			set(box, 'data-grid-checkbox', '');
			set(box, 'aria-checked', state);
			set(box, 'aria-label', words().selectGroup(provider!.label(i)));
		} else if (box) box.hidden = true;
		let name = cell.querySelector<HTMLElement>(':scope>.hkg-fl');
		if (!name) cell.append((name = element('span', 'hkg-fl')));
		const custom = node ? groupSnippet() : undefined;
		name.textContent = custom ? '' : label(i);
		name.hidden = !!custom;
		content(cell, custom, custom ? groupContext(i) : undefined);
		let count = cell.querySelector<HTMLElement>(':scope>.hkg-gn');
		if (!count) cell.append((count = element('span', 'hkg-gn')));
		count.textContent = node && !custom ? `(${info(i).count.toLocaleString(o().locale)})` : '';
		let values = cell.querySelector<HTMLElement>(':scope>.hkg-fa');
		if (!values) cell.append((values = element('span', 'hkg-fa')));
		const texts: string[] = [];
		for (const c of shown())
			if (c.aggregate) {
				const s = show(provider!.aggregate(up, c.id), c, c.aggregate);
				if (s) texts.push(`${c.textValue ?? c.header ?? c.id}: ${s}`);
			}
		values.textContent = texts.join(' · ');
		count.hidden = !count.textContent;
		values.hidden = !texts.length;
		// A cell that the grid uses again gets new content at its end.
		if (cell.lastElementChild !== values) cell.append(count, values);
	}

	// ───── keys and pointer ─────
	function key_(event: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean {
		const row = target.classList.contains('hkg-r') ? (target as Row) : null;
		if (!row && target !== cell && !target.classList.contains('hkg-cb')) return false;
		const i = current();
		if (i < 0) return false;
		const kind = kindOf(i);
		const done = () => {
			event.preventDefault();
			return true;
		};
		const bare = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
		const node = isNode(i);
		if (kind === DETAIL) {
			if (!bare || (event.key !== 'Enter' && event.key !== 'F2')) return false;
			const first = cell?.querySelector<HTMLElement>(
				'[tabindex="0"],a[href],button:not([tabindex="-1"]),input,select,textarea,[tabindex]:not([tabindex="-1"])'
			);
			first?.focus();
			return done();
		}
		if (kind === STATUS) {
			if (event.key !== 'Enter' && event.key !== ' ') return false;
			const item = xOf(i);
			if (failed.has(keyText(item))) load(item);
			return done();
		}
		if (event.key === 'Enter' && bare && kind === GROUP) {
			if (!event.repeat) setOpen(i, !isOpen(i));
			return done();
		}
		if (event.key === ' ' && kind === GROUP) {
			if (!event.repeat) select(i);
			return done();
		}
		// The arrows and `*` open and close on a row, and on the cell with the expander. In other cells they move.
		const holder =
			!!row || kind >= 0
				? !!row || !!cell?.querySelector(':scope>.hkg-tg') || !!cell?.classList.contains('hkg-full')
				: !!cell?.querySelector(':scope>.hkg-tg,:scope>.hkg-dt');
		if (event.key === '*' && (holder || kind === GROUP)) {
			const up = parentOf(i);
			const siblings = up < 0 ? forest.roots : childrenOf(up)!;
			let any = false;
			for (let j = 0; j < siblings.length; j++) any = mark(siblings[j], true) || any;
			if (any) changed();
			return done();
		}
		const arrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
		if (!arrow || !bare) return false;
		const forward = (event.key === 'ArrowRight') !== host.geometry.rtl;
		if (!holder) return false;
		const detail = kind < 0 && !!details?.has(i);
		if (forward) {
			if (node && !isOpen(i)) {
				setOpen(i, true);
				return done();
			}
			if (!node && detail && setDetail(i, true)) return done();
			return false;
		}
		if (node && isOpen(i)) {
			setOpen(i, false);
			return done();
		}
		if (detail && setDetail(i, false)) return done();
		if (!row) return false;
		const up = parentOf(i);
		if (up < 0) return false;
		host.grid.focus(list.indexOf(up), undefined);
		(host.root.querySelector(':focus')?.closest('.hkg-r') as HTMLElement | null)?.focus();
		return done();
	}

	function click(event: MouseEvent, d: HTMLElement, double: boolean): boolean {
		const target = event.target as HTMLElement;
		const row = d.parentElement as Row;
		const container = row.parentElement!;
		const stuck = container.classList.contains('hkg-stick');
		if (container.classList.contains('hkg-head') && !row.hasAttribute('data-grid-fixed'))
			return false;
		if (row.hasAttribute('data-grid-fixed')) return true;
		const p = row._p;
		const i = list[p];
		if (i === undefined) return false;
		const kind = kindOf(i);
		const column =
			kind < 0 || !d.classList.contains('hkg-sec') ? d.getAttribute('data-column') : null;
		const focus = () => host.grid.focus(p, column ?? undefined);
		const toggle = !!target.closest('.hkg-tg') && d.contains(target.closest('.hkg-tg'));
		if (stuck) {
			// A stuck row is a copy: the click goes to the row.
			if (!double) {
				host.grid.scrollToIndex(p);
				host.grid.focus(p, column ?? undefined);
				if (toggle || d.classList.contains('hkg-full')) setOpen(i, !isOpen(i));
			}
			return true;
		}
		if (toggle) {
			if (!double) {
				focus();
				setOpen(i, !isOpen(i));
			}
			return true;
		}
		if (target.closest('.hkg-dt')) {
			if (!double) {
				focus();
				setDetail(i, !details!.isOpen(i));
			}
			return true;
		}
		if (kind < 0) return false;
		if (kind === DETAIL) {
			// A click in the content stays in the content.
			if (!target.closest('a,button,input,select,textarea,label,[tabindex]:not(.hkg-c),.hkg'))
				focus();
			else if (target === d) focus();
			return true;
		}
		if (kind === STATUS) {
			if (target.closest('.hkg-retry')) load(xOf(i));
			focus();
			return true;
		}
		if (target.closest('.hkg-cb')) {
			if (double) return true;
			focus();
			select(i);
			return true;
		}
		// A control of the application in the row keeps its focus and its click.
		if (ownControl(target, d)) return true;
		// A row as wide as the grid opens with one click, and its second click does nothing. In a column, a
		// click only moves the focus, and a double click opens.
		const full = d.classList.contains('hkg-full');
		if (double) {
			if (!full && kind === GROUP && d.querySelector(':scope>.hkg-tg')) setOpen(i, !isOpen(i));
			return true;
		}
		focus();
		if (full && kind === GROUP && event.detail <= 1) setOpen(i, !isOpen(i));
		return true;
	}

	// ───── the model of the core ─────
	const rows: RowModel<T> = {
		data: (data) => provider?.data?.(data) ?? data,
		source(next, data) {
			attach();
			if (!signature) {
				readState(o().expanded);
				signature = shape();
				columns = o().columns;
			}
			source = provider ? provider.source(next, data) : next;
			n = source.length;
			dirty = true;
			details?.load();
			return source;
		},
		view(given) {
			if (dirty || given !== order || sorted !== host.sort()) {
				order = given;
				prepare();
			}
			return emit();
		},
		key,
		indexOf,
		tall: () => !!details?.size,
		height: (i) => (kindOf(i) === DETAIL ? details!.height(xOf(i)) : undefined),
		full(i) {
			const kind = kindOf(i);
			return kind > TOTAL || (kind >= 0 && display() === 'rows' && provider?.kind === 'group');
		},
		copies: (i) => kindOf(i) <= TOTAL,
		first: firstPlaces,
		owns,
		gives: (i, column) =>
			i >= n || (!!column.aggregate && provider !== undefined && provider.gives(i, column)),
		value: (i, column) => (i >= n ? value(i, column) : provider!.aggregate(i, column.id)),
		text: (i, column) =>
			i >= n ? text(i, column) : show(provider!.aggregate(i, column.id), column, column.aggregate),
		selected,
		select,
		stale() {
			chosen = choosable = undefined;
		},
		columns(given) {
			let out = provider ? provider.columns(given) : given;
			if (provider?.kind !== 'group' || details) {
				const tree =
					out.find((c) => c.id === o().treeColumn) ??
					out.find((c) => c.rowHeader && !c.id.startsWith('hkg:')) ??
					out.find((c) => c.kind !== 'selection' && !c.id.startsWith('hkg:'));
				if (tree) out = out.map((c) => (c === tree ? { ...c, tree: true } : c));
			}
			return out;
		},
		row(element, i, position) {
			const kind = kindOf(i),
				deep = provider ? levelOf(i) : kind === DETAIL ? 1 : 0;
			const fixed = position < 0;
			if (fixed) element.setAttribute('role', 'row');
			const s = slot(i),
				sibling = kind < 1 && !fixed;
			set(element, 'aria-level', fixed ? 1 : deep + 1);
			set(element, 'aria-posinset', sibling ? pos[s] : null);
			set(element, 'aria-setsize', sibling ? size[s] : null);
			const node = !fixed && isNode(i);
			const detail = kind < 0 && !!details?.has(i);
			set(element, 'aria-expanded', node ? isOpen(i) : detail ? details!.isOpen(i) : null);
			set(element, 'data-group', kind === GROUP ? '' : null);
			set(element, 'data-total', kind === TOTAL ? '' : null);
			set(element, 'data-detail', kind === DETAIL ? '' : null);
			set(element, 'data-level', deep + 1);
			set(element, 'data-busy', kind === STATUS && loading.has(keyText(xOf(i))) ? '' : null);
		},
		cell(element, i, position, column) {
			const cell = element as Cell;
			if (i >= n) return extraCell(cell, i, column);
			if (column.kind === 'selection') {
				const box = cell.querySelector<HTMLElement>(':scope>.hkg-cb');
				if (box) box.hidden = false;
				if (hierarchical() && isNode(i)) checkbox(cell, i);
				return;
			}
			// A cell that this module never touched, in a column that it does not change: no work.
			if (!cell._hx && !column.tree && !(column.aggregate && provider?.kind === 'tree')) return;
			if (cell.hasAttribute('aria-expanded') && !column.tree) cell.removeAttribute('aria-expanded');
			itemCell(cell, i, column);
		},
		fill: (cell, i) => fill(cell, i),
		keydown: key_,
		click,
		paint() {
			if (!styled) adopt();
			for (const c of mounted)
				if (!c.element.isConnected) {
					c.destroy?.();
					mounted.delete(c);
				}
			details?.paint();
		},
		fixed() {
			const where = provider && o().pinGrandTotal ? (o().grandTotal ?? 'none') : 'none';
			return [where === 'top' ? [code(TOTAL, 0)] : [], where === 'bottom' ? [code(TOTAL, 0)] : []];
		},
		sticky(y) {
			const out: { index: number; position: number; top: number }[] = [];
			if (!o().stickyGroups || !provider || !list.length) return out;
			const geometry = host.geometry;
			let used = 0;
			for (let deep = 0; deep < depth; deep++) {
				let i = list[geometry.rowAt(y + used)];
				if (i === undefined) break;
				if (kindOf(i) > GROUP) i = parentOf(i);
				while (i >= 0 && level[slot(i)] > deep) i = parent[slot(i)];
				if (i < 0 || level[slot(i)] !== deep || !isNode(i) || !isOpen(i)) break;
				const position = at[slot(i)];
				if (position < 0 || geometry.top(position) >= y + used) break;
				const height = geometry.size(position),
					after = end[slot(i)],
					bottom =
						after < list.length
							? geometry.top(after)
							: geometry.top(after - 1) + geometry.size(after - 1);
				out.push({ index: i, position, top: Math.min(used, bottom - y - height) });
				used += height;
			}
			return out;
		},
		inset(position) {
			if (!o().stickyGroups || !provider) return 0;
			const i = list[position];
			return i === undefined ? 0 : levelOf(i) * host.geometry.size(position);
		},
		reveal(i) {
			if (i < 0 || !provider) return false;
			let opened = false;
			for (let up = parentOf(i); up >= 0; up = parentOf(up)) opened = mark(up, true) || opened;
			if (opened) o().onExpandedChange?.(state ?? true);
			return opened;
		},
		near(i) {
			const kind = kindOf(i);
			let found = kind === DETAIL && !details!.isOpen(xOf(i)) ? xOf(i) : i;
			if (kind === STATUS) found = xOf(i);
			for (let up = parentOf(found); up >= 0; up = parentOf(up)) if (!isOpen(up)) found = up;
			return found;
		},
		update(given) {
			const n_ = given as Partial<GridOptions<T>>;
			let out = provider?.update(n_);
			if ('expanded' in n_) {
				readState(n_.expanded);
				out ??= 'view';
			}
			if ('detailKeys' in n_ && details) {
				details.replace(n_.detailKeys ?? []);
				out ??= 'view';
			}
			// `n_` has only the new options. The others stay, so read the whole set after the core merges it.
			const next = shape({ ...o(), ...n_ });
			if (next !== signature || (n_.columns && n_.columns !== columns)) {
				signature = next;
				columns = n_.columns ?? columns;
				dirty = true;
				out ??= 'view';
			}
			if (out) dirty = true;
			// The panels read the names of the columns and the texts of the language.
			if ('columns' in n_ || 'locale' in n_ || 'hierarchyMessages' in n_) notify?.();
			return out;
		}
	};
	/** The options that change the look of the list. */
	function shape(options: GridOptions<T> = o()) {
		return JSON.stringify([
			options.groupBy,
			options.groupDisplay,
			options.groupColumn,
			options.groupTotals,
			options.grandTotal,
			options.pinGrandTotal,
			options.stickyGroups,
			typeof options.groupSort === 'string' ? options.groupSort : null,
			options.groupSelects,
			options.keepGroupedColumns,
			options.treeColumn,
			options.locale
		]);
	}

	// ───── the page ─────
	function adopt() {
		const root = host.root.getRootNode() as Document | ShadowRoot;
		if (!root.adoptedStyleSheets || !host.root.isConnected) return;
		adoptStyles(host.root);
		styled = true;
	}
	/** The listeners, on the first rows of a grid on a page. */
	function attach() {
		if (attached || typeof document === 'undefined' || !host.root) return;
		attached = true;
		queueMicrotask(() => {
			if (dead) return;
			const root = host.root;
			// A press on an expander keeps the focus on its cell.
			root.addEventListener(
				'mousedown',
				(e) => {
					const t = e.target as HTMLElement;
					if (t.closest('.hkg-tg,.hkg-dt,.hkg-stick,.hkg-retry')) e.preventDefault();
				},
				{ signal: ac.signal }
			);
			// The focus in the content of a detail keeps its row.
			root.addEventListener(
				'focusin',
				(e) => {
					const t = e.target as HTMLElement;
					let cell = t.closest<HTMLElement>('.hkg-c');
					while (cell && cell.closest('.hkg') !== root)
						cell = cell.closest('.hkg')!.parentElement!.closest<HTMLElement>('.hkg-c');
					if (cell && cell !== t && cell.classList.contains('hkg-detail'))
						host.hold((cell.parentElement as Row)._p);
				},
				{ signal: ac.signal }
			);
			// The module of transactions changes rows in place.
			root.addEventListener(
				'hkg-rows',
				(e) => provider?.patch?.((e as CustomEvent<ReadonlySet<number>>).detail),
				{ signal: ac.signal }
			);
			for (const listen of listeners) listen(root, ac.signal);
			adopt();
		});
	}

	// ───── the methods of the application ─────
	const find = (k: Key) => {
		const i = indexOf(k);
		return i >= 0 && isNode(i) ? i : -1;
	};
	const change = (k: Key, open: boolean) => {
		const i = find(k);
		if (i < 0) return false;
		setOpen(i, open);
		return true;
	};
	/** All the nodes, also the ones in closed groups, in their order. */
	function nodes() {
		const out: number[] = [];
		const stack = Array.from(forest.roots).reverse();
		while (stack.length) {
			const i = stack.pop()!;
			if (!isNode(i)) continue;
			out.push(i);
			const inside = forest.children(i);
			if (inside && !forest.run(i))
				for (let j = inside.length - 1; j >= 0; j--) stack.push(inside[j]);
		}
		return out;
	}
	const expansion: GridExpansionApi<T> = {
		get groupBy() {
			subscribe();
			return [...(o().groupBy ?? [])];
		},
		setGroupBy(ids) {
			const next = [...ids];
			if (provider?.kind !== 'group' || next.join('\u001f') === (o().groupBy ?? []).join('\u001f'))
				return;
			host.grid.update({ groupBy: next });
			o().onGroupByChange?.(next);
			notify?.();
			const named = expansion.groupable;
			host.grid.announce(
				next.length
					? words().groupedBy(
							next.map((id) => named.find((c) => c.id === id)?.label ?? id).join(', ')
						)
					: words().ungrouped
			);
		},
		get messages() {
			subscribe();
			return words();
		},
		get groupable() {
			subscribe();
			return (host.columns() as ColumnDef<T>[])
				.filter(
					(c) =>
						c.kind !== 'selection' &&
						(c.groupable ?? (!c.aggregate && (!!c.accessorKey || !!c.accessor || !!c.format)))
				)
				.map((c) => ({ id: c.id, label: c.textValue ?? c.header ?? c.id }));
		},
		get expanded() {
			subscribe();
			return state ?? true;
		},
		setExpanded(next) {
			if (JSON.stringify(next) === JSON.stringify(state)) return;
			readState(next);
			keys = undefined;
			host.relayout();
			notify?.();
		},
		isExpanded(k) {
			subscribe();
			const i = find(k);
			return i >= 0 && isOpen(i);
		},
		expand: (k) => change(k, true),
		collapse: (k) => change(k, false),
		toggle(k) {
			const i = find(k);
			return i >= 0 && change(k, !isOpen(i));
		},
		expandAll() {
			openAll(true);
			host.grid.announce(words().expandedAll);
		},
		collapseAll() {
			openAll(false);
			host.grid.announce(words().collapsedAll);
		},
		expandToLevel: (levels) => openAll(levels),
		list: () => nodes().map(info),
		aggregate(k, column) {
			const i = k === null ? -1 : indexOf(k);
			if ((k !== null && i < 0) || !provider) return undefined;
			return provider.aggregate(i, column);
		},
		at(position): ExpansionEntry<T> | undefined {
			const i = list[position];
			if (i === undefined) return undefined;
			const kind = kindOf(i);
			if (kind < 0) return { kind: 'row', key: source.key(i), row: source.row(i) as T };
			if (kind === GROUP) return { kind: 'group', key: key(i), group: info(i) };
			if (kind === TOTAL) {
				const up = parentOf(i);
				return { kind: 'total', key: key(i), group: up < 0 ? undefined : info(up) };
			}
			const row = source.row(xOf(i)) as T;
			return {
				kind: kind === DETAIL ? 'detail' : failed.has(keyText(xOf(i))) ? 'error' : 'loading',
				key: key(i),
				row
			};
		},
		setChildren(k, next) {
			if (!provider?.setChildren) return;
			asked.add(String(k));
			provider.setChildren(k, next);
			failed.delete(String(k));
			host.reload();
		},
		dropZone: () => () => {}
	};
	// For the export: the index of the row at a position of all the rows, and its depth. For the module that
	// shows values in relation to others: what is above and next to a row. -1 is all the rows.
	const relations: Relations = {
		parent: parentOf,
		kind: (i) => (kindOf(i) === TOTAL ? 'total' : isNode(i) ? 'node' : i < n ? 'leaf' : 'other'),
		children: (i) => (i < 0 ? (forest?.roots ?? []) : (childrenOf(i) ?? [])),
		leaves: (i) => (i < 0 ? pre : pre.subarray(from[slot(i)], to[slot(i)])),
		aggregate: (i, column) => provider?.aggregate(i, column),
		label: (i) => (i < 0 ? '' : (provider?.label(i) ?? ''))
	};
	Object.assign(expansion, {
		entryAt: (p: number) => (p < list.length ? [list[p], levelOf(list[p])] : undefined),
		relations,
		indexOfGroup: (k: Key) => indexOf(k)
	});
	const detailApi: GridDetailApi = {
		get keys() {
			subscribe();
			return details!.keys();
		},
		set(next) {
			const before = details!.keys();
			const after = [...next];
			if (before.length === after.length && after.every((k) => before.includes(k))) return;
			details!.replace(after);
			host.relayout();
			notify?.();
		},
		isOpen(k) {
			subscribe();
			const i = indexOf(k);
			return i >= 0 && details!.isOpen(i);
		},
		open: (k) => setDetail(indexOf(k), true),
		close: (k) => setDetail(indexOf(k), false),
		toggle(k) {
			const i = indexOf(k);
			return i >= 0 && setDetail(i, !details!.isOpen(i));
		},
		closeAll() {
			if (!details!.size) return;
			details!.replace([]);
			emitKeys();
			host.relayout();
			notify?.();
		}
	};

	const hooks: PluginHooks<T, { expansion?: GridExpansionApi<T>; details?: GridDetailApi }> = {
		rows,
		extend: (kernel) => void Object.assign(rows, join(kernel, rows, ac.signal)),
		api: {
			get expansion() {
				return provider ? expansion : undefined;
			},
			get details() {
				return details ? detailApi : undefined;
			}
		},
		destroy() {
			dead = true;
			ac.abort();
			for (const c of mounted) c.destroy?.();
			mounted.clear();
			details?.destroy();
		}
	};

	return {
		host: grid,
		hooks,
		words,
		show,
		/** The number of items. */
		get length() {
			return n;
		},
		/** The list must be made again. */
		invalidate() {
			dirty = true;
		},
		setDetail,
		notify: () => notify?.(),
		subscribe,
		/** Adds listeners to the grid when it is on the page. */
		listen(add: (root: HTMLElement, signal: AbortSignal) => void) {
			listeners.push(add);
		},
		expansion,
		use(next: Provider<T>) {
			if (provider && provider.kind !== next.kind)
				console.warn('[Grid]: Use `grouping` or `tree`, not both. The grid uses the first one.');
			else provider ??= next;
		},
		detail(next: Details) {
			details = next;
		},
		codeOf
	};
}
