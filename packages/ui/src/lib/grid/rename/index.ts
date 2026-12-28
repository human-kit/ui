/**
 * Names of columns and of column groups that the user changes: `<Grid {renaming}>`. The column option
 * `rename: true` lets the user rename it, with `F2` on its header or with the menu. A grid without this module
 * does not load this file.
 */
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { arrangementOf } from '../columns/arrange.js';
import { menuParts } from '../columns/menu-parts.js';
import { createPanel } from '../columns/panel.svelte.js';
import { adopt } from '../filter/styles.js';
import { createLongPress } from '../../primitives/long-press.js';
import type { ColumnNames } from '../user-columns.js';
import { en, es, type GridRenameMessages } from './messages.js';

export type { GridRenameMessages } from './messages.js';

/** The names that the user gave. It is `grid.names`. */
export type GridRenameApi<I extends string = string, G extends string = string> = {
	/** By the id of each column. A column with no entry has its own name. */
	readonly columns: ColumnNames<I>;
	/** By the id of each column group. */
	readonly groups: ColumnNames<G>;
	/** An empty name brings the original one back. */
	rename(column: I, name: string): void;
	renameGroup(group: G, name: string): void;
	/** Takes away all the names that the user gave. */
	reset(): void;
	/** Opens the field of a column that shows. */
	start(column: I): void;
	startGroup(group: G): void;
};

type Options = {
	columnNames?: ColumnNames;
	defaultColumnNames?: ColumnNames;
	onColumnNamesChange?: (names: ColumnNames) => void;
	columnGroupNames?: ColumnNames;
	defaultColumnGroupNames?: ColumnNames;
	onColumnGroupNamesChange?: (names: ColumnNames) => void;
	renameMessages?: Partial<GridRenameMessages>;
	columnGroups?: readonly Group[];
};
type Group = {
	id: string;
	header?: string;
	rename?: boolean;
	columns: readonly (string | { column: string } | Group)[];
};
/** What the field of a name reads. */
export type RenameTarget = {
	anchor: HTMLElement;
	title: string;
	value: string;
	original: string;
	apply(name: string): void;
};
export type RenameKit = { words(): GridRenameMessages; locale(): string | undefined };

