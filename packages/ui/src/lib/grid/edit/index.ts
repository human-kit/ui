/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/**
 * Cell edits of the grid. An application that does not import `editing` does not load this module.
 * The logic is in `data/edit.ts`. This file connects it to the cells, the keys and the focus.
 */
import { createSubscriber } from 'svelte/reactivity';
import type { ColumnDef, GridEditApi, GridEditMessages, PluginHooks, PluginHost } from '../core.js';
import {
	createEditor,
	type Draft,
	type Edit,
	type Editor,
	type EditRequest
} from '../data/edit.js';
import type { FormulaSheet } from '../data/formula.js';
import type { Key, Source } from '../source.js';
import { createBubble, TIP_CSS, type Bubble } from './bubble.js';
import { createEditorUi, FOCUSABLE, type EditorUi } from './editor.js';
import { en, es } from './messages.js';
import { editTool } from './tool.js';
import { spansOf } from '../data/col-span.js';

export { applyEdits } from '../data/apply.js';
export type { Edit } from '../data/edit.js';
export type { EditMode, EditCtx, GridEditApi, GridEditMessages } from '../core.js';

type Move = 'down' | 'up' | 'next' | 'previous';
type Config = Record<string, any>;
type Staged = { index: number; changes: Record<string, unknown> };
type Open = {
	draft: Draft<any>;
	ui: EditorUi;
	key: Key;
	index: number;
	column: string;
	field: string;
	finishing: boolean;
};
type Cell = HTMLElement & {
	_c: number;
	_mark?: string | number;
	/** The text of the cell, which the grid keeps. */
	_t?: Text;
	_s?: string;
	/** The box of a boolean that the user can edit. */
	_box?: HTMLElement;
};
/** What the cells of a row share: read one time for each fill of the row. */
type RowState = HTMLElement & { _ei?: number; _ef?: number };
/** `OUT`: a section row, or a row that did not load. `LIVE`: a value can wait, be changed or have an error. */
const OUT = 1,
	BLOCKED = 2,
	LIVE = 4;
/** The kind of a column: `CHECK` needs a look at the row. */
const EDIT = 0,
	READONLY = 1,
	CHECK = 2;

const CSS =
	// The editor covers the text of the cell. A long text must not show beside it.
	':where(.hkg-c[data-grid-editing]){z-index:3;-webkit-text-fill-color:transparent}' +
	'.hkg-c[data-grid-editing]{overflow:visible!important;contain:layout!important}' +
	':where(.hkg-r[data-grid-editing-row]){z-index:3}' +
	// The editor keeps the font and the alignment of the cell. `fit` gives it the padding.
	':where(.hkg-ed){-webkit-text-fill-color:initial;position:absolute;inset:0;display:flex;align-items:stretch;background:var(--hkg-bg,Canvas);color:var(--hkg-fg,CanvasText);white-space:normal}' +
	// The frame stays while the popup of the editor has the focus.
	':where(.hkg-ed:focus-within),:where(.hkg-ed:has([aria-expanded=true])){outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}' +
	':where(.hkg-ed[data-invalid]){outline-color:#b3261e;outline-color:light-dark(#b3261e,#ff8a80)}' +
	':where(.hkg-ed)>:where(input,select,textarea,[role=group]){flex:1;min-width:0;box-sizing:border-box;margin:0;border:0;border-radius:0;outline:0;background:none;font:inherit;font-variant-numeric:inherit;letter-spacing:inherit;word-spacing:inherit;text-transform:inherit;text-indent:inherit;text-align:inherit;color:inherit}' +
	':where(.hkg-ed[data-top])>:where(input,select){align-self:flex-start}' +
	':where(.hkg-ed)>:where(select){appearance:none;text-align-last:inherit}' +
	':where(.hkg-ed[data-kind=options])::after{content:"";position:absolute;inset-inline-end:6px;top:50%;translate:0 -50%;width:14px;height:14px;pointer-events:none;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E") center/contain no-repeat}' +
	':where(.hkg-ed>input)::-webkit-datetime-edit,:where(.hkg-ed>input)::-webkit-datetime-edit-fields-wrapper{padding:0}' +
	':where(.hkg-ed>input)::-webkit-calendar-picker-indicator{padding:0;margin:0}' +
	':where(.hkg-ed)>:where([role=group]){align-content:center}' +
	':where(.hkg-ed[data-top])>:where([role=group]){align-content:normal}' +
	':where(.hkg-ed)>:where(textarea){position:absolute;inset-inline:0;top:0;height:6em;z-index:1;resize:vertical;background:var(--hkg-bg,Canvas);outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px}' +
	':where(.hkg-ed .hkg-combo>input)::placeholder{color:inherit;opacity:1}' +
	':where(.hkg-ed[data-search]):where([data-kind=options])::after{inset-inline-end:6px}' +
	':where(.hkg-ed .hkg-choose){display:flex;width:100%}' +
	':where(.hkg-ed .hkg-combo){display:flex;flex:1;min-width:0}' +
	':where(.hkg-ed .hkg-combo>input){flex:1;min-width:0;box-sizing:border-box;margin:0;border:0;outline:0;padding-block:0;padding-inline:var(--hkg-start,8px) 20px;background:none;font:inherit;color:inherit;text-overflow:ellipsis}' +
	':where(.hkg-ed)>:where(input[type=checkbox]){flex:none;align-self:center;width:16px;height:16px}' +
	':where(.hkg-ed[data-top])>:where(input[type=checkbox]){align-self:flex-start}' +
	TIP_CSS +
	':where(.hkg-c[data-error]){outline:2px solid #b3261e;outline-color:light-dark(#b3261e,#ff8a80);outline-offset:-2px}' +
	':where(.hkg-c[data-saving]){opacity:.6}' +
	':where(.hkg-c[data-changed]){font-style:italic}' +
	':where(.hkg-eb){cursor:pointer}' +
	':where(.hkg-eb[aria-disabled=true]){cursor:default}' +
	'@media (forced-colors:active){:where(.hkg-c[data-error]){outline-style:dashed}:where(.hkg-ed[data-invalid]){outline-style:dashed}}';

const FIELDS_WITH_CARET = new Set(['text', 'number', 'bigint']);
const CONTROLS =
	'a[href],button,input,select,textarea,label,summary,[contenteditable],[role=button],[role=switch],[role=checkbox],[role=menuitem]';

const isThenable = (v: unknown): v is PromiseLike<unknown> =>
	typeof (v as { then?: unknown } | null)?.then === 'function';
const same = (a: unknown, b: unknown) =>
	Object.is(a, b) || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());

/** One sheet for each document or shadow root. */
const sheets = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();

/** The styles of the editors, for this module and for the one that edits group totals. */
export function adoptEditorStyles(element: HTMLElement) {
	const root = element.getRootNode() as Document | ShadowRoot;
	const view = element.ownerDocument.defaultView as unknown as {
		CSSStyleSheet: typeof CSSStyleSheet;
	};
	let sheet = sheets.get(root);
	if (!sheet) {
		sheet = new view.CSSStyleSheet();
		sheet.replaceSync(CSS);
		sheets.set(root, sheet);
	}
	if (!root.adoptedStyleSheets.includes(sheet))
		root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
}
let spans = 0;

