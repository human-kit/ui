/**
 * Notes of cells. A cell with a note has a mark in its corner. The note shows when the pointer rests on the
 * cell, and `Shift`+`F2` or a press on the mark opens its editor. A grid without this module does not load
 * this file.
 */
import { mount, unmount } from 'svelte';
import { cellParts } from '../columns/menu-parts.js';
import type { ColumnDef, GridRow, Key, PluginHooks, PluginHost } from '../core.js';
import { watchCells } from '../tooltip/float.js';
import Editor from './editor.svelte';
import { en, es, type NoteMessages } from './messages.js';

export type { NoteMessages };
export { en as noteEn, es as noteEs };

/** The note of one cell: the key of its row, the id of its column and the text. */
export type CellNote<I extends string = string> = { row: Key; column: I; text: string };

export type CellNotesApi<I extends string = string> = {
	/** Opens the editor of the note of a cell that is on the screen. */
	edit(row: Key, column: I): boolean;
};

/** The size of the corner that opens the editor, in px. */
const CORNER = 24;

const sheets = new WeakSet<Document | ShadowRoot>();
function adopt(root: HTMLElement) {
	const own = root.getRootNode() as Document | ShadowRoot;
	if (sheets.has(own) || !own.adoptedStyleSheets) return;
	sheets.add(own);
	const view = root.ownerDocument.defaultView as unknown as typeof globalThis;
	const sheet = new view.CSSStyleSheet();
	sheet.replaceSync(
		'.hkg-c[data-grid-note]{background-image:linear-gradient(225deg,#d97706 7px,transparent 0)}' +
			'[dir=rtl] .hkg-c[data-grid-note]{background-image:linear-gradient(135deg,#d97706 7px,transparent 0)}' +
			'@media (forced-colors:active){.hkg-c[data-grid-note]{forced-color-adjust:none;background-image:linear-gradient(225deg,CanvasText 8px,transparent 0)}}'
	);
	own.adoptedStyleSheets = [...own.adoptedStyleSheets, sheet];
}

type Options = {
	cellNotes?: readonly CellNote[];
	onCellNotesChange?: (notes: CellNote[]) => void;
	/** `false`: the notes show, and the user cannot change them. */
	editableNotes?: boolean;
	context?: Map<unknown, unknown>;
};

export function cellNotes<T>(host: PluginHost<T>): PluginHooks<T, { notes: CellNotesApi }> {
	const ac = new AbortController();
	const o = () => host.options() as unknown as Options;
	const words = () => (host.options().locale?.toLowerCase().startsWith('es') ? es : en);
	const id = (row: Key, column: string) => `${typeof row}:${row}\u0000${column}`;
	let notes: readonly CellNote[] = o().cellNotes ?? [];
	let byCell = new Map<string, CellNote>();
	const read = () => {
		byCell = new Map(notes.map((note) => [id(note.row, note.column), note]));
	};
	read();
	let panel: ReturnType<typeof Editor> | undefined;
	let layer: HTMLElement | undefined;
	let started = false;

	const noteOf = (cell: HTMLElement) => {
		const row = cell.parentElement as GridRow;
		const column = cell.dataset.column;
		if (row?._i === undefined || !column || !cell.closest('[data-grid-body]')) return;
		const key = host.source().key(row._i);
		return { key, column, note: byCell.get(id(key, column)) };
	};

	function write(cell: HTMLElement, note: CellNote | undefined) {
		cell.toggleAttribute('data-grid-note', !!note);
		if (note) cell.setAttribute('aria-description', `${words().title}: ${note.text}`);
		else cell.removeAttribute('aria-description');
	}

	function open(cell: HTMLElement, editing: boolean) {
		const found = noteOf(cell);
		if (!found || (!editing && !found.note)) return false;
		if (editing && o().editableNotes === false) return false;
		if (!panel) {
			layer = host.root.ownerDocument.createElement('div');
			layer.setAttribute('data-grid-notes', '');
			host.root.parentElement!.append(layer);
			panel = mount(Editor, { target: layer, context: o().context });
		}
		panel.show({
			cell,
			editing,
			text: found.note?.text ?? '',
			words: words(),
			save(text) {
				const next = notes.filter((n) => n.row !== found.key || n.column !== found.column);
				if (text) next.push({ row: found.key, column: found.column, text });
				notes = next;
				read();
				write(cell, byCell.get(id(found.key, found.column)));
				o().onCellNotesChange?.(next);
			}
		});
		return true;
	}

	/** `true` when a point is in the corner of the mark. */
	const onMark = (cell: HTMLElement, event: MouseEvent) => {
		const r = cell.getBoundingClientRect();
		const end = host.geometry.rtl ? event.clientX - r.left : r.right - event.clientX;
		return end <= CORNER && event.clientY - r.top <= CORNER;
	};

	// The menu of a cell also opens the editor: a finger has no `Shift`+`F2`.
	cellParts(host).push((element) => {
		if (o().editableNotes === false || host.grid.locate(element)?.part !== 'cell') return [];
		const found = noteOf(element);
		if (!found) return [];
		return [
			{
				id: 'note',
				label: words()[found.note ? 'edit' : 'add'],
				// After the menu gives the focus back to the cell.
				onAction: () => void requestAnimationFrame(() => open(element, true))
			}
		];
	});

	return {
		api: {
			notes: {
				// For the export: the text of the note of a cell.
				...{ read: (row: Key, column: string) => byCell.get(id(row, column))?.text },
				edit(row, column) {
					for (const element of host.root.querySelectorAll<HTMLElement>(
						'[data-grid-body]>.hkg-r'
					)) {
						const index = (element as GridRow)._i;
						if (host.source().key(index) !== row) continue;
						const cell = element.querySelector<HTMLElement>(
							`[data-column="${CSS.escape(column)}"]`
						);
						return !!cell && open(cell, true);
					}
					return false;
				}
			}
		},
		cell(cell, index, _, column: ColumnDef<T>) {
			if (byCell.size || cell.hasAttribute('data-grid-note'))
				write(cell, byCell.get(id(host.source().key(index), column.id)));
		},
		key(event, _, cell) {
			if (event.key !== 'F2' || !event.shiftKey || !cell || !open(cell, true)) return false;
			event.preventDefault();
			return true;
		},
		click(event, cell) {
			if (!cell.hasAttribute('data-grid-note') || !onMark(cell, event)) return false;
			return open(cell, true);
		},
		update(changed) {
			if ('cellNotes' in changed) {
				notes = (changed as Options).cellNotes ?? [];
				read();
				queueMicrotask(() => host.grid.refresh());
			}
			return undefined;
		},
		chrome() {
			if (started) return;
			started = true;
			queueMicrotask(() => {
				if (ac.signal.aborted) return;
				adopt(host.root);
				watchCells(
					host.root,
					ac.signal,
					(cell) => cell.hasAttribute('data-grid-note') && open(cell, false),
					// The pointer can go to the panel: an editor stays until the user closes it.
					() => panel?.hide(true)
				);
			});
		},
		destroy() {
			ac.abort();
			if (panel) void unmount(panel);
			layer?.remove();
		}
	};
}