function createRenaming<T>(host: PluginHost<T>) {
	const o = () => host.options() as GridOptions<T> & Options;
	const arrangement = arrangementOf(host);
	let names: ColumnNames = { ...(o().columnNames ?? o().defaultColumnNames) };
	let groups: ColumnNames = { ...(o().columnGroupNames ?? o().defaultColumnGroupNames) };
	/** The columns as the application gave them, with the name before the change. */
	let given = new Map<string, ColumnDef<T>>();
	const ac = new AbortController();
	let listening = false;

	const words = (): GridRenameMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().renameMessages
	});
	const panel = createPanel<T, RenameTarget, RenameKit>(
		host,
		() => import('./panel.svelte'),
		() => ({ words, locale: () => o().locale })
	);

	const column = (id: string) => (host.columns() as ColumnDef<T>[]).find((c) => c.id === id);
	const renamable = (id: string) => !!column(id)?.rename;

	function groupDef(
		id: string,
		list: readonly Group[] = o().columnGroups ?? []
	): Group | undefined {
		for (const g of list) {
			if (g.id === id) return g;
			const inside = groupDef(
				id,
				g.columns.filter((c): c is Group => typeof c === 'object' && 'columns' in c)
			);
			if (inside) return inside;
		}
	}
	const groupName = (id: string) => groups[id] ?? groupDef(id)?.header ?? id;

	function syncGroups() {
		arrangement.renamed.clear();
		for (const id in groups) if (groups[id]) arrangement.renamed.set(id, groups[id]);
	}
	syncGroups();

	/** The columns with the names of the user. The grid reads them from the start. */
	function redefine() {
		host.grid.update({ columns: [...host.options().columns] });
	}
	/** A trimmed name, or `undefined` for the original one. */
	const clean = (name: string, original: string) => {
		const next = name.trim();
		return next && next !== original ? next : undefined;
	};
	function rename(id: string, name: string) {
		const c = given.get(id);
		if (!c) return;
		const original = c.header ?? c.id;
		const before = names[id] ?? original;
		const next = clean(name, original);
		if (next === names[id]) return;
		const out = { ...names };
		if (next === undefined) delete out[id];
		else out[id] = next;
		names = out;
		redefine();
		o().onColumnNamesChange?.({ ...names });
		host.say(words().renamed(before, next ?? original));
	}
	function renameGroup(id: string, name: string) {
		const original = groupDef(id)?.header ?? id;
		const before = groupName(id);
		const next = clean(name, original);
		if (next === groups[id]) return;
		const out = { ...groups };
		if (next === undefined) delete out[id];
		else out[id] = next;
		groups = out;
		syncGroups();
		// The titles are in rows of their own, which the grid draws again.
		host.relay();
		o().onColumnGroupNamesChange?.({ ...groups });
		host.say(words().renamed(before, next ?? original));
	}

	const headerCell = (id: string) =>
		host.root.querySelector<HTMLElement>(
			`[data-grid-header] [role=columnheader][data-column="${CSS.escape(id)}"]`
		);
	const groupCell = (id: string) =>
		host.root.querySelector<HTMLElement>(`[data-grid-colgroup="${CSS.escape(id)}"]`);

	function start(id: string, cell = headerCell(id)) {
		const c = given.get(id);
		if (!c) return;
		if (!cell) {
			host.grid.focus(-1, id as never);
			cell = headerCell(id);
		}
		if (!cell) return;
		const w = words(),
			original = c.header ?? c.id,
			value = names[id] ?? original;
		void panel.show({
			anchor: cell,
			title: w.title(value),
			value,
			original,
			apply: (name) => rename(id, name)
		});
	}
	function startGroup(id: string, cell = groupCell(id)) {
		if (!cell) return;
		const w = words(),
			original = groupDef(id)?.header ?? id;
		void panel.show({
			anchor: cell,
			title: w.title(groupName(id)),
			value: groupName(id),
			original,
			apply: (name) => renameGroup(id, name)
		});
	}

	/** Starts the rename of the header under an event. `false` when it cannot be renamed. */
	function startAt(target: EventTarget | null, groupsOnly: boolean): boolean {
		const cell = (target as Element | null)?.closest?.<HTMLElement>('[role=columnheader]');
		if (!cell || cell.closest('.hkg') !== host.root) return false;
		const group = cell.getAttribute('data-grid-colgroup');
		if (group !== null) {
			if (!groupDef(group)?.rename) return false;
			startGroup(group, cell);
			return true;
		}
		const id = cell.dataset.column;
		if (groupsOnly || !id || !renamable(id)) return false;
		start(id, cell);
		return true;
	}

	function listen() {
		if (listening) return;
		listening = true;
		const on = host.root.parentElement!,
			signal = ac.signal;
		// A group has no menu: a double click, a right click or a long press renames it.
		on.addEventListener(
			'dblclick',
			(e) => !(e.target as Element).closest('button') && startAt(e.target, true),
			{ signal }
		);
		on.addEventListener(
			'contextmenu',
			(e) => {
				// With the menu of the grid, the event that the grid makes for the application has nothing to do here.
				if ((e as { hkgKeyed?: true }).hkgKeyed && o().menus) return;
				if (!e.defaultPrevented && startAt(e.target, !!o().menus)) e.preventDefault();
			},
			{ signal }
		);
		const press = createLongPress({
			onLongPress: (_, event) => void startAt(event.target, !!o().menus)
		});
		on.addEventListener(
			'pointerdown',
			(event) => {
				if (!(event.target as Element).closest('[data-grid-draggable]'))
					press.handlePointerDown(event);
			},
			{ signal }
		);
		on.addEventListener('hkg-hold', (e) => void startAt(e.target, !!o().menus), { signal });
		signal.addEventListener('abort', () => press.destroy());
	}

	const api: GridRenameApi = {
		get columns() {
			return { ...names };
		},
		get groups() {
			return { ...groups };
		},
		rename,
		renameGroup,
		reset() {
			if (Object.keys(names).length) {
				names = {};
				redefine();
				o().onColumnNamesChange?.({});
			}
			if (Object.keys(groups).length) {
				groups = {};
				syncGroups();
				host.relay();
				o().onColumnGroupNamesChange?.({});
			}
		},
		start: (id) => start(id),
		startGroup: (id) => startGroup(id)
	};

	menuParts(host).push((id) =>
		renamable(id) ? [{ id: 'rename', label: words().rename, onAction: () => start(id) }] : []
	);

	const hooks: PluginHooks<T, { names: GridRenameApi }> = {
		define(list) {
			given = new Map(list.map((c) => [c.id, c]));
			return list.map((c) =>
				names[c.id] ? { ...c, header: names[c.id], textValue: names[c.id] } : c
			);
		},
		head(cell, c) {
			if (c.rename) cell.setAttribute('aria-keyshortcuts', 'F2');
			else if (cell.getAttribute('aria-keyshortcuts') === 'F2')
				cell.removeAttribute('aria-keyshortcuts');
		},
		key(event, target, cell) {
			if (event.key !== 'F2' || event.altKey || event.ctrlKey || event.metaKey) return false;
			const header = cell ?? target.closest<HTMLElement>('[data-grid-colgroup]');
			if (header?.getAttribute('role') !== 'columnheader') return false;
			if (!startAt(header, false)) return false;
			event.preventDefault();
			return true;
		},
		chrome() {
			adopt(host.root);
			listen();
		},
		update(changed) {
			const next = changed as Options;
			let again = false;
			if ('columnNames' in next) {
				names = { ...next.columnNames };
				again = true;
			}
			if ('columnGroupNames' in next) {
				groups = { ...next.columnGroupNames };
				syncGroups();
				queueMicrotask(() => host.relay());
			}
			// The grid makes the columns again after this call.
			if (again) queueMicrotask(redefine);
			return undefined;
		},
		api: { names: api },
		destroy() {
			ac.abort();
			panel.destroy();
		}
	};
	return hooks;
}

/** The module of renames for `<Grid {renaming}>`. */
export const renaming = <T>(host: PluginHost<T>): PluginHooks<T, { names: GridRenameApi }> =>
	createRenaming(host);