/** Pass it as the `editing` option of the grid. */
export function editing<T>(host: PluginHost<T>): PluginHooks<T, { edit: GridEditApi<T> }> {
	let base = undefined as unknown as Source<T>;
	let columnsSeen: unknown;
	/** The id of each column that can edit, and its field. */
	const fields = new Map<string, string>();
	/** The `edit` options of the application, by field. */
	const raw: Record<string, any> = {};
	/** The same options for the logic. */
	const config: Config = {};
	const staged = new Map<Key, Staged>();
	const keys = new WeakMap<object, Key>();
	const originals = new WeakMap<object, T>();
	/** The staged rows that go to `onEdit` now: their checks see all the new values. */
	let applying: Map<Key, Staged> | undefined;
	let mainEditor: Editor<any> | undefined;
	let stageEditor: Editor<any> | undefined;
	let locale: string | undefined;
	let open: Open | undefined;
	/** The row that must not move while the user edits it. */
	let hold: { key: Key; index: number; position: number } | undefined;
	let moved = false;
	/** The row of the row mode. */
	let session: { key: Key; index: number } | undefined;
	/** The number of saves that wait for an answer. */
	let busy = 0;
	let rejected = false;
	/** The cells whose refused value the user replaced: the error of that save is old. */
	const replaced = new Set<string>();
	const errorId = (key: Key, field: string) => `${typeof key} ${key} ${field}`;
	let queued = false;
	let dead = false;
	let down = false;
	let listening = false;
	let afterPointer: (() => void)[] = [];
	let tap: { key: Key; column: string; time: number } | undefined;
	let offKeys: unknown;
	let off = new Set<Key>();
	const warned = new Set<string>();
	const ac = new AbortController();
	// The getters of `grid.edit` are reactive: an effect that reads them runs again.
	let notify: (() => void) | undefined;
	const subscribe = createSubscriber((update) => {
		notify = update;
		return () => (notify = undefined);
	});

	let bubble: Bubble | undefined;
	/** The cell with a message under the pointer, and a message that the user closed. */
	let hovered: Cell | undefined;
	let dismissed: Cell | undefined;
	/** The message of a value that a box did not accept. */
	let notice: { cell: Cell; text: string } | undefined;
	let leaving: ReturnType<typeof setTimeout> | undefined;
	/** The field of each column that shows its boolean as a box. */
	const boxes = new Set<string>();
	/** The columns without a box, and the kind of each column: one answer for all their cells. */
	const plain = new Set<string>();
	const kinds = new Map<string, number>();

	const o = () => host.options();
	const doc = () => host.root.ownerDocument;
	const mode = () => o().editMode ?? 'cell';
	/** A limit of a column in the messages, as the locale writes it. */
	function local(limit: string): string {
		const { locale } = o();
		const day = /^(\d{4})-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(limit);
		if (day) {
			const [, y, m, d, h, min, sec] = day;
			const date = new Date(2000, +m - 1, +d, +(h ?? 0), +(min ?? 0), +(sec ?? 0));
			date.setFullYear(+y);
			return h ? date.toLocaleString(locale) : date.toLocaleDateString(locale);
		}
		const number = /^-?\d+(?:[.,\u066b](\d+))?$/.exec(limit);
		if (!number) return limit;
		return new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(
			number[1] === undefined
				? BigInt(limit)
				: Number(limit.slice(0, -number[1].length - 1) + '.' + number[1])
		);
	}
	const words = (): GridEditMessages => {
		const all: GridEditMessages = {
			...(o().locale?.toLowerCase().startsWith('es') ? es : en),
			...o().editMessages
		};
		return { ...all, min: (t) => all.min(local(t)), max: (t) => all.max(local(t)) };
	};
	const warn = (message: string) => {
		if (warned.has(message)) return;
		warned.add(message);
		console.warn(`[Grid]: ${message}`);
	};
	const body = () => host.root.querySelector(':scope>.hkg-space>.hkg-view>.hkg-body')!;
	/** The row of this grid that holds the node. A nested grid has rows of its own. */
	function ownRow(node: Element | null | undefined) {
		const rows = body();
		while (node && node.parentElement !== rows) node = node.parentElement;
		return node as (HTMLElement & { _p: number }) | null | undefined;
	}
	/** The cell of this grid that holds the node. */
	function ownCell(node: Element | null | undefined) {
		const row = ownRow(node);
		while (node && node.parentElement !== row) node = node.parentElement;
		return row ? (node as Cell | null | undefined) : undefined;
	}
	/** The focused element, also for a grid in a shadow root. */
	const active = () => (host.root.getRootNode() as Document | ShadowRoot).activeElement;

	// ───── rows ─────
	const record = (row: T | undefined, i: number) => {
		if (row !== null && typeof row === 'object') {
			// A large change reads each row many times. A read of the map costs less than a write.
			const key = base.key(i);
			if (keys.get(row) !== key) keys.set(row, key);
		}
		return row;
	};
	const baseRow = (i: number) => record(base.row(i), i);
	/** A copy of the row with the new values. */
	function patched(row: T, changes: Record<string, unknown> | undefined): T {
		if (!changes || row === null || typeof row !== 'object') return row;
		const copy = Object.create(
			Object.getPrototypeOf(row),
			Object.getOwnPropertyDescriptors(row)
		) as T & object;
		for (const field in changes)
			Object.defineProperty(copy, field, {
				value: changes[field],
				enumerable: true,
				writable: true,
				configurable: true
			});
		originals.set(copy, row);
		if (keys.has(row)) keys.set(copy, keys.get(row)!);
		return copy;
	}
	/** The row as the user sees it in the row and batch modes. */
	function stagedRow(i: number): T | undefined {
		const row = baseRow(i);
		if (row === undefined || (!staged.size && !busy)) return row;
		const key = base.key(i);
		let changes = staged.get(key)?.changes;
		if (busy && mainEditor)
			for (const field in config)
				if (mainEditor.isPending(key, field as never))
					changes = { [field]: mainEditor.value(i, field as never), ...changes };
		return patched(row, changes);
	}
	const list = (row: (i: number) => T | undefined) =>
		new Proxy([] as T[], {
			get: (_, p) =>
				p === 'length' ? base.length : typeof p === 'string' ? row(Number(p)) : undefined
		});
	function indexOfKey(key: Key, hint = -1): number {
		if (hint >= 0 && hint < base.length && base.row(hint) !== undefined && base.key(hint) === key)
			return hint;
		for (let i = 0; i < base.length; i++)
			if (base.row(i) !== undefined && base.key(i) === key) return i;
		return -1;
	}
	const isSection = (row: T) => !!o().isSection?.(row);
	const blocksRows = () => (o().disabledBehavior ?? 'all') === 'all';
	function blocked(row: T, i: number) {
		if (!blocksRows()) return false;
		const opt = o();
		if (opt.disabledKeys !== offKeys) off = new Set((offKeys = opt.disabledKeys) as Iterable<Key>);
		return off.has(base.key(i)) || !!opt.isRowDisabled?.(row);
	}

	// ───── columns and editors ─────
	function sync() {
		const columns = host.columns();
		if (columns === columnsSeen) return;
		columnsSeen = columns;
		fields.clear();
		boxes.clear();
		plain.clear();
		kinds.clear();
		for (const field in config) {
			delete config[field];
			delete raw[field];
		}
		for (const c of columns as ColumnDef<any>[]) {
			const edit = c.edit as any;
			if (!edit || c.kind === 'selection') continue;
			if (c.accessor) {
				warn(`The column "${c.id}" has an "accessor": it cannot be edited.`);
				continue;
			}
			const field = c.accessorKey ?? c.id;
			fields.set(c.id, field);
			if (field in config) continue;
			raw[field] = edit;
			if (edit === true) config[field] = true;
			else {
				const { when, validate } = edit;
				const seen = (row: any) =>
					applying ? patched(row, applying.get(keys.get(row)!)?.changes) : row;
				config[field] = {
					...edit,
					when: when && ((row: any) => when(seen(row))),
					validate:
						typeof validate === 'function'
							? (value: unknown, row: any) => validate(value, seen(row))
							: validate,
					// The snippet of the application gives the value, so there is no text to read.
					...(edit.type === 'custom' &&
						!edit.parse && {
							parse: () => {
								throw new Error(words().invalid);
							}
						})
				};
			}
		}
	}

	function send(edits: Edit<T>[], request: EditRequest<T>) {
		const onEdit = o().onEdit;
		if (!onEdit) {
			warn('The grid has "editing" and no "onEdit": the changes have no effect.');
			return;
		}
		const result = onEdit(edits, request);
		if (!isThenable(result)) return;
		busy++;
		return Promise.resolve(result).finally(() => busy--);
	}
	function changed() {
		if (queued) return;
		queued = true;
		queueMicrotask(() => {
			queued = false;
			if (dead) return;
			open?.ui.sync();
			host.grid.refresh();
			tip();
			notify?.();
		});
	}
	const cellName = (column: string, i: number) => {
		const c = (host.columns() as ColumnDef<any>[]).find((c) => c.id === column);
		return `${c?.textValue ?? c?.header ?? column}, ${host.rowName(i)}`;
	};
	const columnOf = (field: string) => {
		for (const [column, f] of fields) if (f === field) return column;
		return field;
	};
	function failed(error: unknown, edits: Edit<any>[]) {
		rejected = true;
		for (const edit of edits)
			for (const field in edit.changes) replaced.delete(errorId(edit.key, field));
		const first = edits[0];
		const i = first ? indexOfKey(first.key) : -1;
		if (i < 0) return;
		const column = columnOf(Object.keys(first.changes)[0]);
		const message = error instanceof Error ? error.message : '';
		host.grid.announce(words().failedCell(cellName(column, i), message));
	}

	const make = (row: (i: number) => T | undefined, stage: boolean) =>
		createEditor<any>(list(row), {
			columns: config,
			key: (r: any) => (r === undefined ? undefined : keys.get(r)) as Key,
			onEdit: stage ? keep : (send as never),
			onReject: stage ? undefined : failed,
			onChange: changed,
			locale: o().locale,
			messages: words(),
			warn
		});
	function main() {
		sync();
		if (mainEditor && locale !== o().locale) mainEditor = stageEditor = undefined;
		locale = o().locale;
		return (mainEditor ??= make(baseRow, false));
	}
	/** The editor of the mode: in the row and batch modes, one that keeps the changes. */
	function editor() {
		const direct = main();
		return mode() === 'cell' ? direct : (stageEditor ??= make(stagedRow, true));
	}

	// ───── the row and batch modes ─────
	function staging() {
		changed();
		o().onStage?.(changes());
	}
	/** The `onEdit` of the editor that keeps changes. */
	function keep(edits: Edit<any>[]) {
		for (const edit of edits) {
			const row = (originals.get(edit.row) ?? edit.row) as Record<string, unknown>;
			const entry = staged.get(edit.key) ?? {
				index: indexOfKey(edit.key, open?.index),
				changes: {}
			};
			for (const field in edit.changes) {
				const value = (edit.changes as Record<string, unknown>)[field];
				replaced.add(errorId(edit.key, field));
				if (same(value, row[field])) delete entry.changes[field];
				else entry.changes[field] = value;
			}
			if (Object.keys(entry.changes).length) staged.set(edit.key, entry);
			else staged.delete(edit.key);
		}
		staging();
	}
	function changes(): Edit<T>[] {
		const out: Edit<T>[] = [];
		for (const [key, entry] of staged) {
			entry.index = indexOfKey(key, entry.index);
			const row = entry.index < 0 ? undefined : base.row(entry.index);
			if (row !== undefined) out.push({ row, key, changes: { ...entry.changes } as Partial<T> });
		}
		return out;
	}
	/** Gives the kept changes of one row, or of all the rows, to `onEdit` as one step. */
	async function flush(only?: Key): Promise<boolean> {
		const taken = new Map(
			only === undefined ? staged : staged.has(only) ? [[only, staged.get(only)!]] : []
		);
		stageEditor = undefined;
		if (!taken.size) return true;
		const writes: { index: number; field: never; value: never }[] = [];
		for (const [key, entry] of taken) {
			staged.delete(key);
			entry.index = indexOfKey(key, entry.index);
			for (const field in entry.changes)
				writes.push({
					index: entry.index,
					field: field as never,
					value: entry.changes[field] as never
				});
		}
		const direct = main();
		applying = taken;
		const written = direct.write(writes);
		applying = undefined;
		staging();
		const result = await written;
		const first = result.skipped[0];
		if (first && first.index >= 0 && !dead)
			host.grid.announce(
				words().discardedCell(
					cellName(columnOf(first.field as string), first.index),
					first.message ?? ''
				)
			);
		const saved = await result.saved;
		// In the batch mode, the changes that did not go stay, so that the user can send them again.
		if (mode() === 'batch' && (!saved || first) && !dead) {
			for (const [key, entry] of taken)
				for (const field in entry.changes) {
					const skipped = result.skipped.some((s) => s.index === entry.index && s.field === field);
					if (saved && !skipped) continue;
					const now = staged.get(key) ?? { index: entry.index, changes: {} };
					if (!(field in now.changes)) now.changes[field] = entry.changes[field];
					staged.set(key, now);
				}
			staging();
		}
		return saved && !first;
	}
	/** `after` is a change of the row that still waits for its check. */
	function endRow(after?: Promise<unknown>) {
		if (!session) return;
		const { key } = session;
		session = undefined;
		if (after) void after.then(() => flush(key));
		else void flush(key);
		release();
	}

	// ───── the editor of one cell ─────
	/** Lets the edited row move again. */
	function release() {
		if (open || session) return;
		hold = undefined;
		if (!moved || dead) return;
		moved = false;
		host.grid.setData(o().data!);
	}
	function unmount(current: Open) {
		open = undefined;
		const cell = current.ui.box.parentElement;
		current.ui.destroy();
		if (cell) showsEditor(cell, false);
	}
	// ───── the message of a cell ─────
	const errorOf = (cell: Element) => cell.querySelector(':scope>.hkg-ed-err')?.textContent;
	/** Shows one message: of the open editor, of a box, of the cell under the pointer, or of the focused cell. */
	function tip() {
		if (dead) return;
		let cell: Cell | undefined, text: string | undefined;
		const editing = open?.ui.box.parentElement as Cell | null | undefined;
		if (editing && open!.draft.error !== undefined) [cell, text] = [editing, open!.draft.error];
		else {
			const focused = active();
			const near = notice?.cell;
			if (notice && (near === focused || near === hovered || near!.parentElement === focused))
				[cell, text] = [notice.cell, notice.text];
			else {
				notice = undefined;
				// With rows that have the focus, the row shows the message of its first cell with one.
				const row = ownRow(focused);
				const at =
					row && row === focused
						? row.querySelector<Cell>(':scope>.hkg-c[data-error]')
						: (focused as Cell | null);
				for (const next of [hovered, at]) {
					if (!next || next === dismissed || next !== ownCell(next)) continue;
					const found = errorOf(next);
					if (!found) continue;
					[cell, text] = [next, found];
					break;
				}
			}
		}
		if (!cell || !text) return bubble?.hide();
		if (!bubble) {
			bubble = createBubble(host.root);
			// A press on the message keeps the focus where it is.
			bubble.element.addEventListener('pointerdown', (e) => e.preventDefault());
		}
		adopt();
		bubble.show(cell, text);
	}
	function hover(cell: Cell | undefined) {
		clearTimeout(leaving);
		if (cell) {
			if (cell !== hovered) dismissed = undefined;
			hovered = cell;
			tip();
		} else if (hovered) {
			// The pointer can go from the cell to the message.
			leaving = setTimeout(() => {
				hovered = undefined;
				tip();
			}, 100);
		}
	}
	/** `Escape` closes the message that the user sees. `false` when there is none. */
	function dismiss(): boolean {
		const cell = bubble?.cell as Cell | undefined;
		// The message of an editor goes with its edit.
		if (!cell || cell === open?.ui.box.parentElement) return false;
		dismissed = cell;
		notice = undefined;
		bubble!.hide();
		return true;
	}

	function close(current: Open) {
		unmount(current);
		release();
		changed();
	}
	const info = (cell: Cell) => {
		const p = (cell.parentElement as unknown as { _p: number })._p;
		return { p, column: host.grid.visibleColumns[cell._c]?.id as string };
	};
	const isBodyCell = (cell: HTMLElement) =>
		cell.parentElement?.parentElement === body() && !cell.classList.contains('hkg-sec');
	/** The source index and the field, when the cell can be edited. */
	function editable(p: number, column: string): { i: number; field: string } | undefined {
		sync();
		const field = fields.get(column);
		if (!field || p < 0 || p >= host.grid.count) return;
		const i = host.at(p);
		const row = baseRow(i);
		if (row === undefined || isSection(row) || blocked(row, i)) return;
		return editor().canEdit(i, field as never) ? { i, field } : undefined;
	}
	function cellAt(p: number, column: string): HTMLElement | undefined {
		for (const row of body().children)
			if ((row as unknown as { _p: number })._p === p)
				for (const cell of row.children as unknown as Iterable<Cell>)
					if (host.grid.visibleColumns[cell._c]?.id === column) return cell;
	}
	function adopt() {
		// A grid that is made off the page has no sheet list yet.
		if (!host.root.isConnected) return void requestAnimationFrame(() => !dead && adopt());
		adoptEditorStyles(host.root);
	}

	function start(p: number, column: string, typing = false): boolean {
		if (open) {
			if (open.index === host.at(p) && open.column === column) return true;
			leave(undefined, session?.index === host.at(p));
		}
		const found = editable(p, column);
		if (!found) return false;
		const { i, field } = found;
		const key = base.key(i);
		// A cell with a formula has the editor of formulas.
		if (formulas()?.kind(key, field)) return host.grid.formulas!.edit(key, column);
		if (session && (session.key !== key || mode() !== 'row')) endRow();
		if (mode() === 'row') session = { key, index: i };
		host.grid.focus(p, column);
		const cell = cellAt(p, column);
		if (!cell) return false;
		const draft = editor().begin(i, field as never) as Draft<any> | undefined;
		if (!draft) return false;
		adopt();
		const def = (host.columns() as ColumnDef<any>[]).find((c) => c.id === column)!;
		const written = typing && FIELDS_WITH_CARET.has(draft.kind);
		const ui = createEditorUi(doc(), draft, def, cellName(column, i), {
			multiline: !!raw[field]?.multiline,
			typing: written,
			commit: () => void finish(),
			cancel,
			search: { empty: words().noOptions, locale: o().locale }
		});
		open = { draft, ui, key, index: i, column, field, finishing: false };
		hold ??= { key, index: i, position: host.place(i) };
		if (written) draft.input('');
		cell.append(ui.box);
		showsEditor(cell, true);
		cell.removeAttribute('aria-busy');
		ui.box.addEventListener('focusout', check);
		ui.fit();
		ui.focus();
		ui.sync();
		tip();
		return true;
	}

	/** Marks the cell of the editor and its row, which then shows above its neighbours. */
	function showsEditor(cell: HTMLElement, on: boolean) {
		cell.toggleAttribute('data-grid-editing', on);
		cell.parentElement?.toggleAttribute('data-grid-editing-row', on);
	}

	/** The sheet of formulas of the grid, when it has one. It is there before `host.grid` is. */
	const formulas = () => (o() as { formulas?: FormulaSheet<any, any, Key, string> }).formulas;

	// ───── boxes of booleans ─────
	/** A boolean shows as a box when nothing else gives the content of its cell. */
	function isBox(column: ColumnDef<any>, field: string, i: number): boolean {
		if (boxes.has(column.id)) return true;
		if (plain.has(column.id)) return false;
		const edit = raw[field];
		if (
			column.cell ||
			column.editor ||
			column.format ||
			(edit !== true && (edit.options || (edit.type && edit.type !== 'boolean')))
		) {
			plain.add(column.id);
			return false;
		}
		if (edit.type !== 'boolean') {
			// Without a `type`, the first value tells the type. An empty cell looks at the rows near the top.
			let value = base.value(i, field);
			for (let k = 0; value === null || value === undefined; k++) {
				if (k >= Math.min(base.length, 50)) return false;
				value = base.row(k) === undefined ? undefined : base.value(k, field);
			}
			if (typeof value !== 'boolean') {
				plain.add(column.id);
				return false;
			}
		}
		boxes.add(column.id);
		return true;
	}
	const current = (i: number, field: string) => {
		const changes = staged.size ? staged.get(base.key(i))?.changes : undefined;
		if (changes && field in changes) return changes[field];
		if (busy && mainEditor) return mainEditor.value(i, field as never) as unknown;
		return base.value(i, field);
	};
	function paintBox(cell: Cell, i: number, column: ColumnDef<any>) {
		const field = fields.size ? fields.get(column.id) : undefined;
		const row = field === undefined ? undefined : base.row(i);
		let box = cell._box?.parentNode === cell ? cell._box : undefined;
		if (row === undefined || isSection(row) || !isBox(column, field!, i)) {
			if (!box) return;
			box.remove();
			cell._box = undefined;
			if (cell._t) {
				cell.classList.remove('hkg-x');
				cell._t.data = cell._s ?? '';
			}
			return;
		}
		if (!box) {
			adopt();
			box = cell._box = doc().createElement('span');
			box.className = 'hkg-cb hkg-eb';
			box.setAttribute('role', 'checkbox');
			cell.append(box);
		}
		// A box is not a text: `align-content` puts it in the middle.
		if (!cell.classList.contains('hkg-x')) cell.classList.add('hkg-x');
		// The grid writes the text again when the value changes. The box shows it.
		if (cell._t?.data) cell._t.data = '';
		record(row, i);
		// A box of a formula shows the value of the formula, and the user cannot change it.
		const computed = !!formulas()?.kind(base.key(i), field!);
		const value = computed ? formulas()!.value(base.key(i), field!) : current(i, field!);
		const checked = value === true ? 'true' : value === false ? 'false' : 'mixed';
		if (box.getAttribute('aria-checked') !== checked) box.setAttribute('aria-checked', checked);
		const label = column.textValue ?? column.header ?? column.id;
		if (box.getAttribute('aria-label') !== label) box.setAttribute('aria-label', label);
		const when = config[field!].when;
		const off =
			computed || blocked(row, i) || (!!when && !when(mode() === 'cell' ? row : stagedRow(i)!));
		if (off !== box.hasAttribute('aria-disabled'))
			if (off) box.setAttribute('aria-disabled', 'true');
			else box.removeAttribute('aria-disabled');
	}
	const boxOf = (cell: Cell) => (cell._box?.parentNode === cell ? cell._box : undefined);
	/** Changes a boolean without an editor. */
	function flip(p: number, column: string): boolean {
		const found = editable(p, column);
		if (!found) return false;
		const { i, field } = found;
		const key = base.key(i);
		if (formulas()?.kind(key, field)) return false;
		if (open) leave(undefined, session?.index === i);
		if (session && (session.key !== key || mode() !== 'row')) endRow();
		if (mode() === 'row') {
			session = { key, index: i };
			hold ??= { key, index: i, position: host.place(i) };
		}
		const value = current(i, field) !== true;
		const name = cellName(column, i);
		void editor()
			.write([{ index: i, field: field as never, value: value as never }])
			.then((result) => {
				const skipped = result.skipped[0];
				if (dead) return;
				if (!skipped) return host.grid.announce(`${name}: ${o().messages![value ? 'yes' : 'no']}`);
				const message = skipped.message ?? words().invalid;
				host.grid.announce(words().invalidCell(name, message));
				const cell = cellAt(host.grid.indexOfKey(key), column) as Cell | undefined;
				if (cell) {
					notice = { cell, text: message };
					tip();
				}
			});
		return true;
	}
	/** The row mode saves a row without an open editor when the focus goes out of it. */
	function checkRow() {
		const run = () =>
			setTimeout(() => {
				if (dead || open || !session) return;
				const row = ownRow(active());
				if (row && host.at(row._p) === session.index) return;
				endRow();
				release();
				changed();
			});
		if (down) afterPointer.push(run);
		else run();
	}

	/** The next row or column, from the open editor. */
	function targetOf(current: Open, move: Move | undefined) {
		const cell = current.ui.box.parentElement as Cell | null;
		const p = cell ? info(cell).p : host.grid.indexOfKey(current.key);
		const stay = { key: current.key, column: current.column, edit: false };
		if (!move) return stay;
		if (move === 'down' || move === 'up') {
			const step = move === 'down' ? 1 : -1;
			for (let q = p + step; q >= 0 && q < host.grid.count; q += step)
				if (!host.grid.isSectionAt(q) && !(host.grid.isDisabledAt(q) && blocksRows()))
					return { key: host.grid.keyAt(q), column: current.column, edit: false };
			return stay;
		}
		const step = move === 'next' ? 1 : -1;
		const columns = host.grid.visibleColumns;
		const from = columns.findIndex((c) => c.id === current.column);
		for (let k = from + step; k >= 0 && k < columns.length; k += step) {
			const column = columns[k].id;
			// A cell that another one covers is not a target.
			if (columns[k].kind === 'selection' || cellAt(p, column)?.hidden) continue;
			// In the row mode, `Tab` goes to the next cell that can be edited, and opens it.
			if (mode() !== 'row') return { key: current.key, column, edit: false };
			if (editable(p, column)) return { key: current.key, column, edit: true };
		}
		return stay;
	}

	/** Puts the focus back on the cell, or on its row when the rows have the focus. */
	const focusBack = (key: Key, column: string) =>
		host.grid.focusRow(key, o().keyboardNavigation === 'row' ? undefined : column);

	/** Keeps the text of the fields as it is. The result lets them change again. */
	function lock(box: HTMLElement): () => void {
		const fields = [
			...box.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input,textarea')
		].filter((field) => !field.readOnly);
		for (const field of fields) field.readOnly = true;
		return () => {
			for (const field of fields) field.readOnly = false;
		};
	}
	/** Saves the open editor and moves the focus. `false` when the value is not valid. */
	async function finish(move?: Move): Promise<boolean> {
		const current = open;
		if (!current) return true;
		if (current.finishing) return false;
		current.finishing = true;
		const target = targetOf(current, move);
		const saving = current.draft.commit();
		// A slow validation still shows the editor: the keys that follow are for the next cell, not for this one.
		const unlock = current.draft.validating ? lock(current.ui.box) : undefined;
		const result = await saving;
		if (open !== current) return result.ok;
		current.finishing = false;
		unlock?.();
		if (!result.ok) {
			current.ui.sync();
			tip();
			if (result.error)
				host.grid.announce(
					words().invalidCell(cellName(current.column, current.index), result.error)
				);
			return false;
		}
		unmount(current);
		if (!target.edit) endRow();
		release();
		changed();
		if (target.edit) start(host.grid.indexOfKey(target.key), target.column);
		else focusBack(target.key, target.column);
		return true;
	}
	/** The row mode drops all the changes of the row. */
	function dropRow() {
		if (!session) return;
		staged.delete(session.key);
		session = undefined;
		stageEditor = undefined;
		staging();
	}
	function cancel() {
		const current = open;
		if (!current) {
			dropRow();
			release();
			return;
		}
		current.draft.cancel();
		dropRow();
		close(current);
		focusBack(current.key, current.column);
	}
	/** The focus went to a different part: a valid value is saved, and a value that is not valid is lost. */
	function leave(to?: Element | null, sameRow = false) {
		const current = open;
		if (!current) return;
		const { draft, index, field, column } = current;
		let waiting: Promise<unknown> | undefined;
		void draft.commit();
		if (draft.validating) {
			const value = draft.value;
			const later = editor();
			draft.cancel();
			const written = later.write([{ index, field: field as never, value: value as never }]);
			waiting = written.then((result) => {
				const skipped = result.skipped[0];
				if (skipped && !dead)
					host.grid.announce(words().discardedCell(cellName(column, index), skipped.message ?? ''));
			});
		} else if (draft.error !== undefined) {
			host.grid.announce(words().discardedCell(cellName(column, index), draft.error));
			draft.cancel();
		}
		unmount(current);
		if (sameRow) return;
		if (session) {
			// A different cell of the same row continues the edit of the row.
			const cell = ownCell(to);
			if (cell && isBodyCell(cell)) {
				const next = info(cell);
				if (host.at(next.p) === session.index && start(next.p, next.column)) return;
			}
			endRow(waiting);
		}
		release();
		changed();
	}

	// ───── leaving the editor ─────
	/** `true` for a node of the editor, or of a popup that the editor controls. */
	function inside(node: Element | null) {
		if (!open || !node) return false;
		const { box } = open.ui;
		if (box.contains(node)) return true;
		const roots = [doc(), host.root.getRootNode() as Document | ShadowRoot];
		for (const owner of box.querySelectorAll('[aria-controls]'))
			for (const id of owner.getAttribute('aria-controls')!.split(' '))
				if (roots.some((root) => root.getElementById(id)?.contains(node))) return true;
		return false;
	}
	/** Runs after the browser moved the focus. With a pointer down, it waits for the click. */
	function check() {
		const current = open;
		const run = () =>
			setTimeout(() => {
				if (dead || !open || open !== current) return;
				const focused = active() ?? doc().activeElement;
				if (inside(focused) || open.ui.box.querySelector('[aria-expanded="true"]')) return;
				leave(focused);
			});
		if (down) afterPointer.push(run);
		else run();
	}
	function listen() {
		const document = doc();
		const on = { capture: true, signal: ac.signal };
		document.addEventListener('pointerdown', () => (down = true), on);
		const up = () => {
			down = false;
			const waiting = afterPointer;
			afterPointer = [];
			waiting.forEach((run) => run());
		};
		document.addEventListener('pointerup', up, on);
		document.addEventListener('pointercancel', up, on);
		document.addEventListener(
			'focusin',
			(e) => {
				// The first node of the path, also for a node in a shadow root.
				const target = e.composedPath()[0] as Element;
				if (open && !inside(target)) check();
				if (session && !open) checkRow();
				if (bubble?.cell && !host.root.contains(target)) queueMicrotask(tip);
			},
			on
		);
		// On the grid too: in a shadow root, the document does not get the moves inside it.
		host.root.addEventListener(
			'focusin',
			() => {
				if (!rejected && !notice && !bubble?.cell) return;
				dismissed = undefined;
				queueMicrotask(tip);
			},
			{ signal: ac.signal }
		);
		// A focus that goes to no element sends no `focusin`.
		host.root.addEventListener(
			'focusout',
			() => {
				if (session && !open) checkRow();
				if (bubble?.cell) setTimeout(tip);
			},
			{ signal: ac.signal }
		);
		host.root.addEventListener(
			'pointerover',
			(e) => {
				if (e.pointerType === 'touch') return;
				const target = e.target as Element;
				if (bubble?.element.contains(target)) return clearTimeout(leaving);
				const cell = ownCell(target);
				hover(
					cell && (cell.hasAttribute('data-error') || notice?.cell === cell) ? cell : undefined
				);
			},
			{ signal: ac.signal }
		);
		host.root.addEventListener('pointerleave', () => hover(undefined), { signal: ac.signal });
		// The message goes with its cell.
		let frame = 0;
		const move = () => {
			if (!bubble?.cell || frame) return;
			const view = document.defaultView!;
			// Two frames: the grid paints its rows in the frame after the scroll.
			frame = view.requestAnimationFrame(
				() =>
					(frame = view.requestAnimationFrame(() => {
						frame = 0;
						tip();
					}))
			);
		};
		document.addEventListener('scroll', move, { ...on, passive: true });
		document.defaultView!.addEventListener('resize', move, { signal: ac.signal });
		// A message under the pointer closes also when the focus is not in the grid.
		document.addEventListener(
			'keydown',
			(e) => {
				if (e.key !== 'Escape' || host.root.contains(e.composedPath()[0] as Node)) return;
				if (dismiss()) {
					e.preventDefault();
					e.stopPropagation();
				}
			},
			on
		);
	}

	// ───── keys ─────
	function history(direction: 'undo' | 'redo'): boolean {
		const stage = mode() === 'batch' ? stageEditor : undefined;
		const from =
			stage && (direction === 'undo' ? stage.canUndo : stage.canRedo) ? stage : undefined;
		const done = (from ?? mainEditor)?.[direction]() !== undefined;
		if (done) host.grid.announce(direction === 'undo' ? words().undone : words().redone);
		return done;
	}
	function editorKey(e: KeyboardEvent, target: HTMLElement) {
		if (e.isComposing || e.keyCode === 229) return;
		const current = open!;
		const act = () => {
			e.preventDefault();
			e.stopPropagation();
		};
		const list = current.ui.box.dataset.search;
		const expanded = !!list && current.ui.box.hasAttribute('data-open');
		if (e.key === 'Escape') {
			// The first `Escape` of a list of several values closes the list and keeps the values.
			if (expanded && list === 'multiple') return;
			act();
			cancel();
		} else if (e.key === 'Enter') {
			// With the list open, `Enter` selects its option.
			if (expanded || target.closest('button,a[href]')) return;
			act();
			// In a long text, both keys that people know start a new line.
			if (target.localName === 'textarea' && (e.altKey || e.shiftKey)) {
				const area = target as HTMLTextAreaElement;
				area.setRangeText('\n', area.selectionStart, area.selectionEnd, 'end');
				area.dispatchEvent(new (doc().defaultView as any).Event('input', { bubbles: true }));
			} else void finish(e.shiftKey ? 'up' : 'down');
		} else if (e.key === 'Tab') {
			if (current.ui.custom) {
				const all = [...current.ui.box.querySelectorAll<HTMLElement>(FOCUSABLE)];
				const at = all.indexOf(target);
				if (e.shiftKey ? at > 0 : at >= 0 && at < all.length - 1) return;
			}
			act();
			void finish(e.shiftKey ? 'previous' : 'next');
		}
	}
	function firstCell(p: number): boolean {
		for (const c of host.grid.visibleColumns)
			if (!cellAt(p, c.id)?.hidden && editable(p, c.id)) return start(p, c.id);
		return false;
	}
	function key(e: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean {
		const box = target.closest('[data-grid-editor]');
		if (box) {
			if (box === open?.ui.box) editorKey(e, target);
			return true;
		}
		sync();
		if (!fields.size) return false;
		if (e.key === 'Escape') {
			// The first `Escape` closes the message, and the next one drops the changes of the row.
			if (dismiss()) {
				e.preventDefault();
				return true;
			}
			if (!session) return false;
			e.preventDefault();
			cancel();
			return true;
		}
		const row = target.classList.contains('hkg-r') && target.parentElement === body();
		const inCell = !!cell && target === cell && isBodyCell(cell);
		if (!row && !inCell) return false;
		const altGraph = e.getModifierState('AltGraph');
		const command = (e.ctrlKey || e.metaKey) && !altGraph;
		const letter = e.key.toLowerCase();
		if (command && !e.altKey && (letter === 'z' || letter === 'y')) {
			if (letter === 'y' && (!e.ctrlKey || e.shiftKey)) return false;
			e.preventDefault();
			history(letter === 'y' || e.shiftKey ? 'redo' : 'undo');
			return true;
		}
		if (row) {
			const p = (target as unknown as { _p: number })._p;
			if (!(e.key === 'F2' || (e.key === 'Enter' && mode() === 'row' && !command))) return false;
			if (!firstCell(p)) return false;
			e.preventDefault();
			return true;
		}
		const { p, column } = info(cell as Cell);
		const toggle = boxOf(cell as Cell);
		// A box: `Space` and `Enter` change it. `Shift`+`Space` still selects the row.
		const space = e.key === ' ' && !e.shiftKey && !e.altKey && !command;
		if (toggle && (space || (e.key === 'Enter' && !command && !e.altKey))) {
			if (!editable(p, column)) return false;
			e.preventDefault();
			if (!e.repeat) flip(p, column);
			return true;
		}
		if (e.key === 'Enter') {
			if (!editable(p, column)) return false;
			if (command) {
				if (!o().onRowAction) return false;
				e.preventDefault();
				if (!e.repeat) host.grid.pressRow(host.grid.keyAt(p));
				return true;
			}
			e.preventDefault();
			if (!e.repeat) start(p, column);
			return true;
		}
		if (toggle) return false;
		if (e.key === 'F2') {
			if (!start(p, column)) return false;
			e.preventDefault();
			return true;
		}
		const composing = e.key === 'Process' || e.key === 'Dead' || e.keyCode === 229;
		const printable = e.key !== ' ' && [...e.key].length === 1 && !command;
		if (!composing && !printable) return false;
		if (e.altKey && !altGraph && !composing) return false;
		if (!editable(p, column)) return false;
		// The browser writes the key in the editor that now has the focus: do not prevent it.
		if (start(p, column, true) && open!.draft.kind === 'boolean') e.preventDefault();
		return true;
	}

	/** `true` when the user can change the cell, also one that is not on the screen. */
	function canChange(index: number, column: string): boolean {
		sync();
		const field = fields.get(column);
		const row = field === undefined ? undefined : baseRow(index);
		if (row === undefined || isSection(row) || blocked(row, index)) return false;
		// A cell under a `colSpan` does not show, so a paste, a fill or a clear does not change it.
		if ((host.columns() as ColumnDef<T>[]).some((c) => c.colSpan)) {
			const shown = host.grid.visibleColumns as ColumnDef<T>[];
			const k = shown.findIndex((c) => c.id === column);
			if (k >= 0 && !spansOf(shown, row)[k]) return false;
		}
		return editor().canEdit(index, field as never);
	}

	// ───── the hooks of the grid ─────
	function readRow(element: RowState, i: number) {
		const row = base.row(i);
		let flags = OUT;
		if (row !== undefined && !isSection(row)) {
			record(row, i);
			flags = blocked(row, i) ? BLOCKED : 0;
			if (busy > 0 || rejected || (staged.size > 0 && staged.has(base.key(i)))) flags |= LIVE;
		}
		element._ei = i;
		return (element._ef = flags);
	}
	function kindOf(column: ColumnDef<T>) {
		let kind = kinds.get(column.id);
		if (kind === undefined) {
			const field = fields.get(column.id);
			kind =
				column.kind === 'selection' || !fields.size
					? EDIT
					: !field
						? READONLY
						: config[field].when
							? CHECK
							: EDIT;
			kinds.set(column.id, kind);
		}
		return kind;
	}

	/** The state of a cell: read-only, waiting, changed, or with the error of a save. */
	function mark(cell: Cell, i: number, column: ColumnDef<T>) {
		let readonly = false,
			saving = false,
			dirty = false,
			error = '';
		if (fields.size && column.kind !== 'selection') {
			const field = fields.get(column.id);
			const row = base.row(i);
			if (row !== undefined && !isSection(row)) {
				record(row, i);
				const when = field ? config[field].when : undefined;
				readonly =
					!field || blocked(row, i) || (!!when && !when(mode() === 'cell' ? row : stagedRow(i)!));
				if (field) {
					const key = base.key(i);
					saving = busy > 0 && !!mainEditor?.isPending(key, field as never);
					dirty = staged.size > 0 && field in (staged.get(key)?.changes ?? {});
					const failure =
						rejected && !replaced.has(errorId(key, field))
							? mainEditor?.error(key, field as never)
							: undefined;
					if (failure !== undefined)
						error = failure instanceof Error ? failure.message : words().invalid;
				}
			}
		}
		// A number for a cell without an error: a scroll makes no text for each cell.
		const flags = +readonly + 2 * +saving + 4 * +dirty;
		const state = error ? flags + error : flags;
		let message = error ? cell.querySelector<HTMLElement>(':scope>.hkg-ed-err') : null;
		if ((cell._mark ?? 0) === state && (!error || message)) return;
		cell._mark = state;
		const set = (name: string, on: boolean, value = 'true') =>
			on ? cell.setAttribute(name, value) : cell.removeAttribute(name);
		set('aria-readonly', readonly);
		set('aria-busy', saving);
		set('data-saving', saving, '');
		set('data-changed', dirty, '');
		set('data-error', !!error, '');
		set('aria-invalid', !!error);
		if (error) {
			if (!message) {
				message = doc().createElement('span');
				message.className = 'hkg-ed-err hkg-sr';
				message.id = `hkg-err-${++spans}`;
				cell.append(message);
			}
			message.textContent = error;
			set('aria-errormessage', true, message.id);
		} else {
			cell.querySelector(':scope>.hkg-ed-err')?.remove();
			set('aria-errormessage', false);
		}
		if (saving || dirty || error) adopt();
	}

	const api: GridEditApi<T> = {
		start(key, column) {
			const p = host.grid.indexOfKey(key);
			return p >= 0 && start(p, column);
		},
		async commit() {
			if (open) return finish();
			endRow();
			return true;
		},
		cancel,
		undo: () => history('undo'),
		redo: () => history('redo'),
		get canUndo() {
			subscribe();
			return (mode() === 'batch' && !!stageEditor?.canUndo) || !!mainEditor?.canUndo;
		},
		get canRedo() {
			subscribe();
			return (mode() === 'batch' && !!stageEditor?.canRedo) || !!mainEditor?.canRedo;
		},
		get changes() {
			subscribe();
			return changes();
		},
		apply() {
			if (open) {
				const { draft } = open;
				void draft.commit();
				if (draft.error !== undefined || draft.validating) return Promise.resolve(false);
				close(open);
			}
			session = undefined;
			const n = staged.size;
			const done = flush();
			if (n) host.grid.announce(words().applied(n, n.toLocaleString(o().locale)));
			release();
			return done;
		},
		discard() {
			if (open) cancel();
			const n = staged.size;
			for (const [key, entry] of staged)
				for (const field in entry.changes) replaced.add(errorId(key, field));
			staged.clear();
			session = undefined;
			stageEditor = undefined;
			release();
			if (!n) return;
			host.grid.announce(words().discarded(n, n.toLocaleString(o().locale)));
			staging();
		},
		tools(kit) {
			editTool(kit, {
				cell(key, column) {
					sync();
					const field = fields.get(column);
					if (!field) return 'This column cannot be changed';
					const index = indexOfKey(key);
					if (index < 0) return 'No row with this key';
					const row = baseRow(index)!;
					if (isSection(row) || blocked(row, index) || !editor().canEdit(index, field as never))
						return 'This cell cannot be changed';
					if (formulas()?.kind(key, field))
						return 'This cell has a formula. Use the tool of formulas.';
					return { index, field, config: raw[field] === true ? {} : raw[field] };
				},
				sample(field) {
					for (let i = 0; i < base.length; i++) {
						const value = (base.row(i) as Record<string, unknown> | undefined)?.[field];
						if (value !== null && value !== undefined) return value;
					}
				},
				value: (i, field) => editor().value(i, field as never),
				row: (i) => stagedRow(i),
				async write(writes) {
					// Only the batch mode keeps the changes. The row that the user edits does not go with them.
					const stage = mode() === 'batch';
					const result = await (stage ? editor() : main()).write(writes as never);
					return { ...result, staged: stage };
				}
			});
		}
	};

	return {
		source(source) {
			base = source;
			// New values can tell the type of a column that had none.
			plain.clear();
			if (!listening) {
				listening = true;
				listen();
			}
			mainEditor?.setItems(list(baseRow));
			stageEditor?.setItems(list(stagedRow));
			if (hold) {
				const index = indexOfKey(hold.key, hold.index);
				if (index >= 0) {
					hold.index = index;
					if (open) open.index = index;
					if (session) session.index = index;
				} else {
					// The row is not in the list: the edit is lost.
					const current = open;
					session = undefined;
					hold = undefined;
					moved = false;
					if (current) {
						current.draft.cancel();
						unmount(current);
						queueMicrotask(() => {
							if (dead) return;
							host.grid.announce(words().gone);
							const active = host.grid.active;
							if (!active.header && doc().activeElement === doc().body)
								host.grid.focus(active.row, active.column);
						});
					}
				}
			}
			return {
				get length() {
					return source.length;
				},
				row: (i) => source.row(i),
				key: (i) => source.key(i),
				value: (i, field) => {
					if (staged.size) {
						const changes = staged.get(source.key(i))?.changes;
						if (changes && field in changes) return changes[field];
					}
					// A value that waits for its answer shows as the new one.
					if (busy && mainEditor && field in config && source.row(i) !== undefined)
						return mainEditor.value(i, field as never);
					return source.value(i, field);
				}
			};
		},
		view(order) {
			if (!hold) return order;
			const { index, position } = hold;
			const at = order ? order.indexOf(index) : index;
			if (at === position) return order;
			moved = true;
			const out = order ? [...order] : Array.from({ length: base.length }, (_, i) => i);
			if (at >= 0) out.splice(at, 1);
			out.splice(Math.min(position, out.length), 0, index);
			return Uint32Array.from(out);
		},
		keep() {
			return open ? host.grid.visibleColumns.findIndex((c) => c.id === open!.column) : -1;
		},
		row(element) {
			(element as RowState)._ef = undefined;
		},
		cell(element, i, _position, column) {
			const cell = element as Cell;
			sync();
			if (open) {
				const { box } = open.ui;
				if (i === open.index && column.id === open.column) {
					if (box.parentElement !== cell) {
						cell.append(box);
						showsEditor(cell, true);
						open.ui.fit();
						open.ui.focus();
					}
				} else if (box.parentElement === cell) {
					box.remove();
					showsEditor(cell, false);
				}
			}
			// A new cell can get its content before its row takes it: then nothing is kept.
			const holder = (cell.parentElement ?? {}) as RowState;
			const flags = holder._ef === undefined || holder._ei !== i ? readRow(holder, i) : holder._ef;
			const kind = kindOf(column);
			// A column that is not of booleans, in a row with nothing to show: the state of the column is the
			// state of the cell, and one comparison tells that the cell has it.
			if (
				flags ||
				kind === CHECK ||
				cell._box ||
				!(plain.has(column.id) || !fields.has(column.id))
			) {
				paintBox(cell, i, column);
				mark(cell, i, column);
			} else if ((cell._mark ?? 0) !== kind) mark(cell, i, column);
			// The cell of the message now can show a different row.
			if (cell === bubble?.cell) queueMicrotask(tip);
		},
		key,
		click(e, element, double) {
			const cell = element as Cell;
			const target = e.target as HTMLElement;
			if (open && (cell === open.ui.box.parentElement || open.ui.box.contains(target))) return true;
			sync();
			if (!fields.size || !isBodyCell(cell)) return false;
			const { p, column } = info(cell);
			const box = boxOf(cell);
			if (box && box === target) {
				// Each of the two clicks of a double click changes the box, as in a native one.
				if (double) return true;
				if (!editable(p, column)) return false;
				host.grid.focus(p, column);
				flip(p, column);
				return true;
			}
			const control = target.closest(CONTROLS);
			if (control && control !== cell && cell.contains(control)) return false;
			if (!editable(p, column)) return false;
			// A double click on a cell with a box does nothing: the box is the control.
			if (double) return box ? true : start(p, column);
			const rowKey = base.key(host.at(p));
			if (!box && (e as PointerEvent).pointerType === 'touch') {
				const last = tap;
				tap = { key: rowKey, column, time: e.timeStamp };
				if (last && last.key === rowKey && last.column === column && e.timeStamp - last.time < 500)
					return start(p, column);
			}
			// In the row mode, one click goes to a different cell of the row that the user edits.
			if (!box && mode() === 'row' && session?.key === rowKey) return start(p, column);
			// A click on a cell that can be edited gives it the focus. It does not open the row.
			return 'focus';
		},
		// What the module of cell ranges does with the cells.
		port: {
			canEdit: canChange,
			async write(cells) {
				sync();
				// A change of many cells does not go into the draft of one.
				if (open) leave();
				if (session) endRow();
				const skipped: { index: number; column: string; message: string }[] = [];
				const writes: { index: number; field: string; value?: unknown; text?: string }[] = [];
				// No spread: a change of a group can have many thousands of cells.
				for (const cell of cells) {
					const { index, column } = cell;
					if (!canChange(index, column)) skipped.push({ index, column, message: '' });
					else if ('text' in cell)
						writes.push({ index, field: fields.get(column)!, text: cell.text as string });
					else writes.push({ index, field: fields.get(column)!, value: cell.value });
				}
				const result = await editor().write(writes as never);
				for (const s of result.skipped)
					skipped.push({
						index: s.index,
						column: columnOf(s.field as string),
						message: s.message ?? ''
					});
				let changed = 0;
				for (const edit of result.edits) changed += Object.keys(edit.changes).length;
				return { changed, skipped, saved: result.saved };
			},
			record: (patch) => main().record(patch),
			async test(index, column, text) {
				if (!canChange(index, column)) return words().invalid;
				return editor().test(index, fields.get(column) as never, text);
			},
			group: (changes) => main().group(changes),
			notify(cell, text) {
				notice = { cell: cell as Cell, text };
				dismissed = undefined;
				tip();
			}
		},
		api: { edit: api },
		destroy() {
			dead = true;
			ac.abort();
			clearTimeout(leaving);
			bubble?.element.remove();
			open?.ui.destroy();
			open = undefined;
		}
	};
}
