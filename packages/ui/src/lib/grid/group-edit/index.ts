/**
 * Edits of the total of a group: `<Grid {grouping} {editing} {groupEditing}>`. The column option `groupEdit`
 * tells how a new total goes to the rows. It is one step of undo and one call of `onEdit`. A grid without
 * this module does not load this file.
 */
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { cellParts } from '../columns/menu-parts.js';
import { spread } from '../data/spread.js';
import { createEditorUi, type EditorUi } from '../edit/editor.js';
import { adoptEditorStyles } from '../edit/index.js';
import type { Relations } from '../hierarchy/engine.js';
import type { SpreadMode } from '../user-columns.js';
import { en, es, type GridGroupEditMessages } from './messages.js';

export type { GridGroupEditMessages } from './messages.js';

/** What a function of `groupEdit` gets. */
export type SpreadContext<T = unknown> = {
	/** The new total that the user wrote. */
	total: number;
	/** The total before it. */
	previous: number;
	/** The rows of the group that can change, and the value of each one. */
	rows: T[];
	values: (number | null)[];
};

/** Edits of group totals. It is `grid.groupEdit`. */
export type GridGroupEditApi<I extends string = string> = {
	/**
	 * Sets the total of a column for a group, by the key of the group. It gives `false` when no row can
	 * change, and it saves through `onEdit` the same as an edit of the user.
	 */
	set(group: string, column: I, total: number): Promise<boolean>;
	/** Opens the editor of a group that shows. */
	start(group: string, column: I): boolean;
};

type Options = { groupEditMessages?: Partial<GridGroupEditMessages> };
type Spread = SpreadMode | 'rename' | ((context: SpreadContext<never>) => readonly number[]);
type Column<T> = ColumnDef<T> & {
	groupEdit?: Spread;
	aggregate?: unknown;
};
type Cell = HTMLElement & { _c: number };
type Open = { ui: EditorUi; index: number; column: string; p: number };

