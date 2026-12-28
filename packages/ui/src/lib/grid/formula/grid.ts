/* eslint-disable @typescript-eslint/no-explicit-any -- rows and values of each type go through this file. */
/**
 * The formulas of a grid: the values of the cells, the marks of the errors, the editor with references,
 * and the formulas that a copy, a paste and a fill write.
 */
import { flushSync, mount, unmount } from 'svelte';
import { createSubscriber } from 'svelte/reactivity';
import type {
	CellPort,
	ColumnDef,
	GridPlugin,
	Key,
	PluginHooks,
	PluginHost,
	Source
} from '../core.js';
import { createBubble, TIP_CSS, type Bubble } from '../edit/bubble.js';
import { fieldText, referenceSpans, type ReferenceText } from '../data/formula-parse.js';
import { FormulaError, type FormulaChange, type FormulaSheet } from '../data/formula.js';
import Field from './field.svelte';
import { en, es, type GridFormulaMessages } from './messages.js';
import { suggestions } from './suggestions.js';
import { formulaTools } from './tool.js';
import { downloadXlsx } from './xlsx.js';
import type { FieldProps } from './field.js';
import type { CellFormulaText, FormulaCell, GridFormulaApi } from './index.js';

type Sheet = FormulaSheet<any, any, Key, string>;

/** What `createFormulas` shares with the plugin of its grid. */
export type Link = {
	sheet: Sheet;
	/** The changes that the user made, to keep them. */
	onChange: ((changes: CellFormulaText[]) => void) | undefined;
	messages: Partial<GridFormulaMessages> | undefined;
	/** The grid repaints after a change of the application. */
	listeners: Set<() => void>;
};

/** The parts of the field that the plugin uses. */
type Handle = {
	value(): string;
	element(): HTMLInputElement;
	open(): boolean;
	insert(text: string, start: number, end: number): void;
	set(text: string, select?: boolean): void;
	focus(): void;
	fail(message: string): void;
};

type Place = { p: number; column: string };
type Session = {
	key: Key;
	column: string;
	field: string;
	where: 'cell' | 'bar';
	input: Handle;
	/** The text at the start. */
	original: string;
	/** The last reference that the pointer or the arrows put in the text. */
	pick?: { start: number; end: number; text: string; anchor: Place; focus: Place };
	/** The formula goes to all the cells of the column. */
	whole: boolean;
	/** The index of the row, for the cell of the editor. */
	index: number;
	busy: boolean;
};

type Cell = HTMLElement & { _c: number; _fx?: string };
/** One color of references, and the cells that have it. */
type Mark = { fields: ReadonlySet<string>; rows: 'all' | ReadonlySet<Key> };

const COLORS = 6;

const CSS =
	'.hkg-c[data-grid-editing]{overflow:visible!important;contain:layout!important}' +
	':where(.hkg-c[data-grid-editing]){z-index:3;-webkit-text-fill-color:transparent}' +
	':where(.hkg-r[data-grid-editing-row]){z-index:3}' +
	// The editor covers the cell, and is wider than it for a long formula.
	':where(.hkg-fx){position:absolute;top:0;bottom:0;inset-inline-start:0;width:max-content;min-width:100%;max-width:min(36em,80vw);display:flex;background:var(--hkg-bg,Canvas);color:var(--hkg-fg,CanvasText);outline:2px solid var(--hkg-accent,Highlight);outline-offset:-2px;font-weight:normal;font-style:normal;-webkit-text-fill-color:initial;white-space:normal}' +
	// Near the end of the grid, the editor grows to the start.
	':where(.hkg-fx[data-end]){inset-inline:auto 0}' +
	':where(.hkg-fx:has([data-invalid])){outline-color:#b3261e;outline-color:light-dark(#b3261e,#ff8a80)}' +
	TIP_CSS +
	// A cell with a formula of its own has a small corner.
	':where(.hkg-c[data-formula=cell])::before{content:"";position:absolute;top:0;inset-inline-start:0;border-style:solid;border-width:6px 6px 0 0;border-color:color-mix(in srgb,CanvasText 45%,transparent) transparent transparent}' +
	':where(.hkg-c[data-formula=cell]:dir(rtl))::before{border-width:0 6px 6px 0;border-color:transparent color-mix(in srgb,CanvasText 45%,transparent) transparent transparent}' +
	':where(.hkg-c[data-formula-error]){color:#b3261e;color:light-dark(#b3261e,#ff8a80)}' +
	'@media (forced-colors:active){:where(.hkg-c[data-formula-error]){text-decoration:underline wavy}}';

const sheets = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();

type Api = { formulas: GridFormulaApi<any, any> };

