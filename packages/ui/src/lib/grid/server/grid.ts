/* eslint-disable @typescript-eslint/no-explicit-any -- rows of each type go through this file. */
/**
 * How the rows of a server live in a grid. One part draws group rows and error rows. The other one sends the
 * query of the grid to the source, asks for the rows of the view and keeps the selection by key.
 */
import { createSubscriber } from 'svelte/reactivity';
import type {
	ColumnDef,
	ExpansionEntry,
	GridExpansionApi,
	GridHierarchyMessages,
	GridKernel,
	GridOptions,
	GridRow,
	GroupInfo,
	PluginHooks,
	PluginHost,
	Renderer,
	RowModel,
	SortDescriptor,
	Width
} from '../core.js';
import { dragHubOf } from '../columns/drag.js';
import type { Expansion } from '../data/flat.js';
import { ServerGroup, type ServerRequest } from '../data/server.js';
import { prune } from '../filter/model.js';
import { ownControl } from '../hierarchy/control.js';
import { en as groupsEn, es as groupsEs } from '../hierarchy/messages.js';
import { HIERARCHY_CSS } from '../hierarchy/styles.js';
import { adoptBar } from '../overlays/bar.js';
import { Bits, type Key, type Source } from '../source.js';
import { en, es, type GridServerMessages } from './messages.js';

/** The source of `createServerSource`, with what this file also reads. */
type Inner = Source<unknown> & {
	view(from: number, to: number): void;
	setQuery(query: Record<string, unknown>): void;
	readonly query: Record<string, unknown>;
	refresh(index?: number): void;
	retry(): void;
	status(index: number): string;
	toggle(index: number): void;
	readonly expandedKeys: string[];
	apply(change: unknown): { missing: Key[] };
	readonly total: number | undefined;
	readonly loading: boolean;
	readonly aggregates: Readonly<Record<string, unknown>> | undefined;
	readonly pivotColumns: readonly string[] | undefined;
	subscribe(listener: () => void): () => void;
	destroy(): void;
	request(): ServerRequest;
	walk(run: (flat: number, row: unknown) => void): void;
	fails(run: (from: number, to: number, error: unknown, kept: boolean) => void): void;
	place(index: number): { depth: number; index: number; size: number | undefined } | null;
	hold(index: number): void;
	readonly blockSize: number;
	setBlockSize(size: number): void;
};

/** What the source and the modules of a grid share. */
export type ServerLink = {
	inner: Inner;
	source: Source<unknown>;
	parse: ((input: unknown) => unknown) | undefined;
	keyOfRow(row: unknown): Key;
	pivot: string[];
	/** Reads the name of a column that a pivot made. */
	pivotColumn: ((name: string) => { path: readonly string[]; field: string }) | undefined;
	moved: boolean;
	selection: {
		readonly mode: 'include' | 'exclude';
		keys(): ReadonlySet<Key>;
		has(key: Key): boolean;
		set(mode: 'include' | 'exclude', keys: Set<Key>, fromApi: boolean): boolean;
		watch(watcher: (fromApi: boolean) => void): () => void;
	};
};

/** The first code of the rows of this module. It is above each position of a row. */
const BASE = 2 ** 30;
const GROUP = 0,
	STATUS = 1;
const GROUP_COLUMN = 'hkg:group';
/** The time that a jump of the scroll waits before it asks for rows. */
const SETTLE = 60;

const code = (kind: number, flat: number) => BASE + 2 * flat + kind;
const flatOf = (i: number) => (i < BASE ? i : (i - BASE) >>> 1);
const kindOf = (i: number) => (i < BASE ? -1 : (i - BASE) & 1);

const CSS = [
	...HIERARCHY_CSS,
	'.hkg-cb[hidden]{display:none}',
	'div:where(.hkg-r[data-group]>.hkg-c[data-pinned]){background:inherit}',
	// A row that did not load: a bar where each value goes, with the size of a line of text.
	':where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c>*){visibility:hidden}',
	':where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c:not(.hkg-sec))::after{content:"";position:absolute;top:50%;inset-inline-start:var(--hkg-start,8px);width:min(60% - 12px,120px);height:10px;margin-top:-5px;border-radius:var(--hkg-radius,5px);background:color-mix(in srgb,currentColor 11%,transparent);animation:hkg-wait 1.4s ease-in-out infinite}',
	':where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c:nth-child(3n))::after{width:min(45% - 6px,90px)}',
	':where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c:nth-child(3n+2))::after{width:min(75% - 12px,150px)}',
	':where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c[style*=": end"])::after{inset-inline:auto var(--hkg-start,8px)}',
	':where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c[style*=": center"])::after{inset-inline-start:50%;translate:-50% 0}',
	// The checkbox of a row that did not load.
	'div:where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c:has(>.hkg-cb))::after{width:16px;height:16px;margin-top:-8px;border-radius:var(--hkg-radius,4px);inset-inline-start:var(--hkg-start,8px)}',
	// A row of a block that failed waits for a new try: the bar stays and does not move.
	':where(.hkg-body>.hkg-r[aria-busy=true][data-failed]>.hkg-c)::after{animation:none;opacity:.55}',
	'@keyframes hkg-wait{50%{opacity:.45}}',
	'@media (prefers-reduced-motion:reduce){:where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c)::after{animation:none}}',
	'@media (forced-colors:active){:where(.hkg-body>.hkg-r[aria-busy=true]>.hkg-c)::after{forced-color-adjust:none;background:GrayText}}',
	'.hkg-c.hkg-sec.hkg-full[data-grid-error]{font-weight:normal}'
];
const sheets = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();

function adopt(root: HTMLElement) {
	const own = root.getRootNode() as Document | ShadowRoot;
	if (!own.adoptedStyleSheets) return;
	let sheet = sheets.get(own);
	if (!sheet) {
		const view = root.ownerDocument.defaultView as unknown as typeof globalThis;
		sheet = new view.CSSStyleSheet();
		for (const rule of CSS)
			try {
				sheet.insertRule(rule, sheet.cssRules.length);
			} catch {
				/* the browser does not know the rule */
			}
		sheets.set(own, sheet);
	}
	if (!own.adoptedStyleSheets.includes(sheet))
		own.adoptedStyleSheets = [...own.adoptedStyleSheets, sheet];
}