function createGroupEditing<T>(host: PluginHost<T>) {
	const o = () => host.options() as GridOptions<T> & Options;
	const words = (): GridGroupEditMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().groupEditMessages
	});
	const columns = () => host.columns() as Column<T>[];
	const column = (id: string) => columns().find((c) => c.id === id);
	const nameOf = (c: ColumnDef<T>) => c.textValue ?? c.header ?? c.id;
	const relations = () => (host.grid.expansion as { relations?: Relations } | undefined)?.relations;
	let open: Open | undefined;

	/** The node whose total the row at a position shows, or `undefined` for a row of an item. */
	function nodeAt(index: number): number | undefined {
		const tree = relations();
		if (!tree) return;
		const kind = tree.kind(index);
		return kind === 'node' ? index : kind === 'total' ? tree.parent(index) : undefined;
	}
	/** The rows under a node that can change, and the ones that cannot. */
	function split(node: number, c: Column<T>) {
		const port = host.editor();
		const own: number[] = [];
		let fixed = 0;
		let all = 0;
		let count = 0;
		for (const i of Array.from(relations()!.leaves(node))) {
			const v = host.value(i, c);
			const n = typeof v === 'number' || typeof v === 'bigint' ? Number(v) : null;
			if (n !== null) {
				all += n;
				count++;
			}
			if (port?.canEdit(i, c.id)) own.push(i);
			else fixed += n ?? 0;
		}
		return { own, fixed, all, count };
	}

	async function apply(node: number, c: Column<T>, total: number): Promise<boolean> {
		const port = host.editor();
		const how = c.groupEdit;
		if (!port || !how || how === 'rename' || !relations() || !Number.isFinite(total)) return false;
		const { own, fixed, all, count } = split(node, c);
		if (!own.length) {
			host.say(words().readOnly);
			return false;
		}
		const values = own.map((i) => {
			const v = host.value(i, c);
			return typeof v === 'number' || typeof v === 'bigint' ? Number(v) : null;
		});
		const average = c.aggregate === 'avg';
		/** The sum that the rows that can change must have. */
		const sum =
			(average
				? total * (own.length + Math.max(0, count - values.filter((v) => v !== null).length))
				: total) - fixed;
		const bigint = own.some((i) => typeof host.value(i, c) === 'bigint');
		const next =
			typeof how === 'function'
				? how({
						total,
						previous: average && count ? all / count : all,
						rows: own.map((i) => host.source().row(i) as never),
						values
					})
				: spread(values, sum, how as SpreadMode, bigint ? 0 : undefined);
		const writes: { index: number; column: string; value: number | bigint }[] = [];
		for (let k = 0; k < own.length; k++) {
			if (next[k] === undefined) continue;
			const value = bigint ? BigInt(Math.round(next[k])) : next[k];
			if (Number(value) !== values[k]) writes.push({ index: own[k], column: c.id, value });
		}
		if (!writes.length) return true;
		const name = relations()!.label(node);
		const result = await port.write(writes);
		host.say(
			result.skipped.length && !result.changed
				? result.skipped[0].message || words().readOnly
				: words().spread(nameOf(c), name, result.changed)
		);
		return result.changed > 0;
	}

	const cellAt = (p: number, id: string) => {
		for (const row of host.root.querySelectorAll<HTMLElement & { _p: number }>(
			'[data-grid-body]>.hkg-r'
		)) {
			if (row._p !== p || row.closest('.hkg') !== host.root) continue;
			for (const cell of row.children as unknown as Iterable<Cell>)
				if (cell.dataset.column === id) return cell;
		}
	};
	/** The cell that shows the name of the group at a position. */
	const labelOf = (p: number) => {
		for (const row of host.root.querySelectorAll<HTMLElement & { _p: number }>(
			'[data-grid-body]>.hkg-r'
		))
			if (row._p === p && row.closest('.hkg') === host.root)
				return (
					row.querySelector<HTMLElement>(':scope>[role=rowheader],:scope>.hkg-full') ?? undefined
				);
	};
	const positionOf = (cell: HTMLElement) =>
		(cell.parentElement as unknown as { _p?: number } | null)?._p;

	/** The group of the row at a position whose column has `groupEdit: 'rename'`. */
	function named(p: number) {
		if (p < 0 || p >= host.grid.count) return;
		const entry = host.grid.expansion?.at(p);
		if (entry?.kind !== 'group' || !entry.group.field) return;
		const c = column(entry.group.field);
		if (c?.groupEdit !== 'rename') return;
		return { node: host.at(p), column: c, label: entry.group.label };
	}

	async function renameGroup(node: number, c: Column<T>, text: string): Promise<boolean> {
		const port = host.editor();
		const tree = relations();
		if (!port || !tree) return false;
		const rows = Array.from(tree.leaves(node));
		const own = rows.filter((i) => port.canEdit(i, c.id));
		if (!own.length) {
			host.say(words().readOnly);
			return false;
		}
		const before = host.value(own[0], c);
		const value = typeof before === 'number' ? Number(text) : text;
		if (Number.isNaN(value)) {
			host.say(words().invalid);
			return false;
		}
		const result = await port.write(own.map((index) => ({ index, column: c.id, value })));
		host.say(
			result.skipped.length && !result.changed
				? result.skipped[0].message || words().readOnly
				: words().renamed(text, result.changed)
		);
		return result.changed > 0;
	}

	/** The editor of the name of a group, in the cell that shows it. */
	function rename(p: number, cell: HTMLElement | undefined): boolean {
		const found = named(p);
		if (!found || !cell || !host.editor()) return false;
		close(false);
		const { node, column: c, label } = found;
		const id = cell.dataset.column ?? '';
		let text = label;
		const draft = {
			kind: 'text' as const,
			row: undefined,
			options: undefined,
			validating: false,
			get value() {
				return text;
			},
			get text() {
				return text;
			},
			error: undefined,
			input(next: string) {
				text = next;
				open?.ui.sync();
			},
			set() {}
		};
		const commit = (back: boolean) => {
			if (!open) return;
			const next = text.trim();
			close(back);
			if (next && next !== label) void renameGroup(node, c, next);
		};
		show(cell, p, id, node, draft, c, words().nameOfGroup(nameOf(c), label), false, commit);
		return true;
	}

	function close(back: boolean) {
		if (!open) return;
		const { ui, p, column: id } = open;
		open = undefined;
		const cell = ui.box.parentElement;
		cell?.removeAttribute('data-grid-editing');
		cell?.parentElement?.removeAttribute('data-grid-editing-row');
		ui.destroy();
		if (back) host.grid.focus(p, id as never);
	}

	function edit(p: number, id: string, typing = false): boolean {
		const c = column(id);
		const port = host.editor();
		if (!c?.groupEdit || c.groupEdit === 'rename' || !port || p < 0 || p >= host.grid.count)
			return false;
		const index = host.at(p);
		const node = nodeAt(index);
		if (node === undefined) return false;
		// A custom total can make no sense as a number.
		const value = relations()!.aggregate(node, id);
		if (typeof value !== 'number' && typeof value !== 'bigint') return false;
		close(false);
		host.grid.focus(p, id as never);
		const cell = cellAt(p, id);
		if (!cell) return false;
		if (!split(node, c).own.length) {
			host.say(words().readOnly);
			return true;
		}
		let text = typing ? '' : String(value);
		let error: string | undefined;
		const read = () => {
			const trimmed = text.trim().replace(',', '.');
			return trimmed === '' ? NaN : Number(trimmed);
		};
		const draft = {
			kind: 'number' as const,
			row: undefined,
			options: undefined,
			validating: false,
			get value() {
				return read();
			},
			get text() {
				return text;
			},
			get error() {
				return error;
			},
			input(next: string) {
				text = next;
				error = undefined;
				open?.ui.sync();
			},
			set() {}
		};
		const commit = (back: boolean) => {
			if (!open) return;
			if (!text.trim()) return close(back);
			const total = read();
			if (!Number.isFinite(total)) {
				error = words().invalid;
				open.ui.sync();
				host.say(error);
				if (!back) close(false);
				return;
			}
			const current = Number(value);
			close(back);
			if (total !== current) void apply(node, c, total);
		};
		const name = words().editor(nameOf(c), relations()!.label(node));
		show(cell, p, id, index, draft, c, name, typing, commit);
		return true;
	}

	/** Puts an editor in a cell. */
	function show(
		cell: HTMLElement,
		p: number,
		id: string,
		index: number,
		draft: object,
		c: Column<T>,
		name: string,
		typing: boolean,
		commit: (back: boolean) => void
	) {
		adoptEditorStyles(host.root);
		const ui = createEditorUi(
			host.root.ownerDocument,
			draft as never,
			{ ...c, editor: undefined } as never,
			name,
			{ multiline: false, typing, commit: () => commit(true), cancel: () => close(true) }
		);
		open = { ui, index, column: id, p };
		cell.append(ui.box);
		cell.setAttribute('data-grid-editing', '');
		cell.parentElement!.setAttribute('data-grid-editing-row', '');
		// The keys and the pointer of the editor are not of the grid.
		for (const type of ['click', 'dblclick', 'pointerdown', 'mousedown'])
			ui.box.addEventListener(type, (event) => event.stopPropagation());
		ui.box.addEventListener('keydown', (event) => {
			event.stopPropagation();
			if (event.key === 'Enter') {
				event.preventDefault();
				commit(true);
			} else if (event.key === 'Escape') {
				event.preventDefault();
				close(true);
			} else if (event.key === 'Tab') commit(true);
		});
		ui.box.addEventListener('focusout', (event) => {
			if (open?.ui === ui && !ui.box.contains(event.relatedTarget as Node | null)) commit(false);
		});
		ui.fit();
		// The row of a group as wide as the grid has its name after a button: the text stays where it is.
		const label = cell.querySelector<HTMLElement>(':scope>.hkg-fl'),
			field = ui.box.querySelector('input');
		if (label && field) {
			const from = cell.getBoundingClientRect(),
				to = label.getBoundingClientRect(),
				rtl = cell.ownerDocument.defaultView!.getComputedStyle(cell).direction === 'rtl';
			field.style.paddingInlineStart = `${rtl ? from.right - to.right : to.left - from.left}px`;
		}
		ui.focus();
	}

	cellParts(host).push((cell) => {
		const p = cell.closest('.hkg') === host.root ? positionOf(cell) : undefined;
		if (p === undefined || !named(p)) return [];
		return [
			{
				id: 'rename-group',
				label: words().renameGroup,
				// After the menu gives the focus back to the cell.
				onAction: () => void requestAnimationFrame(() => rename(p, cell))
			}
		];
	});

	const api: GridGroupEditApi = {
		async set(group, id, total) {
			const c = column(id);
			if (!c) return false;
			const node = (
				host.grid.expansion as { indexOfGroup?: (key: string) => number } | undefined
			)?.indexOfGroup?.(group);
			return node === undefined || node < 0 ? false : apply(node, c, total);
		},
		start(group, id) {
			const node = (
				host.grid.expansion as { indexOfGroup?: (key: string) => number } | undefined
			)?.indexOfGroup?.(group);
			if (node === undefined) return false;
			for (let p = 0; p < host.grid.count; p++) {
				if (host.at(p) !== node) continue;
				if (named(p)?.column.id !== id) return edit(p, id);
				host.grid.scrollToIndex(p);
				const cell = labelOf(p);
				if (cell) host.grid.focus(p, cell.dataset.column as never);
				return rename(p, cell);
			}
			return false;
		}
	};

	const target = (cell: HTMLElement | null) => {
		if (!cell || cell.closest('.hkg') !== host.root) return;
		const p = positionOf(cell),
			id = cell.dataset.column;
		const how = id ? column(id)?.groupEdit : undefined;
		if (p === undefined || p < 0 || !id || !how || how === 'rename') return;
		if (p >= host.grid.count || nodeAt(host.at(p)) === undefined) return;
		return { p, id };
	};

	const hooks: PluginHooks<T, { groupEdit: GridGroupEditApi }> = {
		key(event, _element, cell) {
			const found = target(cell);
			if (!found && event.key === 'F2' && cell?.closest('.hkg') === host.root) {
				const p = positionOf(cell);
				if (p === undefined || !rename(p, cell)) return false;
				event.preventDefault();
				return true;
			}
			if (!found || event.ctrlKey || event.metaKey || event.altKey) return false;
			const typed = /^[0-9.,+-]$/.test(event.key);
			if (event.key !== 'Enter' && event.key !== 'F2' && !typed) return false;
			if (!edit(found.p, found.id, typed)) return false;
			// The browser writes a typed key in the field that now has the focus.
			if (!typed) event.preventDefault();
			return true;
		},
		paint() {
			// The row of the editor went to a different item.
			if (!open) return;
			const row = open.ui.box.parentElement?.parentElement as unknown as { _i?: number } | null;
			if (!open.ui.box.isConnected || row?._i !== open.index) close(false);
		},
		api: { groupEdit: api },
		destroy() {
			close(false);
			host.root.removeEventListener('dblclick', double);
		}
	};
	// The hooks of a click do not hear a double click.
	const double = (event: MouseEvent) => {
		const element = event.target as Element;
		if (element.closest('button,[data-grid-editor]')) return;
		const found = target(element.closest<HTMLElement>('.hkg-c'));
		if (found) edit(found.p, found.id);
	};
	host.root.addEventListener('dblclick', double);
	return hooks;
}

/** The module of edits of group totals, for `<Grid {groupEditing}>`. */
export const groupEditing = <T>(
	host: PluginHost<T>
): PluginHooks<T, { groupEdit: GridGroupEditApi }> => createGroupEditing(host);