export function formulaPlugin(link: Link): GridPlugin<any, Api> {
	return (host: PluginHost<any>): PluginHooks<any, Api> => {
		const sheet = link.sheet;
		const ac = new AbortController();
		let base = undefined as unknown as Source<any>;
		let items: readonly any[] | undefined;
		let session: Session | undefined;
		let box: HTMLElement | undefined;
		let component: ReturnType<typeof mount> | undefined;
		let barInput: Handle | undefined;
		let marks: Mark[] = [];
		let bubble: Bubble | undefined;
		let dead = false;
		let listening = false;
		let version = 0;
		let tap: { id: string; time: number } | undefined;
		let dragging: AbortController | undefined;
		let picked = 0;
		let known: Set<string> | undefined;

		let notify: (() => void) | undefined;
		const subscribe = createSubscriber((update) => {
			notify = update;
			return () => (notify = undefined);
		});
		const changed = () => {
			version++;
			notify?.();
		};

		const o = () => host.options();
		const doc = () => host.root.ownerDocument;
		const words = (): GridFormulaMessages => ({
			...(o().locale?.toLowerCase().startsWith('es') ? es : en),
			...link.messages
		});
		const columnDef = (id: string) => (host.columns() as ColumnDef<any>[]).find((c) => c.id === id);
		const has = (field: string) => {
			if (!known || known.size !== sheet.columns.length) known = new Set(sheet.columns);
			return known.has(field);
		};
		const fieldOf = (column: ColumnDef<any> | undefined) => {
			if (!column || column.kind === 'selection') return;
			const field = column.accessorKey ?? column.id;
			return has(field) ? field : undefined;
		};
		const nameOf = (column: ColumnDef<any> | undefined) =>
			column?.textValue ?? column?.header ?? column?.id ?? '';
		const cellName = (column: string, index: number) =>
			`${nameOf(columnDef(column))}, ${host.rowName(index)}`;
		const body = () => host.geometry.body;
		/** The box that the module of edits puts in a cell of a boolean. */
		const boxOf = (cell: Element) => cell.querySelector<HTMLElement>(':scope>[role="checkbox"]');
		/** The cell of this grid that holds a node. */
		function ownCell(node: EventTarget | Element | null | undefined): Cell | undefined {
			let at = node as Element | null | undefined;
			const rows = body();
			while (at && at.parentElement?.parentElement !== rows) at = at.parentElement;
			return at && !at.parentElement!.classList.contains('hkg-sec') ? (at as Cell) : undefined;
		}
		const placeOf = (cell: Cell): Place => ({
			p: (cell.parentElement as unknown as { _p: number })._p,
			column: host.grid.visibleColumns[cell._c]?.id as string
		});
		const viewKeys = () => Array.from({ length: host.grid.count }, (_, p) => host.grid.keyAt(p));

		// ───── what a cell takes ─────
		const basePort = host.editor;
		let port: CellPort | undefined;
		let wrapped: CellPort | undefined;
		/** The port of the editors, with the formulas in front. */
		host.editor = () => {
			const next = basePort.call(host);
			if (next !== port) {
				port = next;
				wrapped = next && formulaPort(next);
			}
			return wrapped;
		};
		/** The index and the field of a cell that can take a formula. */
		function editable(p: number, column: string) {
			const field = fieldOf(columnDef(column));
			if (field === undefined || p < 0 || p >= host.grid.count) return;
			const index = host.at(p);
			if (index >= host.source().length || host.grid.isSectionAt(p)) return;
			return host.editor()?.canEdit(index, column) ? { index, field } : undefined;
		}

		/** Writes formulas as one step, and tells the application. */
		function commitFormulas(
			list: { key: Key; field: string; formula: string | null }[],
			view?: readonly Key[]
		): FormulaChange | undefined {
			if (!list.length) return;
			const read = () =>
				list.map(({ key, field }) => ({
					key,
					field,
					formula: sheet.kind(key, field) === 'cell' ? sheet.formula(key, field)! : null
				}));
			const before = read();
			const result = sheet.setFormulas(list, view);
			if (!result.ok) return result;
			const after = read();
			const set = (next: ReturnType<typeof read>) => {
				sheet.setFormulas(next);
				link.onChange?.(next);
				repaint();
			};
			link.onChange?.(after);
			basePort.call(host)?.record?.({ undo: () => set(before), redo: () => set(after) });
			repaint();
			return result;
		}
		function commitColumn(field: string, formula: string | null): FormulaChange {
			const before = sheet.columnFormula(field) ?? null;
			const result = sheet.setColumnFormula(field, formula);
			if (!result.ok) return result;
			const after = sheet.columnFormula(field) ?? null;
			const set = (next: string | null) => {
				sheet.setColumnFormula(field, next);
				link.onChange?.([{ field, formula: next }]);
				repaint();
			};
			link.onChange?.([{ field, formula: after }]);
			basePort.call(host)?.record?.({ undo: () => set(before), redo: () => set(after) });
			repaint();
			return result;
		}

		function formulaPort(under: CellPort): CellPort {
			return {
				...under,
				canEdit: (index, column) => under.canEdit(index, column),
				async write(cells) {
					const source = host.source();
					let view: Key[] | undefined;
					const lines = () => (view ??= viewKeys());
					const formulas: { key: Key; field: string; formula: string | null }[] = [];
					const values: typeof cells = [];
					const skipped: { index: number; column: string; message: string }[] = [];
					let same = 0;
					for (const cell of cells) {
						const { index, column, from } = cell;
						const field = fieldOf(columnDef(column));
						if (field === undefined) {
							values.push(cell);
							continue;
						}
						const key = source.key(index);
						const own = sheet.kind(key, field);
						let formula: string | undefined;
						if (from) {
							const other = fieldOf(columnDef(from.column));
							const at = source.key(from.index);
							const kind = other === undefined ? undefined : sheet.kind(at, other);
							// A formula of the column is already in each cell of it.
							if (kind === 'column' && other === field && own === 'column') {
								same++;
								continue;
							}
							if (kind) formula = sheet.copy({ key: at, field: other! }, { key, field }, lines());
						} else if (typeof cell.text === 'string' && /^=./s.test(cell.text)) formula = cell.text;
						if (formula !== undefined) {
							if (!under.canEdit(index, column)) skipped.push({ index, column, message: '' });
							else {
								const bad = sheet.check(key, formula, lines());
								if (bad) skipped.push({ index, column, message: words().reason(bad.message) });
								else formulas.push({ key, field, formula });
							}
							continue;
						}
						if (own === 'column') {
							skipped.push({ index, column, message: words().columnFormula });
							continue;
						}
						if (own === 'cell') {
							// The formula goes only when the value can take its place.
							const why =
								cell.text !== undefined
									? await under.test?.(index, column, cell.text)
									: under.canEdit(index, column)
										? undefined
										: '';
							if (why !== undefined) {
								skipped.push({ index, column, message: why });
								continue;
							}
							formulas.push({ key, field, formula: null });
						}
						values.push(cell);
					}
					let written = undefined as ReturnType<CellPort['write']> | undefined;
					const run = () => {
						commitFormulas(formulas, view);
						if (values.length)
							written = under.write(values.map(({ from: _from, ...cell }) => cell));
					};
					if (under.group) under.group(run);
					else run();
					const result = await written;
					return {
						changed:
							(result?.changed ?? 0) + formulas.filter((f) => f.formula !== null).length + same,
						skipped: [...skipped, ...(result?.skipped ?? [])],
						saved: result?.saved ?? Promise.resolve(true)
					};
				}
			};
		}

		// ───── references ─────
		/** The position of each key in the items: a range goes by their order. */
		let order: Map<Key, number> | undefined;
		let ordered: Key[] = [];
		function positions() {
			if (!order) {
				order = new Map();
				ordered = [];
				const source = host.source();
				for (let i = 0; i < source.length; i++) {
					const key = source.key(i);
					ordered.push(key);
					order.set(key, i);
				}
			}
			return order;
		}
		/** The field and the key of one end of a reference. */
		function resolve(end: ReferenceText, own: Key, view: () => Key[]) {
			if ('field' in end) {
				const row = end.row;
				return { field: end.field, row: row === 'this' ? own : row === 'all' ? row : row.key };
			}
			const field = sheet.columns[end.column];
			const key = view()[end.line];
			return field === undefined || key === undefined ? undefined : { field, row: key };
		}
		/** The references of a text with their colors, and the cells of each color. */
		function spansOf(text: string, own: Key) {
			if (!text.startsWith('=')) return { spans: [], marks: [] as Mark[] };
			let view: Key[] | undefined;
			const lines = () => (view ??= viewKeys());
			const colors = new Map<string, number>();
			const found: Mark[] = [];
			const spans = referenceSpans(text).flatMap((span) => {
				const a = resolve(span.from, own, lines);
				const b = span.to ? resolve(span.to, own, lines) : a;
				if (!a || !b) return [];
				const id = JSON.stringify([a.field, a.row, b.field, b.row]);
				let color = colors.get(id);
				if (color === undefined) {
					color = colors.size % COLORS;
					colors.set(id, color);
					const from = sheet.columns.indexOf(a.field),
						to = sheet.columns.indexOf(b.field);
					if (from >= 0 && to >= 0) {
						const fields = new Set(sheet.columns.slice(Math.min(from, to), Math.max(from, to) + 1));
						let rows: Mark['rows'];
						if (a.row === 'all' || b.row === 'all') rows = 'all';
						else if (a.row === b.row) rows = new Set([a.row]);
						else {
							const at = positions();
							const x = at.get(a.row),
								y = at.get(b.row);
							rows = new Set(
								x === undefined || y === undefined
									? [a.row, b.row]
									: ordered.slice(Math.min(x, y), Math.max(x, y) + 1)
							);
						}
						found[color] = { fields, rows };
					}
				}
				return [{ start: span.start, end: span.end, color }];
			});
			return { spans, marks: found };
		}
		function markCell(cell: Cell, key: Key | undefined, field: string | undefined) {
			let color: number | undefined;
			if (marks.length && key !== undefined && field !== undefined)
				for (let i = 0; i < marks.length; i++)
					if (
						marks[i]?.fields.has(field) &&
						(marks[i].rows === 'all' || (marks[i].rows as Set<Key>).has(key))
					) {
						color = i;
						break;
					}
			if (color === undefined) cell.removeAttribute('data-formula-ref');
			else cell.setAttribute('data-formula-ref', String(color));
		}
		function markAll() {
			for (const row of body().children as unknown as Iterable<HTMLElement & { _p: number }>)
				for (const cell of row.children as unknown as Iterable<Cell>) {
					if (cell._c === undefined || row.classList.contains('hkg-sec')) continue;
					const i = row._p >= 0 && row._p < host.grid.count ? host.at(row._p) : -1;
					const column = host.grid.visibleColumns[cell._c] as ColumnDef<any> | undefined;
					markCell(
						cell,
						i >= 0 && i < host.source().length ? host.source().key(i) : undefined,
						fieldOf(column)
					);
				}
		}
		function mark(text: string) {
			const next = session ? spansOf(text, session.key).marks : [];
			if (!next.length && !marks.length) return;
			marks = next;
			markAll();
		}

		// ───── picking a reference ─────
		/** `true` when a reference fits at the caret. */
		function expects(): boolean {
			if (!session) return false;
			const input = session.input.element();
			const text = input.value;
			const caret = input.selectionStart ?? text.length;
			if (!text.startsWith('=') || caret !== input.selectionEnd) return false;
			if (
				session.pick?.end === caret &&
				text.slice(session.pick.start, caret) === session.pick.text
			)
				return true;
			return /[=(,;+\-*/^&<>:]\s*$/.test(text.slice(0, caret));
		}
		/** The text of the cells from `a` to `b`. */
		function referenceOf(a: Place, b: Place, inside: boolean): string | undefined {
			const columns = host.grid.visibleColumns as readonly ColumnDef<any>[];
			const x = columns.findIndex((c) => c.id === a.column),
				y = columns.findIndex((c) => c.id === b.column);
			const fields: string[] = [];
			for (let k = Math.min(x, y); k <= Math.max(x, y); k++) {
				const field = fieldOf(columns[k]);
				if (field !== undefined) fields.push(field);
			}
			const keys: Key[] = [];
			for (let p = Math.min(a.p, b.p); p <= Math.max(a.p, b.p); p++) {
				const i = host.at(p);
				if (!host.grid.isSectionAt(p) && i < host.source().length) keys.push(host.source().key(i));
			}
			if (!fields.length || !keys.length) return;
			const own = session!.key;
			const one = (field: string, key: Key, short = true) =>
				fieldText(field, short && key === own && !session!.whole ? 'this' : { key });
			if (fields.length === 1 && keys.length === 1) return one(fields[0], keys[0]);
			// A range goes by the order of the items and of the fields of the sheet, not by the view.
			const at = positions();
			const lines = keys.map((key) => at.get(key)!).sort((m, n) => m - n);
			const places = fields.map((f) => sheet.columns.indexOf(f)).sort((m, n) => m - n);
			const together = (list: number[]) => list.every((v, i) => v === list[0] + i);
			if (together(lines) && together(places)) {
				const short = keys.length === 1;
				const first = one(sheet.columns[places[0]], ordered[lines[0]], short);
				const last = one(
					sheet.columns[places[places.length - 1]],
					ordered[lines[lines.length - 1]],
					short
				);
				return `${first}:${last}`;
			}
			if (fields.length * keys.length > 50) return;
			const all = keys.flatMap((key) => fields.map((field) => one(field, key)));
			return all.join(inside ? ',' : '+');
		}
		function pick(anchor: Place, focus: Place) {
			const s = session!;
			const input = s.input.element();
			const value = input.value;
			// A pick right after a pick takes its place.
			const replaces =
				s.pick &&
				input.selectionStart === s.pick.end &&
				value.slice(s.pick.start, s.pick.end) === s.pick.text;
			const start = replaces ? s.pick!.start : (input.selectionStart ?? value.length);
			const end = replaces ? s.pick!.end : (input.selectionEnd ?? start);
			const before = value.slice(0, start);
			const inside = before.split('(').length > before.split(')').length;
			const text = referenceOf(anchor, focus, inside);
			if (text === undefined) return;
			s.pick = { start, end: start + text.length, text, anchor, focus };
			s.input.insert(text, start, end);
		}
		function move(event: KeyboardEvent): boolean {
			if (event.ctrlKey || event.metaKey || event.altKey || !event.key.startsWith('Arrow'))
				return false;
			const s = session!;
			const input = s.input.element();
			// The arrows move the caret inside a text. At its end, or after a pick, they pick cells.
			const picking = s.pick && input.selectionStart === s.pick.end;
			if (!expects() || (!picking && input.selectionStart !== input.value.length)) return false;
			const columns = (host.grid.visibleColumns as readonly ColumnDef<any>[]).filter(
				(c) => fieldOf(c) !== undefined
			);
			const own = host.grid.indexOfKey(s.key);
			const from = s.pick && picking ? s.pick.focus : { p: own, column: s.column };
			let p = from.p,
				k = columns.findIndex((c) => c.id === from.column);
			const rtl = host.geometry.rtl;
			if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
				const step = event.key === 'ArrowUp' ? -1 : 1;
				do p += step;
				while (p >= 0 && p < host.grid.count && host.grid.isSectionAt(p));
				if (p < 0 || p >= host.grid.count) p = from.p;
			} else
				k = Math.max(
					0,
					Math.min(columns.length - 1, k + ((event.key === 'ArrowLeft') !== rtl ? -1 : 1))
				);
			const next = { p, column: columns[k]?.id ?? s.column };
			pick(event.shiftKey && s.pick && picking ? s.pick.anchor : next, next);
			host.grid.scrollToIndex(p);
			event.preventDefault();
			event.stopPropagation();
			if (s.pick) host.grid.announce(words().picked(s.pick.text));
			return true;
		}
		/** `F4`: the row of the reference at the caret moves with a copy, or stays. */
		function toggle(): void {
			const s = session!;
			const input = s.input.element();
			const value = input.value;
			const caret = input.selectionStart ?? value.length;
			const span = referenceSpans(value).find((r) => caret >= r.start && caret <= r.end);
			if (!span) return;
			const change = (end: ReferenceText) => {
				const text = value.slice(end.start, end.end);
				if (!('field' in end)) return text;
				const row = end.row;
				if (row === 'all') return text;
				if (row === 'this') return fieldText(end.field, { key: s.key, fixed: true });
				if (!row.fixed) return fieldText(end.field, { key: row.key, fixed: true });
				return fieldText(end.field, row.key === s.key ? 'this' : { key: row.key });
			};
			const next = span.to ? `${change(span.from)}:${change(span.to)}` : change(span.from);
			s.pick = undefined;
			s.input.insert(next, span.start, span.end);
		}

		// ───── the editor ─────
		const textOf = (key: Key, column: string, field: string) => {
			const formula = sheet.formula(key, field);
			if (formula !== undefined) return formula;
			const i = host.grid.indexOfKey(key);
			if (i < 0) return '';
			const def = columnDef(column);
			const value = host.value(host.at(i), def!);
			return value == null
				? ''
				: value instanceof Date
					? host.text(host.at(i), def!)
					: String(value);
		};
		const fieldProps = (
			initial: string,
			label: string,
			own: () => Key | undefined,
			handlers: Pick<FieldProps, 'onkey' | 'onblur' | 'onfocus'>
		) => ({
			initial,
			label,
			spans: (text: string) => {
				const key = own();
				return key === undefined ? [] : spansOf(text, key).spans;
			},
			onchange: (text: string) => {
				if (session && session.pick) {
					const { start, end, text: pickedText } = session.pick;
					if (text.slice(start, end) !== pickedText) session.pick = undefined;
				}
				mark(text);
				// The formula bar shows the text of the editor of the cell.
				if (session?.where === 'cell') changed();
			},
			...handlers,
			...suggestions(host, sheet, words(), has),
			suggestions: words().suggestions
		});

		function adopt() {
			if (!host.root.isConnected) return void requestAnimationFrame(() => !dead && adopt());
			const root = host.root.getRootNode() as Document | ShadowRoot;
			const view = doc().defaultView as unknown as { CSSStyleSheet: typeof CSSStyleSheet };
			let style = sheets.get(root);
			if (!style) {
				style = new view.CSSStyleSheet();
				style.replaceSync(CSS);
				sheets.set(root, style);
			}
			if (!root.adoptedStyleSheets.includes(style))
				root.adoptedStyleSheets = [...root.adoptedStyleSheets, style];
		}

		const cellAt = (p: number, column: string) => {
			for (const row of body().children)
				if ((row as unknown as { _p: number })._p === p)
					for (const cell of row.children as unknown as Iterable<Cell>)
						if (host.grid.visibleColumns[cell._c]?.id === column) return cell;
		};
		function showBox(cell: Cell, on: boolean) {
			cell.toggleAttribute('data-grid-editing', on);
			cell.parentElement?.toggleAttribute('data-grid-editing-row', on);
		}

		/** Opens the editor in a cell. `typed` is the text that takes the place of the old one. */
		function open(p: number, column: string, typed?: string): boolean {
			if (session) {
				if (session.where === 'cell' && session.column === column && session.index === host.at(p))
					return true;
				void finish();
				if (session) return false;
			}
			const found = editable(p, column);
			if (!found) return false;
			const key = host.source().key(found.index);
			host.grid.focus(p, column);
			const cell = cellAt(p, column);
			if (!cell) return false;
			adopt();
			hideTip();
			const original = textOf(key, column, found.field);
			box = doc().createElement('div');
			box.className = 'hkg-fx';
			box.setAttribute('data-grid-editor', '');
			cell.append(box);
			showBox(cell, true);
			const room = cell.getBoundingClientRect(),
				edge = host.root.getBoundingClientRect();
			// A cell near the end of the grid has no room for a long formula on that side.
			box.toggleAttribute(
				'data-end',
				host.geometry.rtl ? room.right - edge.left < 320 : edge.right - room.left < 320
			);
			component = mount(Field, {
				target: box,
				props: fieldProps(
					typed ?? original,
					words().formulaOf(cellName(column, found.index)),
					() => key,
					{
						onkey,
						onblur
					}
				)
			});
			flushSync();
			const input = component as unknown as Handle;
			session = {
				key,
				column,
				field: found.field,
				where: 'cell',
				input,
				original,
				whole: false,
				index: found.index,
				busy: false
			};
			input.focus();
			// The suggestions and the colors of the text that the key put.
			if (typed !== undefined) input.insert('', typed.length, typed.length);
			else mark(original);
			changed();
			return true;
		}

		function close() {
			const current = session;
			if (!current) return;
			session = undefined;
			dragging?.abort();
			marks = [];
			markAll();
			if (current.where === 'cell' && box) {
				const cell = box.parentElement as Cell | null;
				if (cell) showBox(cell, false);
				const gone = component!;
				const node = box;
				box = component = undefined;
				node.remove();
				void unmount(gone);
			}
			changed();
		}

		/** Saves the text. `false` when it is not a formula or not a value of the cell. */
		async function finish(go?: 'down' | 'up' | 'next' | 'previous' | 'stay'): Promise<boolean> {
			const current = session;
			if (!current || current.busy) return false;
			const text = current.input.value();
			const back = () => {
				if (!go) return;
				const p = host.grid.indexOfKey(current.key);
				if (p < 0) return;
				let column = current.column,
					row = p;
				if (go === 'down') row = Math.min(host.grid.count - 1, p + 1);
				else if (go === 'up') row = Math.max(0, p - 1);
				else if (go === 'next' || go === 'previous') {
					const columns = host.grid.visibleColumns;
					const at = columns.findIndex((c) => c.id === column);
					column = columns[at + (go === 'next' ? 1 : -1)]?.id ?? column;
				}
				host.grid.focus(row, column);
			};
			const done = () => {
				if (current.where === 'cell') close();
				else {
					current.original = current.input.value();
					current.pick = undefined;
					session = undefined;
					marks = [];
					markAll();
					changed();
				}
				back();
			};
			const refuse = (message: string) => {
				current.input.fail(message);
				host.grid.announce(message);
				return false;
			};
			if (text === current.original && !current.whole) return (done(), true);
			const p = host.grid.indexOfKey(current.key);
			if (p < 0) return (close(), false);
			if (current.whole) {
				const result = commitColumn(
					current.field,
					text.startsWith('=') && text.length > 1 ? text : null
				);
				if (!result.ok) return refuse(words().invalid(words().reason(result.message)));
				done();
				return true;
			}
			current.busy = true;
			const index = host.at(p);
			const name = cellName(current.column, index);
			const port = host.editor()!;
			let failure: string | undefined;
			if (text === '' && sheet.kind(current.key, current.field) === 'cell') {
				// No text: the formula goes away, and the value of the item shows again.
				commitFormulas([{ key: current.key, field: current.field, formula: null }]);
				host.grid.announce(words().removed(name));
			} else {
				const result = await port.write([{ index, column: current.column, text }]);
				const skipped = result.skipped[0];
				if (skipped)
					failure = text.startsWith('=')
						? words().invalid(skipped.message)
						: skipped.message || words().columnFormula;
			}
			current.busy = false;
			if (session !== current) return !failure;
			if (failure !== undefined) return refuse(failure);
			done();
			const value = sheet.value(current.key, current.field);
			if (value instanceof FormulaError)
				host.grid.announce(`${name}: ${value.code}. ${words().errors[value.code]}`);
			return true;
		}
		function cancel(back = true) {
			const current = session;
			if (!current) return;
			if (current.where === 'bar') {
				current.input.set(current.original);
				session = undefined;
				marks = [];
				markAll();
				changed();
			} else close();
			if (back) host.grid.focusRow(current.key, current.column);
		}

		function onkey(event: KeyboardEvent) {
			if (!session || event.isComposing || event.keyCode === 229) return;
			const act = () => {
				event.preventDefault();
				event.stopPropagation();
			};
			if (event.key === 'Escape') {
				act();
				cancel();
			} else if (event.key === 'Enter') {
				act();
				void finish(event.shiftKey ? 'up' : 'down');
			} else if (event.key === 'Tab' && session.where === 'cell') {
				act();
				void finish(event.shiftKey ? 'previous' : 'next');
			} else if (event.key === 'F4') {
				act();
				toggle();
			} else move(event);
		}
		/** The focus left the field: a correct text is saved, and a wrong one is lost. */
		function onblur(event: FocusEvent) {
			const current = session;
			if (!current) return;
			const to = event.relatedTarget as Element | null;
			// The buttons of the bar act on the session.
			if (to?.closest('[data-formula-action]')) return;
			setTimeout(async () => {
				if (dead || session !== current || dragging) return;
				if (doc().activeElement === current.input.element()) return;
				const name = cellName(current.column, current.index);
				if (!(await finish()) && session === current) {
					host.grid.announce(words().invalid(name));
					cancel(false);
				}
			});
		}

		// ───── the message of an error ─────
		function hideTip() {
			bubble?.hide();
		}
		function tip(cell: Cell | undefined) {
			const code = cell?.getAttribute('data-formula-error') as keyof GridFormulaMessages['errors'];
			if (!cell || !code || session) return hideTip();
			bubble ??= createBubble(host.root);
			adopt();
			bubble.show(cell, `${code} ${words().errors[code]}`);
		}

		function listen() {
			const root = host.root;
			const on = { signal: ac.signal };
			root.addEventListener('focusin', (e) => (tip(ownCell(e.target as Element)), changed()), on);
			root.addEventListener('focusout', () => setTimeout(() => !dead && tipOfFocus()), on);
			root.addEventListener(
				'pointerover',
				(e) => {
					if (e.pointerType === 'touch') return;
					const cell = ownCell(e.target);
					if (cell?.hasAttribute('data-formula-error')) tip(cell);
					else if (!bubble?.element.contains(e.target as Node)) tipOfFocus();
				},
				on
			);
			root.addEventListener('pointerleave', () => tipOfFocus(), on);
			doc().addEventListener('scroll', () => bubble?.cell && bubble.place(), {
				capture: true,
				passive: true,
				signal: ac.signal
			});
			root.addEventListener(
				'keydown',
				(e) => {
					if (e.key === 'Escape' && bubble?.cell) hideTip();
				},
				on
			);
			// The user writes `=` in the editor of a value: the editor of formulas takes over.
			root.addEventListener(
				'input',
				(e) => {
					const input = e.target as HTMLInputElement;
					const value = input.value;
					if (typeof value !== 'string' || !value.startsWith('=') || box?.contains(input)) return;
					const cell = input.closest('[data-grid-editor]') && ownCell(input);
					if (!cell) return;
					const at = placeOf(cell);
					if (!fieldOf(columnDef(at.column))) return;
					input.dispatchEvent(
						new (doc().defaultView as any).KeyboardEvent('keydown', {
							key: 'Escape',
							bubbles: true
						})
					);
					queueMicrotask(() => !dead && open(at.p, at.column, value));
				},
				{ capture: true, signal: ac.signal }
			);
			root.addEventListener('pointerdown', down, { capture: true, signal: ac.signal });
			// Before the grid: the editor of values must not open on a formula.
			root.addEventListener(
				'dblclick',
				(e) => {
					const cell = ownCell(e.target);
					if (!cell) return;
					if (!box || cell !== box.parentElement) {
						const { p, column } = placeOf(cell);
						const found = editable(p, column);
						if (!found || !sheet.kind(host.source().key(found.index), found.field)) return;
						open(p, column);
					}
					e.stopPropagation();
				},
				{ capture: true, signal: ac.signal }
			);
		}
		const tipOfFocus = () => {
			const active = (host.root.getRootNode() as Document).activeElement;
			const cell = active && host.root.contains(active) ? ownCell(active) : undefined;
			tip(cell);
		};

		/** A press on a cell while a formula waits for a reference picks it. */
		function down(e: PointerEvent) {
			if (!session || e.button !== 0) return;
			const cell = ownCell(e.target);
			if (!cell || box?.contains(e.target as Node) || cell === box?.parentElement) return;
			const at = placeOf(cell);
			if (!fieldOf(columnDef(at.column)) || !expects()) return;
			e.preventDefault();
			e.stopPropagation();
			picked = e.timeStamp;
			pick(at, at);
			dragging?.abort();
			const drag = (dragging = new AbortController());
			const view = doc().defaultView!;
			let last = cell;
			// A finger moves the grid: only a mouse and a pen drag over cells.
			if (e.pointerType !== 'touch')
				view.addEventListener(
					'pointermove',
					(move) => {
						const over = ownCell(doc().elementFromPoint(move.clientX, move.clientY));
						if (!over || over === last || over === box?.parentElement) return;
						last = over;
						const to = placeOf(over);
						if (fieldOf(columnDef(to.column))) pick(at, to);
					},
					{ signal: drag.signal }
				);
			const up = () => {
				drag.abort();
				dragging = undefined;
				if (session?.pick) host.grid.announce(words().picked(session.pick.text));
			};
			view.addEventListener('pointerup', up, { signal: drag.signal });
			view.addEventListener('pointercancel', up, { signal: drag.signal });
		}

		function key(e: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean {
			if (box?.contains(target)) return true;
			if (!cell || target !== cell || !ownCell(target) || e.isComposing) return false;
			const { p, column } = placeOf(cell as Cell);
			const field = fieldOf(columnDef(column));
			if (field === undefined || p < 0) return false;
			const altGraph = e.getModifierState('AltGraph');
			const command = (e.ctrlKey || e.metaKey) && !altGraph;
			const source = host.source();
			const index = host.at(p);
			if (index >= source.length) return false;
			const kind = sheet.kind(source.key(index), field);
			const equals = e.key === '=' && !command;
			if (!kind && !equals) return false;
			if (!editable(p, column)) return false;
			const act = () => {
				e.preventDefault();
				return true;
			};
			if (equals) return (open(p, column, '='), act());
			// The box of a boolean does not change the value of a formula.
			if (e.key === ' ' && !e.shiftKey && !command && boxOf(cell)) {
				host.grid.announce(words().boxFormula);
				return act();
			}
			if ((e.key === 'Enter' && !command && !e.altKey) || e.key === 'F2')
				return (open(p, column), act());
			if ((e.key === 'Delete' || e.key === 'Backspace') && !command) {
				// With cell ranges, their own delete removes the formulas of all the cells.
				if (host.grid.ranges) return false;
				if (kind === 'cell') {
					commitFormulas([{ key: source.key(index), field, formula: null }]);
					host.grid.announce(words().removed(cellName(column, index)));
				} else host.grid.announce(words().columnFormula);
				return act();
			}
			if (e.key.length === 1 && e.key !== ' ' && !command) return (open(p, column, e.key), act());
			return false;
		}

		function repaint() {
			order = undefined;
			host.grid.refresh();
			changed();
		}
		const external = () => !dead && repaint();
		link.listeners.add(external);

		// ───── the formula bar ─────
		function current(): FormulaCell | undefined {
			const active = host.grid.active;
			const at = session
				? { p: host.grid.indexOfKey(session.key), column: session.column }
				: active && !active.header && active.column !== undefined
					? { p: active.row, column: active.column as string }
					: undefined;
			if (!at || at.p < 0 || at.p >= host.grid.count || host.grid.isSectionAt(at.p)) return;
			const def = columnDef(at.column);
			const field = fieldOf(def);
			const index = host.at(at.p);
			if (field === undefined || index >= host.source().length) return;
			const key = host.source().key(index);
			const kind = sheet.kind(key, field);
			const value = kind ? sheet.value(key, field) : undefined;
			return {
				key,
				column: at.column,
				field,
				name: cellName(at.column, index),
				kind,
				text:
					session?.where === 'cell' && box ? session.input.value() : textOf(key, at.column, field),
				editable: !!editable(at.p, at.column),
				error: value instanceof FormulaError ? words().errors[value.code] : undefined
			};
		}

		const api: GridFormulaApi<any, any> = {
			get sheet() {
				return sheet;
			},
			get: (key, column) => {
				const field = fieldOf(columnDef(column));
				return field === undefined ? undefined : sheet.formula(key, field);
			},
			set: (key, column, formula) => {
				const field = fieldOf(columnDef(column));
				if (field === undefined)
					return { ok: false, message: `Unknown field "${column}"`, position: 0, index: 0 };
				return (
					commitFormulas([{ key, field, formula }], viewKeys()) ?? {
						ok: true,
						recalculated: 0
					}
				);
			},
			setColumn: (column, formula) => {
				const field = fieldOf(columnDef(column));
				if (field === undefined)
					return { ok: false, message: `Unknown field "${column}"`, position: 0, index: 0 };
				return commitColumn(field, formula);
			},
			edit: (key, column) => {
				const p = host.grid.indexOfKey(key);
				return p >= 0 && open(p, column);
			},
			get active() {
				subscribe();
				void version;
				return current();
			},
			get editing() {
				subscribe();
				return !!session;
			},
			download: (options) => downloadXlsx(host, sheet, options),
			tools: (kit) =>
				formulaTools(kit, host, sheet, { fieldOf, columnDef, editable, commitFormulas }),
			bar: {
				words,
				props: (initial, label) => ({
					...fieldProps(initial, label, () => current()?.key, {
						onkey,
						onblur,
						onfocus: () => {
							if (session || !barInput) return;
							const now = current();
							if (!now?.editable) return;
							adopt();
							const p = host.grid.indexOfKey(now.key);
							session = {
								key: now.key,
								column: now.column,
								field: now.field,
								where: 'bar',
								input: barInput,
								original: barInput.value(),
								whole: now.kind === 'column',
								index: host.at(p),
								busy: false
							};
							mark(barInput.value());
							changed();
						}
					})
				}),
				attach(input) {
					barInput = input as Handle | undefined;
					if (!input && session?.where === 'bar') cancel(false);
				},
				whole(next) {
					if (session) session.whole = next;
					changed();
				},
				get isWhole() {
					subscribe();
					return session?.where === 'bar' ? session.whole : undefined;
				},
				accept: () => void finish('stay'),
				cancel: () => cancel()
			}
		};

		return {
			source(source) {
				const data = o().data as unknown;
				base = source;
				order = undefined;
				if (Array.isArray(data) && data !== items) {
					items = data;
					sheet.setItems(data);
				}
				if (!listening) {
					listening = true;
					listen();
					adopt();
					queueMicrotask(changed);
				}
				const at = (i: number, field: string) => {
					const key = base.key(i);
					return sheet.kind(key, field) ? { value: sheet.value(key, field) } : undefined;
				};
				return {
					get length() {
						return source.length;
					},
					row: (i) => source.row(i),
					key: (i) => source.key(i),
					value: (i, field) => {
						const found = has(field) ? at(i, field) : undefined;
						return found ? found.value : source.value(i, field);
					}
				};
			},
			columns(columns) {
				// A format of the application gets numbers and dates, never an error.
				return columns.map((column) => {
					const { format } = column;
					if (!format || !fieldOf(column)) return column;
					return {
						...column,
						format: (value: unknown, row: any) =>
							value instanceof FormulaError ? value.code : format.call(column, value, row)
					};
				});
			},
			cell(element, i, _position, column) {
				const cell = element as Cell;
				if (session?.where === 'cell' && box) {
					if (i === session.index && column.id === session.column) {
						if (box.parentElement !== cell) {
							cell.append(box);
							showBox(cell, true);
							session.input.focus();
						}
					} else if (box.parentElement === cell) {
						box.remove();
						showBox(cell, false);
					}
				}
				const source = host.source();
				const field = i < source.length ? fieldOf(column) : undefined;
				const key = field === undefined ? undefined : source.key(i);
				const kind = field === undefined ? undefined : sheet.kind(key!, field);
				const value = kind ? sheet.value(key!, field!) : undefined;
				const code = value instanceof FormulaError ? value.code : undefined;
				const state = `${kind ?? ''} ${code ?? ''}`;
				if ((cell._fx ?? ' ') !== state) {
					cell._fx = state;
					if (kind) cell.setAttribute('data-formula', kind);
					else cell.removeAttribute('data-formula');
					if (code) {
						cell.setAttribute('data-formula-error', code);
						cell.setAttribute('aria-invalid', 'true');
						cell.setAttribute('aria-description', words().errors[code]);
					} else if (cell.hasAttribute('data-formula-error')) {
						cell.removeAttribute('data-formula-error');
						cell.removeAttribute('aria-invalid');
						cell.removeAttribute('aria-description');
					}
				}
				if (marks.length) markCell(cell, key, field);
				else if (cell.hasAttribute('data-formula-ref')) cell.removeAttribute('data-formula-ref');
			},
			keep() {
				return session?.where === 'cell'
					? host.grid.visibleColumns.findIndex((c) => c.id === session!.column)
					: -1;
			},
			key,
			click(e, element, double) {
				const target = e.target as HTMLElement;
				if (box && (box.contains(target) || element === box.parentElement)) return true;
				// The click that ends a pick does nothing more.
				if (picked && e.timeStamp - picked < 1000) {
					picked = 0;
					return true;
				}
				const cell = ownCell(element);
				if (!cell) return false;
				const { p, column } = placeOf(cell);
				const field = fieldOf(columnDef(column));
				const index = host.at(p);
				if (field === undefined || index >= host.source().length) return false;
				if (!sheet.kind(host.source().key(index), field) || !editable(p, column)) return false;
				if (boxOf(cell) === e.target) {
					host.grid.focus(p, column);
					host.grid.announce(words().boxFormula);
					return true;
				}
				if (!double && (e as PointerEvent).pointerType === 'touch') {
					const id = `${index}:${column}`;
					const last = tap;
					tap = { id, time: e.timeStamp };
					if (last?.id === id && e.timeStamp - last.time < 500) return open(p, column);
				}
				return false;
			},
			paint: () => {
				if (session) return;
				changed();
			},
			refresh: () => changed(),
			// The grid puts the members of an add-on on its own api.
			api: { formulas: api },
			destroy() {
				dead = true;
				ac.abort();
				dragging?.abort();
				link.listeners.delete(external);
				bubble?.element.remove();
				if (component) void unmount(component);
				host.editor = basePort;
				session = component = box = undefined;
			}
		};
	};
}