const set = (e: Element, name: string, value: string | number | boolean | null | undefined) => {
	if (value === null || value === undefined) {
		if (e.hasAttribute(name)) e.removeAttribute(name);
	} else if (e.getAttribute(name) !== String(value)) e.setAttribute(name, String(value));
};

type Options = GridOptions<any> & {
	pageSize?: number | 'auto';
	pagination?: unknown;
};
type TextCell = HTMLElement & {
	_t: Text | null;
	_s: string;
	/** What the core knows of the role of the cell. */
	_h?: boolean;
	/** What this module put in the cell. */
	_sv?: {
		toggle?: HTMLElement;
		count?: HTMLElement;
		content?: { holder: HTMLElement; by: unknown; update(x: unknown): void; destroy(): void };
		padded?: boolean;
	};
};

function connect(host: PluginHost<any>, link: ServerLink) {
	const { inner } = link;
	const o = () => host.options() as Options;
	const lang = () => (o().locale?.toLowerCase().startsWith('es') ? 'es' : 'en');
	const words = (): GridServerMessages => (lang() === 'es' ? es : en);
	const groupWords = (): GridHierarchyMessages => ({
		...(lang() === 'es' ? groupsEs : groupsEn),
		...o().hierarchyMessages
	});
	/** `false` when the application gave the grid different items. */
	const mine = () => o().data === link.source;
	const num = (n: number) => n.toLocaleString(o().locale);

	let kernel: GridKernel<any> | undefined;
	let dead = false;
	let started = false;

	// ───── what the loaded rows are ─────
	let groups = new Map<number, ServerGroup>();
	let failed: { from: number; to: number; slot: number }[] = [];
	/** The position of the first row in view, in the flat list. */
	let top = 0;

	const grouped = () => (o().groupBy?.length ?? 0) > 0;
	const columns = () => host.columns() as ColumnDef<any>[];
	const columnOf = (id: string) => columns().find((c) => c.id === id);
	const fieldOf = (id: string) => columnOf(id)?.accessorKey ?? id;
	const nameOf = (id: string) => {
		const c = columnOf(id);
		return c?.textValue ?? c?.header ?? id;
	};

	/** Reads the groups and the failed blocks of the source. */
	function read() {
		groups = new Map();
		if (grouped())
			inner.walk((flat, row) => {
				if (row instanceof ServerGroup) groups.set(flat, row);
			});
		const blocks: { from: number; to: number }[] = [];
		old = 0;
		inner.fails((from, to, _error, kept) => {
			// Old rows stay in view: their error goes below the grid, not in the place of a row.
			if (kept) old++;
			else blocks.push({ from, to });
		});
		// Blocks next to each other show one error.
		failed = [];
		for (const { from, to } of blocks.sort((a, b) => a.from - b.from)) {
			const last = failed[failed.length - 1];
			if (last && from <= last.to) last.to = to;
			else failed.push({ from, to, slot: 0 });
		}
		for (const f of failed) f.slot = Math.min(f.to - 1, Math.max(f.from, top));
	}
	/** The blocks with old rows that a refresh could not load. */
	let old = 0;
	/** One error for all of them, below the rows, with one new try. */
	let banner: HTMLElement | undefined;
	function warn() {
		const root = host.root;
		if (!old) {
			if (banner) root.style.maxHeight = '';
			banner?.remove();
			banner = undefined;
			return;
		}
		if (banner) return;
		const doc = root.ownerDocument;
		banner = doc.createElement('div');
		banner.setAttribute('data-grid-banner', '');
		banner.setAttribute('data-grid-error', '');
		banner.style.cssText =
			'box-sizing:border-box;display:flex;align-items:center;gap:12px;margin-top:8px;padding:6px 12px;' +
			'border-radius:var(--hkg-radius,8px);background:Canvas;color:CanvasText;' +
			'border:1px solid color-mix(in srgb,CanvasText 25%,transparent)';
		const message = doc.createElement('span');
		message.textContent = groupWords().failed;
		const again = doc.createElement('button');
		again.type = 'button';
		again.className = 'hkg-retry';
		again.textContent = groupWords().retry;
		again.addEventListener('click', () => {
			// The button goes away: the focus returns to the grid.
			host.grid.focus(host.grid.active.row ?? 0);
			retry();
		});
		banner.append(message, again);
		root.after(banner);
		root.style.maxHeight = `calc(100% - ${banner.offsetHeight + 8}px)`;
	}
	const failedAt = (flat: number) => failed.find((f) => flat >= f.from && flat < f.to);

	/** The text of a value of a group, or of an aggregate. */
	function show(value: unknown, column: ColumnDef<any> | undefined, fn?: unknown): string {
		if (value === null || value === undefined) return '';
		// A format with a second parameter needs a row, and a group has none.
		if (column?.format && column.format.length < 2 && fn !== 'count')
			try {
				return column.format(value as never, undefined as never);
			} catch {
				// A server sends a date as a text, and a format of dates cannot read it.
			}
		if (typeof value === 'boolean') return o().messages![value ? 'yes' : 'no'];
		// As the groups of rows in the browser write them.
		if (typeof value === 'number' && !Number.isInteger(value))
			return String(fn === 'avg' ? Math.round(value * 100) / 100 : Number(value.toPrecision(12)));
		return String(value);
	}
	/** The column of a level of groups. */
	const levelColumn = (field: string) =>
		columns().find((c) => (c.accessorKey ?? c.id) === field) ?? columnOf(field);
	const labelOf = (group: ServerGroup) =>
		group.value === null || group.value === ''
			? groupWords().blank
			: show(group.value, levelColumn(group.field));
	const info = (group: ServerGroup): GroupInfo => ({
		key: 'hkg:g:' + group.key,
		level: group.depth + 1,
		count: group.count ?? 0,
		expanded: group.expanded,
		field: levelColumn(group.field)?.id ?? group.field,
		value: group.value,
		label: labelOf(group)
	});

	// ───── open and closed groups ─────
	const groupByKey = (key: Key) => {
		for (const [flat, group] of groups) if ('hkg:g:' + group.key === key) return { flat, group };
		return undefined;
	};
	/** Groups that load later open down to this level. */
	let openTo = 0;
	const seen = new Set<string>();
	function emitExpanded() {
		o().onExpandedChange?.({
			open: false,
			toggled: inner.expandedKeys.map((k) => 'hkg:g:' + k)
		});
		notify?.();
	}
	function toggle(flat: number, open?: boolean) {
		const group = groups.get(flat);
		if (!group || (open !== undefined && group.expanded === open)) return;
		openTo = 0;
		inner.toggle(flat);
		update();
		emitExpanded();
		host.say(
			group.expanded ? groupWords().collapse(labelOf(group)) : groupWords().expand(labelOf(group))
		);
	}
	/** Opens or closes all the groups that loaded, from the last one, so that positions stay. */
	function openAll(levels: number) {
		openTo = levels;
		for (;;) {
			const next = [...groups]
				.filter(([, g]) => g.expanded !== g.depth < levels)
				.sort((a, b) => b[0] - a[0]);
			if (!next.length) break;
			for (const [flat] of next) inner.toggle(flat);
			read();
		}
		update();
		emitExpanded();
	}
	function setExpanded(state: Expansion) {
		if (typeof state !== 'object') return openAll(state === true ? Infinity : Number(state) || 0);
		if (state.open) return openAll(state.open === true ? Infinity : state.open);
		const want = new Set([...(state.toggled ?? [])].map((k) => k.replace(/^hkg:g:/, '')));
		openTo = 0;
		const now = new Set(inner.expandedKeys);
		if (want.size === now.size && [...want].every((k) => now.has(k))) return;
		(inner as unknown as { setExpandedKeys(keys: Iterable<string>): void }).setExpandedKeys(want);
		update();
		emitExpanded();
	}

	let notify: (() => void) | undefined;
	const subscribe = createSubscriber((u) => {
		notify = u;
		return () => (notify = undefined);
	});
	let dropZone: GridExpansionApi['dropZone'] = () => () => {};
	const expansion: GridExpansionApi<any> = {
		get groupBy() {
			subscribe();
			return [...(o().groupBy ?? [])];
		},
		setGroupBy(ids) {
			const next = [...ids];
			if (next.join('\u001f') === (o().groupBy ?? []).join('\u001f')) return;
			host.grid.update({ groupBy: next });
			o().onGroupByChange?.(next);
			notify?.();
			host.grid.announce(
				next.length ? groupWords().groupedBy(next.map(nameOf).join(', ')) : groupWords().ungrouped
			);
		},
		get messages() {
			subscribe();
			return groupWords();
		},
		get groupable() {
			subscribe();
			return columns()
				.filter(
					(c) =>
						c.kind !== 'selection' &&
						c.id !== GROUP_COLUMN &&
						(c.groupable ?? (!c.aggregate && !!c.accessorKey))
				)
				.map((c) => ({ id: c.id, label: c.textValue ?? c.header ?? c.id }));
		},
		get expanded() {
			subscribe();
			return openTo
				? openTo
				: { open: false, toggled: inner.expandedKeys.map((k) => 'hkg:g:' + k) };
		},
		setExpanded,
		isExpanded(key) {
			subscribe();
			return !!groupByKey(key)?.group.expanded;
		},
		expand(key) {
			const found = groupByKey(key);
			if (found) toggle(found.flat, true);
			return !!found;
		},
		collapse(key) {
			const found = groupByKey(key);
			if (found) toggle(found.flat, false);
			return !!found;
		},
		toggle(key) {
			const found = groupByKey(key);
			if (found) toggle(found.flat);
			return !!found;
		},
		expandAll() {
			openAll(Infinity);
			host.grid.announce(groupWords().expandedAll);
		},
		collapseAll() {
			openAll(0);
			host.grid.announce(groupWords().collapsedAll);
		},
		expandToLevel: openAll,
		list: () => [...groups].sort((a, b) => a[0] - b[0]).map(([, g]) => info(g)),
		aggregate(key, id) {
			const field = fieldOf(id);
			if (key === null) return inner.aggregates?.[field];
			return groupByKey(key)?.group.values[field];
		},
		at(position): ExpansionEntry<any> | undefined {
			const i = indexAt(position);
			if (i < 0) return undefined;
			const flat = flatOf(i);
			const group = groups.get(flat);
			if (group) return { kind: 'group', key: 'hkg:g:' + group.key, group: info(group) };
			const row = link.source.row(flat);
			return {
				kind: row === undefined ? 'loading' : 'row',
				key: link.source.key(flat),
				row
			} as never;
		},
		setChildren() {},
		selectedCount() {
			subscribe();
			const { mode, keys } = link.selection;
			if (mode === 'include') return keys().size;
			return o().groupBy?.length || inner.total === undefined ? null : inner.total - keys().size;
		},
		dropZone: (element, drop) => dropZone(element, drop)
	};

	// For the export: the index of the row at a position of the view, and its depth.
	Object.assign(expansion, {
		entryAt: (p: number) => {
			const i = indexAt(p);
			return i < 0 ? undefined : [i, inner.place(flatOf(i))?.depth ?? 0];
		}
	});

	/** The index of the row at a position of the view. */
	const indexAt = (p: number) => {
		const now = kernel!.now();
		return p < 0 || p >= now.count ? -1 : now.view ? now.view[p] : p;
	};

	// ───── the columns that the pivot of the server made ─────
	/** By default the parts of a name have a `|` between them, and the last one is the field of the value. */
	const readName = (name: string) => {
		if (link.pivotColumn) return link.pivotColumn(name);
		const path = name.split('|');
		return { field: path.pop()!, path };
	};
	let names: readonly string[] = [];
	/** The generated columns, with their parts. Empty without a pivot. */
	function pivoted() {
		// After a new sort or filter, the columns stay until the response gives them again.
		if (!link.pivot.length) names = [];
		else if (inner.pivotColumns) names = inner.pivotColumns;
		// A response with a total and no names: the pivot gives no columns.
		else if (inner.total !== undefined) names = [];
		return names.map((name) => ({ name, ...readName(name) }));
	}
	const columnOfField = (field: string) => columns().find((c) => (c.accessorKey ?? c.id) === field);
	const several = (parts: ReturnType<typeof pivoted>) =>
		new Set(parts.map((p) => p.field)).size > 1;
	/** The columns of the values go away, and one column for each name of the server takes their place. */
	function pivotColumns(list: ColumnDef<any>[]): ColumnDef<any>[] {
		const parts = pivoted();
		if (!parts.length) return list;
		const many = several(parts),
			grouping = !!(o() as { headerGroups?: unknown }).headerGroups;
		const rest = list
			.filter((c) => {
				const field = c.accessorKey ?? c.id;
				return c.kind === 'selection' || (!c.aggregate && !link.pivot.includes(field));
			})
			// Many columns come: the ones that stay keep a width that shows their text.
			.map((c) => (c.kind === 'selection' ? c : { ...c, minWidth: c.minWidth ?? (120 as const) }));
		const made = parts.map(({ name, path, field }): ColumnDef<any> => {
			const source = columnOfField(field);
			const label = source ? nameOf(source.id) : field;
			const format = source?.format;
			return {
				id: name,
				accessorKey: name,
				// With header groups, the titles above hold the start of the name.
				header: grouping
					? many || !path.length
						? label
						: path[path.length - 1]
					: [...path, ...(many || !path.length ? [label] : [])].join(' / '),
				textValue: [...path, label].join(', '),
				// A format with a second parameter needs a row of the source.
				format: format && format.length < 2 ? format : undefined,
				aggregate: source?.aggregate ?? 'sum',
				sortable: source?.sortable,
				align: source?.align ?? 'right',
				defaultWidth: '1fr' as Width,
				minWidth: source?.minWidth ?? 112
			};
		});
		return [...rest, ...made];
	}
	type Titles = { id: string; header: string; columns: (string | Titles)[] };
	/** The groups of the header, from the parts of the names. */
	function pivotGroups(): Titles[] {
		const parts = pivoted(),
			many = several(parts);
		const top: (string | Titles)[] = [];
		const found = new Map<string, Titles>();
		for (const { name, path } of parts) {
			let inside = top;
			// With one value, the last part is the title of the column itself.
			const levels = many ? path.length : path.length - 1;
			for (let d = 0; d < levels; d++) {
				const id = 'pv:' + path.slice(0, d + 1).join('|');
				let group = found.get(id);
				if (!group) {
					found.set(id, (group = { id, header: path[d], columns: [] }));
					inside.push(group);
				}
				inside = group.columns;
			}
			inside.push(name);
		}
		return top.filter((child): child is Titles => typeof child !== 'string');
	}
	let laid = '';
	/** The titles of the application, to put them back when the pivot ends. */
	let titles: { own: unknown } | undefined;
	/** Puts the columns again when the names of the pivot change. */
	function repivot() {
		const parts = pivoted();
		const next = parts.length ? JSON.stringify([link.pivot, names]) : '';
		if (next === laid) return;
		laid = next;
		queueMicrotask(() => {
			if (dead) return;
			const options = o() as Options & { headerGroups?: unknown; columnGroups?: unknown };
			if (options.headerGroups && (parts.length || titles)) {
				titles ??= { own: options.columnGroups };
				host.grid.update({
					columnGroups: parts.length ? pivotGroups() : (titles.own ?? [])
				} as never);
				if (!parts.length) titles = undefined;
			}
			host.relay();
			host.say(words().pivoted(parts.length, num(parts.length)));
		});
	}

	// ───── the content of rows of this module ─────
	const mounted = new Set<TextCell>();
	function strip(cell: TextCell) {
		const own = cell._sv;
		if (!own) return;
		own.toggle?.remove();
		own.count?.remove();
		own.content?.destroy();
		own.content?.holder.remove();
		if (own.padded) cell.style.paddingInlineStart = '';
		cell._sv = undefined;
		mounted.delete(cell);
	}
	function content(cell: TextCell, renderer: Renderer<any> | undefined, ctx: unknown) {
		let now = cell._sv?.content;
		if (now && (now.by !== renderer || !now.holder.isConnected)) {
			now.destroy();
			now.holder.remove();
			now = cell._sv!.content = undefined;
		}
		if (!renderer) return;
		if (now) return now.update(ctx);
		const holder = cell.ownerDocument.createElement('span');
		holder.className = 'hkg-gc';
		cell.append(holder);
		const made = renderer(holder, ctx as never);
		(cell._sv ??= {}).content = {
			holder,
			by: renderer,
			update: (x) => made.update(x as never),
			destroy: () => made.destroy?.()
		};
		mounted.add(cell);
	}
	function write(cell: TextCell, text: string) {
		if (cell._t && text !== cell._s) cell._t.data = cell._s = text;
	}

	function groupCell(cell: TextCell, flat: number, column: ColumnDef<any>) {
		const group = groups.get(flat);
		if (column.kind === 'selection') {
			const box = cell.querySelector<HTMLElement>(':scope>.hkg-cb');
			if (box) box.hidden = true;
			return;
		}
		if (!group) return write(cell, '');
		// Only the name of a group is the header of its row. The core sets the role again for a row of an item.
		set(cell, 'role', column.id === GROUP_COLUMN ? 'rowheader' : 'gridcell');
		cell._h = undefined;
		const field = column.accessorKey ?? column.id;
		if (column.id !== GROUP_COLUMN) {
			const value = column.aggregate ? group.values[field] : undefined;
			const custom = value === undefined ? undefined : column.aggregateCell;
			write(cell, custom ? '' : show(value, column, column.aggregate));
			content(cell, custom, custom && { value, group: info(group), row: undefined, column });
			return;
		}
		set(cell, 'aria-expanded', group.expanded);
		const custom = o().group as Renderer<any> | undefined;
		write(cell, custom ? '' : labelOf(group));
		content(
			cell,
			custom,
			custom && { group: info(group), expanded: group.expanded, toggle: () => toggle(flat) }
		);
		const own = (cell._sv ??= {});
		const doc = cell.ownerDocument;
		if (!own.toggle) {
			const button = (own.toggle = doc.createElement('button'));
			button.type = 'button';
			button.className = 'hkg-tg';
			button.tabIndex = -1;
		}
		if (own.toggle.parentElement !== cell) cell.append(own.toggle);
		set(own.toggle, 'data-open', group.expanded ? '' : null);
		const name = labelOf(group);
		set(
			own.toggle,
			'aria-label',
			group.expanded ? groupWords().collapse(name) : groupWords().expand(name)
		);
		if (group.count !== undefined && !custom) {
			own.count ??= doc.createElement('span');
			own.count.className = 'hkg-gn';
			own.count.textContent = `(${num(group.count)})`;
			if (own.count.parentElement !== cell) cell.append(own.count);
		} else own.count?.remove();
		const start = 4 + group.depth * 16;
		cell.style.paddingInlineStart = `${start + 26}px`;
		own.toggle.style.insetInlineStart = `${start}px`;
		own.padded = true;
		mounted.add(cell);
	}

	function errorRow(cell: TextCell) {
		if (!cell.hasAttribute('data-grid-error')) {
			strip(cell);
			cell.textContent = '';
			cell.className = 'hkg-c hkg-sec hkg-full';
			cell.setAttribute('data-grid-error', '');
			const doc = cell.ownerDocument;
			const message = doc.createElement('span');
			message.className = 'hkg-fl';
			const retry = doc.createElement('button');
			retry.type = 'button';
			retry.className = 'hkg-retry';
			retry.tabIndex = -1;
			cell.append(message, retry);
			// As the message of no rows, it is in the middle.
			cell.style.textAlign = 'center';
		}
		cell.firstElementChild!.textContent = groupWords().failed;
		cell.lastElementChild!.textContent = groupWords().retry;
	}
	function retry() {
		inner.retry();
		update();
		host.say(groupWords().loading);
	}

	// ───── the query ─────
	let sent = '';
	/** What gives the list of rows. A change of it shows the start of the new list. */
	let listed = '';
	let filtered = '';
	let asked = false;
	let busy = false;
	let announced = false;

	function query() {
		const grid = host.grid as unknown as {
			sorting?: { descriptors: SortDescriptor[] };
			filtering?: { model: unknown };
			pagination?: { pageSize: number | 'auto' };
		};
		const list = columns();
		const sorts = grid.sorting?.descriptors ?? (host.sort() ? [host.sort()!] : []);
		const model = grid.filtering ? grid.filtering.model : prune(o().filter as never);
		const quick = o().quickFilter?.trim();
		const text = quick
			? {
					quick,
					fields: list
						.filter((c) => c.kind !== 'selection' && c.id !== GROUP_COLUMN)
						.map((c) => c.accessorKey ?? c.id)
				}
			: undefined;
		const filter = text && model ? { and: [model, text] } : (text ?? model ?? null);
		const aggregates: Record<string, unknown> = {};
		for (const c of list)
			if (typeof c.aggregate === 'string') aggregates[c.accessorKey ?? c.id] = c.aggregate;
		const size = grid.pagination?.pageSize ?? (o().pagination ? (o().pageSize ?? 50) : undefined);
		if (typeof size === 'number') inner.setBlockSize(size);
		return {
			filter,
			sort: sorts.map((s) => ({ field: fieldOf(s.column), direction: s.direction })),
			groupBy: (o().groupBy ?? []).map(fieldOf),
			aggregates,
			pivot: link.pivot
		};
	}
	const json = (value: unknown) =>
		JSON.stringify(value, (_, v: unknown) => (typeof v === 'bigint' ? String(v) : v));

	/** Gives the source the query that the grid has now. */
	function sync() {
		if (dead || !started || !mine()) return;
		const next = query();
		const all = json(next);
		if (all === sent) return fetch();
		const first = sent === '';
		sent = all;
		const list = json([next.filter, next.sort, next.groupBy]);
		const moved = !first && list !== listed;
		listed = list;
		const filter = json(next.filter);
		const newFilter = !first && filter !== filtered;
		filtered = filter;
		// "All except these" is about the rows of one filter.
		if (newFilter && link.selection.mode === 'exclude') {
			link.selection.set('include', new Set(), false);
			queueMicrotask(() => !dead && host.say(words().selectionCleared));
		}
		inner.setQuery(next);
		if (first) return update();
		busy = true;
		announced = !newFilter;
		if (moved) {
			const active = host.grid.active;
			const inBody = !active.header && host.root.contains(host.root.ownerDocument.activeElement);
			host.root.scrollTop = 0;
			host.grid.scrollToIndex(0);
			if (inBody) host.grid.focus(0, active.column);
		}
		update();
	}
	let queued = false;
	function schedule() {
		if (queued || dead) return;
		queued = true;
		queueMicrotask(() => {
			queued = false;
			sync();
		});
	}

	// ───── the rows of the view ─────
	let asking: [number, number] | undefined;
	let last = -1;
	let timer: ReturnType<typeof setTimeout> | undefined;
	/** The positions that show, `to` not included, as positions of the flat list. */
	function shown(): [number, number] | undefined {
		const now = kernel!.now();
		if (!now.count) return undefined;
		const g = host.geometry,
			y = host.root.scrollTop + now.shift;
		const a = g.rowAt(y),
			b = Math.min(now.count, g.rowAt(y + Math.max(g.height, 1)) + 1);
		return [flatOf(indexAt(a)), flatOf(indexAt(b - 1)) + 1];
	}
	/** The position of the first row that shows all its height, in the flat list. */
	function firstWhole() {
		const now = kernel!.now();
		if (!now.count) return undefined;
		const g = host.geometry,
			y = host.root.scrollTop + now.shift;
		let at = g.rowAt(y);
		if (at + 1 < now.count && g.top(at) < y - 1) at++;
		return flatOf(indexAt(at));
	}
	/** Asks for the rows of the view and some more. A jump waits until the scroll settles. */
	function fetch() {
		if (!started || !kernel || !mine()) return;
		const range = shown();
		const [from, to] = range ?? [0, 0];
		if (range && asked && asking && from === asking[0] && to === asking[1]) return;
		asking = [from, to];
		const size = to - from,
			down = from >= last;
		const run = () => {
			timer = undefined;
			last = from;
			asked = true;
			// One screen more in the direction of the scroll. With pages, one page is one request.
			const more = o().pagination ? 0 : size;
			// Two rows more on each side: the grid keeps rows out of the view.
			inner.view(Math.max(0, from - (down ? 2 : more)), to + (down ? more : 2));
		};
		clearTimeout(timer);
		if (last >= 0 && Math.abs(from - last) > size) timer = setTimeout(run, SETTLE);
		else run();
	}

	// ───── the selection ─────
	let syncing = false;
	let anchor = -1;
	/** The rows that loaded, as pairs of a position and a key. */
	function loaded(run: (flat: number, key: Key) => void) {
		inner.walk((flat, row) => {
			if (!(row instanceof ServerGroup)) run(flat, link.keyOfRow(row));
		});
	}
	function selected(): [Bits, Set<Key>] {
		const { selection } = link;
		const bits = new Bits(link.source.length);
		const others = new Set<Key>(selection.mode === 'include' ? selection.keys() : []);
		if (selection.mode === 'exclude' || others.size)
			loaded((flat, key) => {
				others.delete(key);
				if (selection.has(key) && host.isSelectable(flat)) bits.set(flat);
			});
		return [bits, others];
	}
	/** Puts the selection on the rows that are loaded now. */
	function resync() {
		if (!kernel || !mine()) return;
		const [bits, others] = selected();
		const current = kernel.now().selected;
		if (current.n === bits.n && current.equals(bits) && !others.size) return;
		syncing = true;
		// The user did not change the selection, so there is no event and no announcement.
		kernel.commit(bits, anchor, true, true);
		syncing = false;
	}
	// ───── changes of the rows ─────
	/** The key of the focused row and of the first row in view, to keep them in place. */
	let focusKey: Key | null = null;
	let anchorRow: { key: Key; position: number } | null = null;
	let frame = 0;
	let errors = 0;
	function remember() {
		const active = host.grid.active;
		if (!active.header) {
			const i = indexAt(active.row);
			focusKey = i >= 0 && i < BASE && link.source.row(i) !== undefined ? link.source.key(i) : null;
		} else focusKey = null;
		const first = shown()?.[0];
		anchorRow =
			first !== undefined && first > 0 && link.source.row(first) !== undefined
				? { key: link.source.key(first), position: first }
				: null;
	}
	const soon = () => {
		if (!dead) frame ||= requestAnimationFrame(update);
	};
	/** Puts the rows of the source on the grid. */
	function update() {
		cancelAnimationFrame(frame);
		frame = 0;
		if (dead || !kernel || !mine()) return;
		const k = kernel;
		const had = k.holds();
		const moved = link.moved;
		link.moved = false;
		const focused = focusKey,
			first = anchorRow;
		const options = o();
		// A rule for disabled rows reads each row, so the grid reads them again.
		if (options.isRowDisabled || options.disabledKeys) k.load(link.source);
		else k.arrange();
		if (openTo)
			for (let done = false; !done;) {
				done = true;
				for (const [flat, group] of [...groups].sort((a, b) => b[0] - a[0]))
					if (!group.expanded && group.depth < openTo && !seen.has(group.key)) {
						seen.add(group.key);
						inner.toggle(flat);
						done = false;
					}
				if (!done) k.arrange();
			}
		const { count } = k.now();
		const spot = k.focused;
		if (spot.r >= count) spot.r = count - 1;
		if (focused !== null && spot.r >= 0) {
			const i = indexAt(spot.r);
			if (i < BASE && link.source.key(i) !== focused) {
				const p = host.grid.indexOfKey(focused);
				if (p >= 0) spot.r = p;
			}
		}
		repivot();
		resync();
		k.all(had);
		if (moved && first) {
			const p = host.grid.indexOfKey(first.key);
			if (p >= 0 && p !== first.position) {
				host.root.scrollTop += host.geometry.top(p) - host.geometry.top(first.position);
				k.render();
			}
		}
		const loading = inner.loading;
		if (busy && !loading) busy = false;
		host.root.toggleAttribute('data-loading', busy);
		warn();
		if (failed.length + old > errors) host.say(groupWords().failed);
		errors = failed.length + old;
		if (!announced && inner.total !== undefined) {
			announced = true;
			// With groups, the total is the number of groups: the list of groups already tells it.
			if (!grouped())
				host.say(inner.total ? words().rows(inner.total, num(inner.total)) : o().messages!.empty);
		}
		fetch();
		remember();
		notify?.();
	}
	// ───── the model of rows ─────
	const full = (i: number) => kindOf(i) === STATUS;
	const rows: RowModel<any> = {
		data: (data) => data,
		source: (source) => source,
		view(order) {
			if (!mine()) return order;
			read();
			if (!groups.size && !failed.length) return order;
			const size = order ? order.length : link.source.length;
			const out = order ? order.slice() : new Uint32Array(size);
			if (!order) {
				for (let i = 0; i < size; i++) out[i] = i;
				for (const flat of groups.keys()) if (flat < size) out[flat] = code(GROUP, flat);
				for (const f of failed) if (f.slot < size) out[f.slot] = code(STATUS, f.slot);
			} else {
				const slots = new Set(failed.map((f) => f.slot));
				for (let p = 0; p < size; p++) {
					const flat = out[p];
					if (groups.has(flat)) out[p] = code(GROUP, flat);
					else if (slots.has(flat)) out[p] = code(STATUS, flat);
				}
			}
			return out;
		},
		key(i) {
			const group = kindOf(i) === GROUP ? groups.get(flatOf(i)) : undefined;
			return group ? 'hkg:g:' + group.key : `hkg:e:${flatOf(i)}`;
		},
		indexOf(key) {
			if (typeof key !== 'string') return -1;
			if (key.startsWith('hkg:e:')) return code(STATUS, Number(key.slice(6)));
			const found = groupByKey(key);
			return found ? code(GROUP, found.flat) : -1;
		},
		tall: () => false,
		height: () => undefined,
		full,
		copies: () => false,
		owns: (i) => i >= BASE,
		gives: (i) => i >= BASE,
		value(i, column) {
			const group = groups.get(flatOf(i));
			if (!group) return undefined;
			return column.id === GROUP_COLUMN
				? group.value
				: group.values[column.accessorKey ?? column.id];
		},
		text(i, column) {
			const group = groups.get(flatOf(i));
			if (!group) return '';
			if (column.id === GROUP_COLUMN) return labelOf(group);
			return column.aggregate
				? show(group.values[column.accessorKey ?? column.id], column, column.aggregate)
				: '';
		},
		selected: () => undefined,
		select() {},
		stale() {},
		columns(columns) {
			const list = pivotColumns(columns);
			const by = o().groupBy ?? [];
			if (!by.length) return list;
			const rest = o().keepGroupedColumns ? list : list.filter((c) => !by.includes(c.id));
			const given = o().groupColumn;
			let at = 0;
			while (rest[at]?.kind === 'selection') at++;
			const column: ColumnDef<any> = {
				id: GROUP_COLUMN,
				header: given?.header ?? by.map(nameOf).join(' / '),
				width: given?.width,
				defaultWidth: '1.4fr' as Width,
				minWidth: given?.minWidth ?? 180,
				pin: given?.pin,
				sortable: false
			};
			return [...rest.slice(0, at), column, ...rest.slice(at)];
		},
		row(element, i) {
			const flat = flatOf(i),
				group = groups.get(flat),
				tree = grouped(),
				place = tree ? inner.place(flat) : null;
			set(element, 'data-group', group ? '' : null);
			set(element, 'data-grid-group', group ? 'hkg:g:' + group.key : null);
			set(element, 'aria-level', place ? place.depth + 1 : null);
			set(element, 'aria-posinset', place ? place.index + 1 : null);
			set(element, 'aria-setsize', place ? (place.size ?? -1) : null);
			set(element, 'aria-expanded', group ? group.expanded : null);
			set(element, 'data-failed', failed.length && failedAt(flat) ? '' : null);
		},
		cell(element, i, _position, column) {
			const cell = element as TextCell;
			if (kindOf(i) === GROUP) return groupCell(cell, flatOf(i), column);
			if (column.kind === 'selection') {
				const box = cell.querySelector<HTMLElement>(':scope>.hkg-cb');
				if (box) box.hidden = false;
				return;
			}
			if (cell._sv) strip(cell);
			if (column.id === GROUP_COLUMN) cell.removeAttribute('aria-expanded');
		},
		fill: (element) => errorRow(element as TextCell),
		keydown(event, target, cell) {
			const element = (cell?.parentElement ?? target.closest('.hkg-r')) as GridRow | null;
			if (!element || !mine() || element.parentElement?.hasAttribute('data-grid-header'))
				return false;
			const i = element._i,
				flat = flatOf(i);
			const bare = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
			const done = () => {
				event.preventDefault();
				return true;
			};
			if (kindOf(i) === STATUS) {
				if (event.key !== 'Enter' && event.key !== ' ') return false;
				if (!event.repeat) retry();
				return done();
			}
			const group = groups.get(flat);
			if (!bare) return false;
			if (group && event.key === 'Enter') {
				if (!event.repeat) toggle(flat);
				return done();
			}
			if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return false;
			const forward = (event.key === 'ArrowRight') !== host.geometry.rtl;
			const row = target === element;
			// The arrows open and close on a row and on the cell with the expander. In other cells they move.
			if (group && (row || cell?.querySelector(':scope>.hkg-tg'))) {
				if (group.expanded !== forward) {
					toggle(flat, forward);
					return done();
				}
			}
			if (forward || !row || !grouped()) return false;
			// From a row to its group.
			const depth = inner.place(flat)?.depth ?? 0;
			let parent = -1;
			for (const [at, other] of groups)
				if (at < flat && at > parent && other.depth === depth - 1) parent = at;
			if (parent < 0) return false;
			const view = kernel!.now().view;
			const p = view ? view.indexOf(code(GROUP, parent)) : -1;
			if (p < 0) return false;
			host.grid.scrollToIndex(p);
			host.grid.focus(p);
			return done();
		},
		click(event, element, double) {
			const target = event.target as HTMLElement;
			const row = element.parentElement as GridRow;
			const i = row._i,
				flat = flatOf(i);
			if (kindOf(i) === STATUS) {
				if (target.closest('.hkg-retry') && !double) retry();
				host.grid.focus(row._p);
				return true;
			}
			const group = kindOf(i) === GROUP ? groups.get(flat) : undefined;
			if (!group) return false;
			const id = element.getAttribute('data-column') ?? undefined;
			const button = target.closest('.hkg-tg');
			if (button && element.contains(button)) {
				if (!double) {
					host.grid.focus(row._p, id);
					toggle(flat);
				}
				return true;
			}
			if (ownControl(target, element)) return true;
			if (double) {
				if (id === GROUP_COLUMN) toggle(flat);
				return true;
			}
			host.grid.focus(row._p, id);
			return true;
		},
		paint() {
			if (!started) return;
			fetch();
			// The row of the error follows the view, while it is in the block that failed.
			if (failed.length) {
				const first = firstWhole();
				if (first !== undefined) {
					top = first;
					if (failed.some((f) => f.slot !== Math.min(f.to - 1, Math.max(f.from, top)))) soon();
				}
			}
			const active = host.grid.active;
			if (!active.header) inner.hold(flatOf(indexAt(active.row)));
		},
		fixed: () => [[], []],
		sticky: () => [],
		inset: () => 0,
		reveal: () => false,
		near: (i) => i,
		update(changed) {
			const next = changed as Record<string, unknown>;
			// The group panel reads its texts and the names of the columns again.
			if ('columns' in next || 'locale' in next || 'hierarchyMessages' in next) notify?.();
			return 'groupBy' in next || 'keepGroupedColumns' in next ? 'view' : undefined;
		},
		prepare(r, i, section) {
			const own = i >= BASE,
				turn = own !== r._x;
			// A recycled row can come with the columns of an earlier time.
			if (!r.parentNode && r._cs.length && !r._sec) {
				r._dirty = true;
				kernel!.syncCells(r, false);
				for (const d of r._cs) kernel!.pos(d);
			}
			r._x = own;
			if (!turn) return;
			if (r._sec) {
				// The one cell of an error row is not the one of a section row, and the reverse.
				if (section) {
					kernel!.clearRow(r);
					r._sec = false;
				}
			} else if (!section) for (const d of r._cs) kernel!.putCell(d, d._c, false, own);
		},
		chrome() {
			set(host.root, 'role', grouped() ? 'treegrid' : 'grid');
		}
	};

	const grown: PluginHooks<any, { expansion: GridExpansionApi<any> }> & {
		extend(k: GridKernel<any>): void;
	} = {
		rows,
		extend(k) {
			kernel = k;
		},
		api: {
			get expansion() {
				return expansion;
			}
		},
		destroy() {
			banner?.remove();
			for (const cell of [...mounted]) strip(cell);
		}
	};

	let stop: (() => void) | undefined;
	let unwatch: (() => void) | undefined;
	/** After the grid is on the page: the first query and the first rows. */
	function start() {
		if (dead) return;
		adopt(host.root);
		adoptBar(host.root);
		stop = inner.subscribe(soon);
		unwatch = link.selection.watch((fromApi) => {
			if (fromApi) resync();
			queueMicrotask(() => {
				if (dead) return;
				// The model can change while the rows stay the same, and then only the header changes.
				kernel!.all(kernel!.holds());
				const { mode } = link.selection,
					size = link.selection.keys().size;
				if (!fromApi && mode === 'exclude')
					host.say(size ? words().allSelectedExcept(size, num(size)) : words().allSelected);
			});
		});
		dropZone = zone();
		host.root.addEventListener('focusin', () => queueMicrotask(() => !dead && remember()));
		host.root.addEventListener('mousedown', (e) => {
			// A press on an expander or on a new try keeps the focus on its cell.
			if ((e.target as Element).closest('.hkg-tg,.hkg-retry')) e.preventDefault();
		});
		started = true;
		for (const c of columns())
			if (
				typeof c.filter === 'object'
					? c.filter.type === 'set' && !c.filter.values
					: c.filter === 'set'
			)
				console.warn(
					`[Grid]: The column "${c.id}" needs filter.values: the grid has only the rows that loaded.`
				);
		// A grid as tall as all its rows asks for all of them.
		const { count } = kernel!.now();
		if (!o().pagination && count >= 100 && host.geometry.height >= host.geometry.top(count - 1))
			console.warn('[Grid]: A grid with server rows needs a height or pagination.');
		sync();
		const selection = link.selection;
		if (selection.mode === 'exclude' || selection.keys().size) resync();
		update();
	}
	/** An area that accepts a column header, for the panel of groups. */
	function zone(): GridExpansionApi['dropZone'] {
		const hub = dragHubOf(host);
		const unlisten = hub.listen(host.root);
		stopDrag = unlisten;
		return (element, drop) => {
			const mark = (name: string, on: boolean) => element.toggleAttribute(name, on);
			return hub.zone(
				{
					takes: (item) =>
						item.group ? undefined : expansion.groupable.find((c) => c.id === item.id)?.label,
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
	}
	let stopDrag: (() => void) | undefined;

	const addon: PluginHooks<any, object> = {
		view(order) {
			schedule();
			return order;
		},
		head() {
			schedule();
		},
		/** The checkbox of the header says "all" and "some" also with rows that did not load. */
		all() {
			if (!mine()) return undefined;
			const size = link.selection.keys().size;
			if (link.selection.mode === 'exclude') return size ? 'mixed' : true;
			return size ? 'mixed' : false;
		},
		update() {
			schedule();
			return undefined;
		},
		pick(next, others, replace, current, at) {
			if (!mine()) return [next, others];
			anchor = at;
			if (!syncing) {
				const { selection } = link;
				let mode = selection.mode;
				let keys = new Set(selection.keys());
				if (replace) {
					const n = link.source.length;
					let every = o().selectionMode === 'multiple' && n > 0 && next.count() > 0;
					for (let i = 0; every && i < n; i++)
						if (!next.has(i) && host.isSelectable(i)) every = false;
					mode = every ? 'exclude' : 'include';
					keys = new Set(every ? [] : others);
					if (!every)
						loaded((flat, key) => {
							if (next.has(flat)) keys.add(key);
						});
				} else
					loaded((flat, key) => {
						const on = next.has(flat);
						if (on === current.has(flat)) return;
						if (on === (mode === 'include')) keys.add(key);
						else keys.delete(key);
					});
				selection.set(mode, keys, false);
			}
			return selected();
		},
		chrome() {
			if (stop === undefined) queueMicrotask(() => stop === undefined && start());
		},
		api: {
			get transactions() {
				return transactions;
			}
		},
		destroy() {
			dead = true;
			cancelAnimationFrame(frame);
			clearTimeout(timer);
			stop?.();
			unwatch?.();
			stopDrag?.();
			// The requests for this view stop.
			inner.view(0, 0);
		}
	};

	/** Changes that arrive often wait for the next frame. */
	const queue = { add: [] as unknown[], update: new Map<Key, unknown>(), remove: new Set<Key>() };
	let pending = 0;
	function flush() {
		cancelAnimationFrame(pending);
		pending = 0;
		const change = {
			add: queue.add.splice(0),
			update: [...queue.update.values()],
			remove: [...queue.remove]
		};
		queue.update.clear();
		queue.remove.clear();
		if (change.add.length || change.update.length || change.remove.length)
			(link.source as unknown as { apply(c: unknown): void }).apply(change);
	}
	const transactions = {
		push(changes: { add?: readonly unknown[]; update?: readonly unknown[]; remove?: Key[] }) {
			queue.add.push(...(changes.add ?? []));
			for (const row of changes.update ?? []) queue.update.set(link.keyOfRow(row), row);
			for (const key of changes.remove ?? []) {
				queue.remove.add(key);
				queue.update.delete(key);
			}
			pending ||= requestAnimationFrame(flush);
		},
		flush,
		/** The rows that loaded. */
		rows() {
			const out: unknown[] = [];
			inner.walk((_, row) => {
				if (!(row instanceof ServerGroup)) out.push(row);
			});
			return out;
		}
	};

	return { grown, addon };
}

/** What the grid reads from a server source: its modules and the options that it needs. */
export function serverModules(link: ServerLink) {
	const made = new WeakMap<object, ReturnType<typeof connect>>();
	const of = (host: PluginHost<any>) => {
		let found = made.get(host);
		if (!found) made.set(host, (found = connect(host, link)));
		return found;
	};
	return {
		addon: (host: PluginHost<any>) => of(host).addon,
		options: {
			grouping: (host: PluginHost<any>) => of(host).grown,
			// The server has the levels of its rows, so no other module can add them.
			tree: undefined,
			detail: undefined,
			manualSort: true,
			manualFilter: true
		}
	};
}
