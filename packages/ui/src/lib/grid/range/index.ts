/**
 * Cell ranges of the grid: selection, clipboard, fill and totals. An application that does not import
 * `ranges` does not load this module. The logic is in `data/range.ts`. The drawing is a few rectangles on
 * the rows, so a range adds no element to the cells and a scroll has no more work.
 */
import { createSubscriber } from 'svelte/reactivity';
import type {
	CellRange,
	ColumnDef,
	GridRangeApi,
	GridRangeMessages,
	PluginHooks,
	PluginHost,
	RangeChange,
	RangeCopyOptions
} from '../core.js';
import { parseTsv } from '../data/delimited.js';
import {
	areaOf,
	copyRange,
	fillSeries,
	moveCell,
	selectAll,
	selectCell,
	selectedAreas,
	type CellPosition,
	type Direction,
	type Range,
	type RangeSummary
} from '../data/range.js';
import { spansOf } from '../data/col-span.js';
import type { Area } from '../data/types.js';
import { isBlank } from '../data/values.js';
import type { Key, Source } from '../source.js';
import { htmlCells } from './html.js';
import { rangeMessages } from './messages.js';
import { rangeTools } from './tool.js';

export type {
	CellRange,
	CellRef,
	GridRangeApi,
	GridRangeMessages,
	RangeChange,
	RangeCopyOptions
} from '../core.js';
export type { RangeSummary } from '../data/range.js';

type Row = HTMLElement & { _p?: number; _sec?: boolean };
type Cell = HTMLElement & { _c: number };
type Box = HTMLElement & { _style?: string };
type Drag = {
	kind: 'select' | 'extend' | 'fill';
	x: number;
	y: number;
	moved: boolean;
	/** For a fill: the cells that get new values, and the direction. */
	to?: { area: Area; direction: 'up' | 'down' | 'left' | 'right' };
};
type Cell0 = { index: number; column: string };
type Write = Cell0 & { value?: unknown; text?: string; from?: Cell0 };

/** `Highlight` alone is too dim on a dark background. */
const COLOR =
	'var(--hkg-range-color,color-mix(in srgb,var(--hkg-accent,Highlight) 70%,CanvasText))';

const CSS =
	// A drag over the cells selects cells, not text.
	':where(.hkg[data-grid-ranges]) :where(.hkg-body>.hkg-r>.hkg-c){-webkit-user-select:none;user-select:none}' +
	// A range is a few rectangles on the rows, not a style of each cell: a scroll paints no more.
	':where(.hkg-rg){position:absolute;top:0;inset-inline-start:0;z-index:1;box-sizing:border-box;pointer-events:none;border:0 solid ' +
	COLOR +
	';background:color-mix(in srgb,' +
	COLOR +
	' 18%,transparent)}' +
	// The row of an editor shows above its neighbours. The tint goes above it, so that the range has no gap.
	':where(.hkg[data-grid-range-editor]) .hkg-rg{z-index:4}' +
	':where(.hkg-rg[data-top]){border-top-width:1px}' +
	':where(.hkg-rg[data-bottom]){border-bottom-width:1px}' +
	':where(.hkg-rg[data-first]){border-inline-start-width:1px}' +
	':where(.hkg-rg[data-last]){border-inline-end-width:1px}' +
	':where(.hkg-rg[data-preview]){background:none;border-style:dashed}' +
	':where(.hkg-rg[hidden],.hkg-fh[hidden]){display:none}' +
	// The handles do not cover the corner of an editor. A popup of the editor takes the focus out of the
	// grid, so the editor itself tells too.
	':where(.hkg[data-grid-range-editor],.hkg:has([data-grid-editor])) .hkg-fh{visibility:hidden}' +
	':where(.hkg-fh){position:absolute;top:0;inset-inline-start:0;z-index:1;box-sizing:border-box;width:9px;height:9px;background:' +
	COLOR +
	';border:1px solid Canvas;cursor:crosshair;touch-action:none}' +
	':where(.hkg-fh)::after{content:"";position:absolute;inset:-5px}' +
	// The handle that a finger uses to change the size of a range.
	':where(.hkg-fh[data-extend]){border-radius:50%;background:Canvas;border:2px solid ' +
	COLOR +
	';cursor:move}' +
	// The target of a finger is wide and not tall: it must not cover the middle of a cell, where a
	// second tap opens the editor.
	'@media (pointer:coarse){:where(.hkg-fh){width:16px;height:16px}:where(.hkg-fh)::after{inset:-4px -14px}}' +
	'@media (forced-colors:active){:where(.hkg-rg,.hkg-fh){forced-color-adjust:none}.hkg[data-grid-ranges="many"] .hkg-c[aria-selected="true"]{forced-color-adjust:none;background:Highlight;color:HighlightText}}';

const CONTROLS =
	'a[href],button,input,select,textarea,label,summary,[contenteditable],[role=button],[role=switch],[role=checkbox],[role=menuitem]';
const EDITABLE = '[data-grid-editor],input,textarea,select,[contenteditable]';
const ARROWS: Record<string, Direction> = {
	ArrowUp: 'up',
	ArrowDown: 'down',
	ArrowLeft: 'left',
	ArrowRight: 'right'
};

/** The text of the last copy, and its values, so that a paste in a grid gets them exactly. */
let copied:
	| {
			text: string;
			cells: string[][];
			/** The cell of a value, for a paste in the same grid: a formula goes with its cell. */
			root: HTMLElement;
			from: ((line: number, place: number) => Cell0 | undefined) | undefined;
	  }
	| undefined;
const sheets = new WeakMap<Document | ShadowRoot, CSSStyleSheet>();

const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const samePosition = (a: CellPosition, b: CellPosition) => a.row === b.row && a.column === b.column;
const single = (cell: CellPosition): Range => ({ anchor: cell, focus: cell });
const isSingle = (r: Range) => samePosition(r.anchor, r.focus);

/** The text of a value that a parser reads back. */
function rawText(v: unknown): string {
	if (v === null || v === undefined) return '';
	if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
	return String(v);
}

/** Pass it as the `ranges` option of the grid. */
export function ranges<T>(host: PluginHost<T>): PluginHooks<T, { ranges: GridRangeApi<T> }> {
	let list: readonly Range[] = [];
	/** The keys and the ids at the two ends of each range, to see that the rows or the columns moved. */
	let stamps: [Key, string, Key, string][] = [];
	let source: Source<T> | undefined;
	let drag: Drag | undefined;
	/** A press of the pointer sets the range itself. */
	let pointing = false;
	/** The focus moves with the end of a range. */
	let moving = false;
	/** The click that follows a drag does nothing. */
	let dragged = false;
	let touch = false;
	let dead = false;
	let frame = 0;
	let quiet = false;

	const nodes: Box[] = [];
	/** A finger needs a larger handle. */
	let coarse = false;
	let used = 0;
	let handle: HTMLElement | undefined;
	let extender: HTMLElement | undefined;

	/** Changes with each new selection and each new value. */
	let version = 0;
	let summed = -1;
	let summary: RangeSummary | undefined;
	let job = 0;

	let notify: (() => void) | undefined;
	const subscribe = createSubscriber((update) => {
		notify = update;
		return () => (notify = undefined);
	});
	const ac = new AbortController();
	const on = { signal: ac.signal };

	const o = () => host.options();
	const doc = () => host.root.ownerDocument;
	const words = (): GridRangeMessages => ({
		...rangeMessages(o().locale),
		...o().rangeMessages
	});
	const body = () => host.geometry.body;
	const columns = () => host.grid.visibleColumns as ColumnDef<T>[];
	const count = () => host.grid.count;
	const active = () => (host.root.getRootNode() as Document | ShadowRoot).activeElement;
	const rtl = () => host.geometry.rtl;
	const keyAt = (p: number) => host.grid.keyAt(p);
	/** A section, or a row of a module such as a group: a change of cells does not touch it. */
	const isSection = (p: number) =>
		host.grid.isSectionAt(p) || host.at(p) >= (source?.length ?? Infinity);
	const isDataColumn = (k: number) => columns()[k]?.kind !== 'selection';
	/** The first column that is not the one of the row checkboxes. */
	function firstColumn() {
		const all = columns();
		let k = 0;
		while (k < all.length - 1 && all[k].kind === 'selection') k++;
		return k;
	}
	const fit = ({ row, column }: CellPosition): CellPosition => ({
		row: clamp(row, 0, count() - 1),
		column: clamp(column, firstColumn(), columns().length - 1)
	});

	// ───── cells ─────
	/** The cell of this grid that holds the node. A nested grid has cells of its own. */
	function ownCell(node: Element | null | undefined): Cell | undefined {
		const rows = body();
		while (node && node.parentElement?.parentElement !== rows) node = node.parentElement;
		return (node?.classList.contains('hkg-c') ? node : undefined) as Cell | undefined;
	}
	const positionOf = (cell: Cell): CellPosition => ({
		row: (cell.parentElement as Row)._p!,
		column: cell._c
	});
	const isData = (cell: Cell) =>
		!cell.classList.contains('hkg-sec') && columns()[cell._c]?.kind !== 'selection';

	// ───── the selection ─────
	const contains = (row: number, column: number) =>
		list.some((range) => {
			const a = areaOf(range);
			return row >= a.top && row <= a.bottom && column >= a.left && column <= a.right;
		});
	/** The first and the last row of all the ranges: a row outside them needs no more work. */
	let lowRow = 1,
		highRow = 0;
	function bounds() {
		lowRow = Infinity;
		highRow = -Infinity;
		for (const { anchor, focus } of list) {
			lowRow = Math.min(lowRow, anchor.row, focus.row);
			highRow = Math.max(highRow, anchor.row, focus.row);
		}
	}
	function markCell(cell: HTMLElement & { _sel?: boolean }, row: number, column: number) {
		const selected =
			row >= lowRow &&
			row <= highRow &&
			contains(row, column) &&
			columns()[column]?.kind !== 'selection';
		if (selected === (cell._sel ?? false)) return;
		cell._sel = selected;
		if (selected) cell.setAttribute('aria-selected', 'true');
		else cell.removeAttribute('aria-selected');
	}
	function markAll() {
		for (const row of body().children as unknown as Iterable<Row>) {
			if (row._p === undefined || row._sec) continue;
			for (const cell of row.children as unknown as Iterable<Cell>)
				if (cell._c !== undefined) markCell(cell, row._p, cell._c);
		}
	}
	const published = (): CellRange[] =>
		list.map(({ anchor, focus }) => ({
			anchor: { key: keyAt(anchor.row), column: columns()[anchor.column].id },
			focus: { key: keyAt(focus.row), column: columns()[focus.column].id }
		}));
	/** The number of data cells that are selected. */
	function cellCount() {
		let cells = 0;
		const sections = !!o().isSection;
		for (const { top, bottom, left, right } of selectedAreas({ ranges: list })) {
			let rows = bottom - top + 1;
			if (sections) for (let p = top; p <= bottom; p++) if (isSection(p)) rows--;
			let across = 0;
			for (let k = left; k <= right; k++) if (isDataColumn(k)) across++;
			cells += rows * across;
		}
		return cells;
	}
	let saying: ReturnType<typeof setTimeout> | undefined;
	/**
	 * Announces the size of the selection after the paint: the first text with numbers of a page takes some
	 * milliseconds, and a selection that the grid starts with must not add them to its first paint.
	 */
	function say() {
		clearTimeout(saying);
		saying = setTimeout(() => {
			const cells = cellCount();
			if (dead || cells < 2) return;
			const a = list.length === 1 ? areaOf(list[0]) : undefined;
			const rows = a ? a.bottom - a.top + 1 : 0;
			host.grid.announce(words().selected(rows, rows ? cells / rows : 0, cells));
		});
	}
	/** A result: a size that still waits does not replace it. */
	function report(message: string) {
		clearTimeout(saying);
		host.grid.announce(message);
	}
	function tell() {
		notify?.();
		o().onCellSelectionChange?.(published());
	}
	/**
	 * Sets the ranges. `announce` is `false` for a single cell, which the focus already tells. `later` is for a
	 * change during a paint: the application can change the grid in its callback.
	 */
	function set(next: readonly Range[], announce = true, later = false) {
		const clean = count() ? next.map((r) => ({ anchor: fit(r.anchor), focus: fit(r.focus) })) : [];
		if (
			clean.length === list.length &&
			clean.every(
				(r, i) => samePosition(r.anchor, list[i].anchor) && samePosition(r.focus, list[i].focus)
			)
		)
			return;
		list = clean;
		bounds();
		stamps = list.map(({ anchor, focus }) => [
			keyAt(anchor.row),
			columns()[anchor.column].id,
			keyAt(focus.row),
			columns()[focus.column].id
		]);
		version++;
		markAll();
		draw();
		if (later) queueMicrotask(() => !dead && tell());
		else tell();
		if (announce) say();
	}
	/** `true` when a sort, a filter or new columns put different cells at the ends of a range. */
	const moved = () =>
		list.some(({ anchor, focus }, i) => {
			const [rowA, columnA, rowF, columnF] = stamps[i];
			return (
				anchor.row >= count() ||
				focus.row >= count() ||
				columns()[anchor.column]?.id !== columnA ||
				columns()[focus.column]?.id !== columnF ||
				keyAt(anchor.row) !== rowA ||
				keyAt(focus.row) !== rowF
			);
		});

	// ───── drawing ─────
	/** The distance from the start of the content, or from its side for a pinned column. */
	function place(k: number) {
		const { columns: all, start, end, width } = host.geometry;
		const c = all[k];
		return k < start ? c.edge : k >= all.length - end ? width - c.edge - c.w : c.x;
	}
	/** The widths of the pinned columns at the two sides. */
	function pinned(): [number, number] {
		const { columns: all, start, end } = host.geometry;
		const a = start ? all[start - 1] : undefined,
			b = end ? all[all.length - end] : undefined;
		return [a ? a.edge + a.w : 0, b ? b.edge + b.w : 0];
	}
	function nextNode() {
		let node = nodes[used++];
		if (!node) {
			node = doc().createElement('div');
			node.className = 'hkg-rg';
			node.setAttribute('aria-hidden', 'true');
			nodes.push(node);
		}
		// At the start, so that the last row is still the last element.
		if (node.parentNode !== body()) body().prepend(node);
		return node;
	}
	const toggle = (node: Element, name: string, value: boolean) => {
		if (node.hasAttribute(name) !== value) node.toggleAttribute(name, value);
	};
	function rectangle(area: Area, preview: boolean) {
		const g = host.geometry;
		const bottom = Math.min(area.bottom, count() - 1);
		if (area.top > bottom) return;
		const y = g.top(area.top) - g.base,
			height = g.top(bottom) + g.size(bottom) - g.base - y;
		const low = g.start,
			high = g.columns.length - g.end;
		const parts: [number, number, '' | 'left' | 'right'][] = [
			[area.left, Math.min(area.right, low - 1), 'left'],
			[Math.max(area.left, low), Math.min(area.right, high - 1), ''],
			[Math.max(area.left, high), area.right, 'right']
		];
		for (const [from, to, side] of parts) {
			if (from > to) continue;
			const x = place(from),
				width = place(to) + g.columns[to].w - x;
			let clip = '';
			// A range under a pinned column stops at its border.
			if (!side && (g.start || g.end)) {
				const scroll = g.scroll,
					[lx, rx] = pinned(),
					a = Math.max(0, scroll + lx - x),
					b = Math.max(0, x + width - (scroll + g.width - rx));
				if (a || b) clip = rtl() ? `inset(0 ${a}px 0 ${b}px)` : `inset(0 ${b}px 0 ${a}px)`;
			}
			const node = nextNode();
			toggle(node, 'hidden', false);
			toggle(node, 'data-preview', preview);
			toggle(node, 'data-top', true);
			toggle(node, 'data-bottom', true);
			toggle(node, 'data-first', from === area.left);
			toggle(node, 'data-last', to === area.right);
			if (side) {
				if (node.getAttribute('data-pinned') !== side) node.setAttribute('data-pinned', side);
			} else if (node.hasAttribute('data-pinned')) node.removeAttribute('data-pinned');
			const style = `top:${y}px;inset-inline-start:${x}px;width:${width}px;height:${height}px${clip && `;clip-path:${clip}`}`;
			// A scroll draws again: an element gets its style only when it changes.
			if (node._style !== style) node.style.cssText = node._style = style;
		}
	}
	/** Puts a handle on a point of the border of a range, inside the content. */
	function put(node: HTMLElement, column: number, x: number, row: number) {
		const g = host.geometry;
		const size = coarse ? 16 : 9;
		const last = g.columns[g.columns.length - 1];
		const side = column < g.start ? 'left' : column >= g.columns.length - g.end ? 'right' : '';
		const y = g.top(row) + g.size(row) - g.base;
		const left = clamp(x - size / 2, 0, (side ? g.width : last.x + last.w) - size);
		const top = Math.min(y - size / 2, g.top(count() - 1) + g.size(count() - 1) - g.base - size);
		if (side) node.setAttribute('data-pinned', side);
		else node.removeAttribute('data-pinned');
		let hidden = false;
		if (!side && (g.start || g.end)) {
			const scroll = g.scroll,
				[lx, rx] = pinned();
			hidden = x < scroll + lx + 1 || x > scroll + g.width - rx + 1;
		}
		toggle(node, 'hidden', hidden);
		node.style.top = `${top}px`;
		node.style.insetInlineStart = `${left}px`;
	}
	function makeHandle(extend: boolean) {
		const node = doc().createElement('div');
		node.className = 'hkg-fh';
		node.setAttribute('aria-hidden', 'true');
		if (extend) node.setAttribute('data-extend', '');
		return node;
	}
	let checked = '';
	let fillable = false;
	/** `canFill` calls the rules of the application: one time for each range, not for each paint. */
	function fills(area: Area) {
		const now = `${version}:${area.top}:${area.left}:${area.right}`;
		if (now !== checked) {
			checked = now;
			fillable = canFill(area);
		}
		return fillable;
	}
	/** `true` when some cell of the first line of the range can be changed. */
	function canFill(area: Area) {
		const port = host.editor();
		if (!port) return false;
		const all = columns();
		for (let p = area.top; p <= Math.min(area.bottom, area.top + 20); p++) {
			if (isSection(p)) continue;
			for (let k = area.left; k <= area.right; k++)
				if (port.canEdit(host.at(p), all[k].id)) return true;
			return false;
		}
		return false;
	}
	function draw() {
		used = 0;
		const current = list[list.length - 1];
		// One cell alone needs no rectangle: it has the focus.
		const many = list.length > 1 || (!!current && !isSingle(current));
		const state = many ? 'many' : '';
		if (host.root.getAttribute('data-grid-ranges') !== state)
			host.root.setAttribute('data-grid-ranges', state);
		if (many) for (const range of list) rectangle(areaOf(range), false);
		if (drag?.to) rectangle(drag.to.area, true);
		for (let k = used; k < nodes.length; k++) toggle(nodes[k], 'hidden', true);
		const area = current && areaOf(current);
		const fill = !!area && area.bottom < count() && fills(area);
		if (fill) {
			handle ??= makeHandle(false);
			if (handle.parentNode !== body()) body().prepend(handle);
			const end = place(area.right) + host.geometry.columns[area.right].w;
			// With a finger, the corner changes the size, and the fill is at the middle of the line.
			const x = touch ? place(area.left) + (end - place(area.left)) / 2 : end;
			put(handle, area.right, x, area.bottom);
		} else handle?.remove();
		if (area && touch && area.bottom < count()) {
			extender ??= makeHandle(true);
			if (extender.parentNode !== body()) body().prepend(extender);
			put(
				extender,
				area.right,
				place(area.right) + host.geometry.columns[area.right].w,
				area.bottom
			);
		} else extender?.remove();
	}

	// ───── the pointer ─────
	/** The part of the grid where the rows show. */
	function viewport() {
		const root = host.root.getBoundingClientRect();
		const head = host.root.querySelector(':scope>.hkg-space>.hkg-view>.hkg-head')!;
		const top = head.getBoundingClientRect().bottom;
		return { top, bottom: top + host.geometry.height, left: root.left, right: root.right };
	}
	function cellAtPoint(x: number, y: number): CellPosition {
		const g = host.geometry,
			view = viewport(),
			all = g.columns;
		const at = clamp(y, view.top + 1, view.bottom - 1) - g.body.getBoundingClientRect().top;
		const row = clamp(g.rowAt(at + g.base), 0, count() - 1);
		const back = rtl();
		const offset = clamp(
			back ? view.right - host.root.clientLeft - x : x - view.left - host.root.clientLeft,
			0,
			g.width - 1
		);
		const [lx, rx] = pinned();
		let column = 0;
		if (offset < lx) {
			while (column < g.start - 1 && all[column].edge + all[column].w <= offset) column++;
		} else if (offset >= g.width - rx) {
			const side = g.width - offset;
			column = all.length - 1;
			while (column > all.length - g.end && all[column].edge + all[column].w < side) column--;
		} else {
			const content = offset + Math.abs(host.root.scrollLeft);
			let low = g.start,
				high = all.length - g.end - 1;
			while (low < high) {
				const middle = (low + high + 1) >> 1;
				if (all[middle].x <= content) low = middle;
				else high = middle - 1;
			}
			column = low;
		}
		return fit({ row, column });
	}
	/** The cells that a drag of the fill handle changes. */
	function fillTarget(cell: CellPosition): Drag['to'] {
		const a = areaOf(list[list.length - 1]);
		const down = cell.row > a.bottom ? cell.row - a.bottom : 0,
			up = cell.row < a.top ? a.top - cell.row : 0,
			right = cell.column > a.right ? cell.column - a.right : 0,
			left = cell.column < a.left ? a.left - cell.column : 0;
		const rows = down || up,
			across = right || left;
		if (!rows && !across) return undefined;
		if (rows >= across)
			return down
				? { direction: 'down', area: { ...a, top: a.bottom + 1, bottom: cell.row } }
				: { direction: 'up', area: { ...a, top: cell.row, bottom: a.top - 1 } };
		return right
			? { direction: 'right', area: { ...a, left: a.right + 1, right: cell.column } }
			: { direction: 'left', area: { ...a, left: cell.column, right: a.left - 1 } };
	}
	function follow() {
		if (!drag || !list.length || !count()) return;
		const cell = cellAtPoint(drag.x, drag.y);
		if (drag.kind === 'fill') {
			drag.to = fillTarget(cell);
			draw();
			return;
		}
		const current = list[list.length - 1];
		set([...list.slice(0, -1), { anchor: current.anchor, focus: cell }], false);
	}
	/** Scrolls while the pointer is at an edge: faster when it is farther. */
	function autoscroll() {
		frame = 0;
		if (!drag || dead) return;
		follow();
		const view = viewport(),
			[lx, rx] = pinned(),
			back = rtl(),
			zone = 20;
		const speed = (d: number) => (d > 0 ? Math.min(80, Math.ceil(d / 3)) : 0);
		const dy = speed(drag.y - (view.bottom - zone)) - speed(view.top + zone - drag.y);
		const dx =
			speed(drag.x - (view.right - (back ? lx : rx) - zone)) -
			speed(view.left + (back ? rx : lx) + zone - drag.x);
		if (dy) host.root.scrollTop += dy;
		if (dx) host.root.scrollLeft += dx;
		if (dy || dx) frame = requestAnimationFrame(autoscroll);
	}
	let release: AbortController | undefined;
	function startDrag(kind: Drag['kind'], e: PointerEvent) {
		drag = { kind, x: e.clientX, y: e.clientY, moved: false };
		release?.abort();
		release = new AbortController();
		const scope = { capture: true, signal: release.signal };
		const { pointerId, clientX, clientY } = e;
		// A drag must not mark text. `user-select` on the cells is not enough: some browsers then start
		// the selection in the header or in the page around the grid.
		doc().addEventListener('selectstart', (start) => start.preventDefault(), scope);
		doc().addEventListener(
			'pointermove',
			(move) => {
				if (!drag || move.pointerId !== pointerId) return;
				drag.x = move.clientX;
				drag.y = move.clientY;
				// A small move of the hand is still a click.
				if (!drag.moved && Math.hypot(move.clientX - clientX, move.clientY - clientY) < 4) return;
				drag.moved = dragged = true;
				if (!frame) frame = requestAnimationFrame(autoscroll);
			},
			scope
		);
		const end = (up: PointerEvent) => {
			if (up.pointerId !== pointerId) return;
			release?.abort();
			pointing = false;
			cancelAnimationFrame(frame);
			frame = 0;
			const done = drag;
			// A cancel has no position.
			if (done?.moved && up.type === 'pointerup') {
				drag!.x = up.clientX;
				drag!.y = up.clientY;
				follow();
			}
			drag = undefined;
			if (up.type === 'pointercancel' || !done?.moved) return draw();
			if (done.kind === 'fill') {
				const to = fillTarget(cellAtPoint(up.clientX, up.clientY));
				draw();
				if (to) void fillSeriesTo(to);
			} else say();
		};
		doc().addEventListener('pointerup', end, scope);
		doc().addEventListener('pointercancel', end, scope);
	}
	function pointerDown(e: PointerEvent) {
		dragged = false;
		touch = e.pointerType === 'touch';
		const target = e.target as HTMLElement;
		if (target === handle || target === extender) {
			if (e.button !== 0) return;
			// The focus stays on its cell.
			e.preventDefault();
			e.stopPropagation();
			startDrag(target === handle ? 'fill' : 'extend', e);
			return;
		}
		const cell = ownCell(target);
		// Not the cells of a grid inside a cell, and not the editor.
		if (!cell || target.closest('.hkg-c') !== cell || !isData(cell)) return;
		if (target.closest('[data-grid-editor]')) return;
		const control = target.closest(CONTROLS);
		if (control && control !== cell && cell.contains(control)) return;
		const at = positionOf(cell);
		if (e.button === 2) {
			// A context menu on a selected cell keeps the ranges.
			if (!contains(at.row, at.column)) set([single(at)], false);
			// The press also gives the cell the focus, in this same task: that focus keeps them too.
			pointing = true;
			setTimeout(() => (pointing = false));
			return;
		}
		// A finger scrolls. A tap selects in `click`.
		if (e.button !== 0 || touch) return;
		pointing = true;
		const command = e.ctrlKey || e.metaKey;
		set(selectCell({ ranges: list }, at, { shift: e.shiftKey, ctrl: command }).ranges, false);
		if (e.shiftKey || command) say();
		startDrag('select', e);
	}

	// ───── the clipboard ─────
	/** The ranges, or the focused cell when there are none. */
	function chosen(): readonly Range[] {
		if (list.length) return list;
		const cell = ownCell(active());
		return cell && isData(cell) ? [single(positionOf(cell))] : [];
	}
	const lazy = <V>(length: () => number, value: (i: number) => V) =>
		new Proxy([] as V[], {
			get: (_, p) => (p === 'length' ? length() : typeof p === 'string' ? value(+p) : undefined)
		});
	/** Whether the cell of a column in a row is under a `colSpan`, or `undefined` with no `colSpan`. */
	function coveredCells() {
		const all = columns();
		if (!all.some((c) => c.colSpan)) return undefined;
		let at = -1,
			spans: number[] = [];
		return (index: number, column: (typeof all)[number]) => {
			const row = source!.row(index);
			if (row === undefined) return false;
			if (index !== at) spans = spansOf(all, row);
			at = index;
			return spans[all.indexOf(column)] === 0;
		};
	}
	function textOf(selection: readonly Range[], options: RangeCopyOptions): string {
		const src = source!;
		// The column of the row checkboxes has nothing to copy.
		const kept = columns().filter((c) => c.kind !== 'selection');
		const inKept = (k: number) =>
			columns()
				.slice(0, k)
				.filter((c) => c.kind !== 'selection').length;
		// A cell under a `colSpan` shows nothing, so it copies nothing.
		const covered = coveredCells();
		return copyRange(
			// An item is the position of its row in the items: the values come from the grid.
			lazy(
				() => src.length,
				(i) => i
			),
			{
				ranges: selection.map((r) => {
					const a = areaOf(r);
					return {
						anchor: { row: a.top, column: inKept(a.left) },
						focus: { row: a.bottom, column: inKept(a.right + 1) - 1 }
					};
				})
			},
			{
				// Group rows go with their values.
				rows: lazy(count, (p) => {
					const i = host.at(p);
					if (i >= src.length) return host.copies(i) ? i : -1;
					return host.grid.isSectionAt(p) || src.row(i) === undefined ? -1 : i;
				}),
				columns: kept.map((c) => ({
					header: c.textValue ?? c.header ?? c.id,
					value: (i: number) => (covered?.(i, c) ? '' : host.value(i, c)),
					format: (_: unknown, i: number) => (covered?.(i, c) ? '' : host.text(i, c))
				})) as never,
				values: options.values,
				header: options.header,
				escapeFormulas: options.escapeFormulas,
				locale: o().locale
			}
		);
	}
	function copy(options?: RangeCopyOptions): string {
		const selection = chosen();
		if (!selection.length) return '';
		const all = { ...o().copyOptions, ...options };
		const text = textOf(selection, all);
		copied = {
			text,
			cells: parseTsv(textOf(selection, { values: 'raw', escapeFormulas: all.escapeFormulas })),
			root: host.root,
			from: selection.length === 1 && !all.header ? sources(areaOf(selection[0])) : undefined
		};
		return text;
	}
	/** The cells of a copy of one range, by the line and the place in the block. */
	function sources(area: Area) {
		const rows: number[] = [],
			across: string[] = [];
		cellsOf(area, (p, k) => {
			const index = host.at(p),
				column = columns()[k].id;
			if (rows[rows.length - 1] !== index) rows.push(index);
			if (rows.length === 1) across.push(column);
		});
		return (line: number, place: number) =>
			line < rows.length && place < across.length
				? { index: rows[line], column: across[place] }
				: undefined;
	}

	// ───── changes of many cells ─────
	const nothing = (): RangeChange => ({ changed: 0, skipped: [], saved: Promise.resolve(true) });
	/** Writes the cells as one change, and tells what did not go. `outside` cells had no place in the grid. */
	async function write(writes: Write[], outside = 0): Promise<RangeChange> {
		const port = host.editor();
		if (!port) {
			report(words().noEditing);
			return nothing();
		}
		if (!writes.length && !outside) return nothing();
		const result = await port.write(writes);
		version++;
		notify?.();
		const src = source!;
		const skipped = result.skipped.map((s) => ({
			key: src.key(s.index),
			column: s.column,
			index: s.index,
			message: s.message || words().readonly
		}));
		if (!dead) {
			let message = words().changed(result.changed);
			const notes: string[] = [];
			if (skipped.length) {
				const examples = skipped.slice(0, 3).map((s) => {
					const c = columns().find((c) => c.id === s.column);
					return `${c?.textValue ?? c?.header ?? s.column}, ${host.rowName(s.index)}: ${s.message}`;
				});
				notes.push(
					words().skipped(
						skipped.length,
						examples.join('; ') + (skipped.length > examples.length ? '; …' : '')
					)
				);
			}
			if (outside) notes.push(words().outside(outside));
			if (notes.length) {
				const why = notes.join('. ');
				message += `. ${why}`;
				const cell = ownCell(active());
				if (cell) port.notify(cell, why);
			}
			report(message);
		}
		return {
			changed: result.changed,
			skipped: skipped.map(({ key, column, message }) => ({ key, column, message })),
			saved: result.saved
		};
	}
	/** Calls `visit` for each cell of the area that has a row of data and is not a checkbox of rows. */
	function cellsOf(area: Area, visit: (row: number, column: number) => void) {
		const all = columns();
		for (let p = area.top; p <= Math.min(area.bottom, count() - 1); p++) {
			if (isSection(p)) continue;
			for (let k = area.left; k <= Math.min(area.right, all.length - 1); k++)
				if (all[k].kind !== 'selection') visit(p, k);
		}
	}
	function paste(cells: readonly (readonly string[])[]): Promise<RangeChange> {
		const height = cells.length,
			width = Math.max(0, ...cells.map((r) => r.length));
		const selection = chosen();
		if (!height || !width || !selection.length) {
			report(words().nothing);
			return Promise.resolve(nothing());
		}
		// One value goes into each range. A block goes to the active one.
		const one = height === 1 && width === 1;
		const writes: Write[] = [];
		const seen = new Set<string>();
		const written: Range[] = [];
		let outside = 0;
		/** Up to `length` rows of data, or columns of data, from `from` to `to`. */
		const lines = (from: number, to: number, length: number, is: (n: number) => boolean) => {
			const out: number[] = [];
			for (let n = from; n <= to && out.length < length; n++) if (is(n)) out.push(n);
			return out;
		};
		const isDataRow = (p: number) => !isSection(p);
		for (const range of one ? selection : selection.slice(-1)) {
			const a = areaOf(range);
			const lastRow = count() - 1,
				lastColumn = columns().length - 1;
			// Section rows and the column of checkboxes take no line of the block.
			let rows = lines(a.top, Math.min(a.bottom, lastRow), Infinity, isDataRow),
				across = lines(a.left, a.right, Infinity, isDataColumn);
			// A block repeats when the range holds it a whole number of times.
			if (rows.length % height || across.length % width || !rows.length || !across.length) {
				rows = lines(a.top, lastRow, height, isDataRow);
				across = lines(a.left, lastColumn, width, isDataColumn);
				outside += height * width - rows.length * across.length;
			}
			if (!rows.length || !across.length) continue;
			rows.forEach((p, i) =>
				across.forEach((k, j) => {
					const text = cells[i % height][j % width];
					const id = `${p}:${k}`;
					if (text === undefined || seen.has(id)) return;
					seen.add(id);
					const from =
						copied?.cells === cells && copied.root === host.root
							? copied.from?.(i % height, j % width)
							: undefined;
					writes.push({ index: host.at(p), column: columns()[k].id, text, from });
				})
			);
			written.push({
				anchor: { row: rows[0], column: across[0] },
				focus: { row: rows[rows.length - 1], column: across[across.length - 1] }
			});
		}
		if (host.editor()) set(one && list.length ? list : written, false);
		return write(writes, outside);
	}
	function erase(): Promise<RangeChange> {
		const writes: Write[] = [];
		for (const area of selectedAreas({ ranges: chosen() }))
			cellsOf(area, (p, k) =>
				writes.push({ index: host.at(p), column: columns()[k].id, text: '' })
			);
		return write(writes);
	}
	/** A value from one column to a different one: as it is when the types agree, or through its text. */
	function move(value: unknown, index: number, column: ColumnDef<T>): Omit<Write, 'index'> {
		const old = host.value(index, column);
		const same =
			value !== null && value !== undefined && old !== null && old !== undefined
				? typeof value === typeof old && value instanceof Date === old instanceof Date
				: false;
		return same ? { column: column.id, value } : { column: column.id, text: rawText(value) };
	}
	/** `Ctrl`+`D` and `Ctrl`+`R`: the first line of each range goes over the rest of it. */
	function copyLine(direction: 'down' | 'right'): Promise<RangeChange> {
		const writes: Write[] = [];
		const all = columns();
		for (const range of chosen()) {
			const a = areaOf(range);
			if (direction === 'down') {
				// With one row, the values come from the row above it.
				let from = a.top === a.bottom ? a.top - 1 : a.top;
				while (from >= 0 && from <= a.bottom && isSection(from))
					from += a.top === a.bottom ? -1 : 1;
				if (from < 0 || from > a.bottom) continue;
				cellsOf(a, (p, k) => {
					if (p === from) return;
					const source = { index: host.at(from), column: all[k].id };
					const value = host.value(source.index, all[k]);
					writes.push({ index: host.at(p), column: all[k].id, value, from: source });
				});
			} else {
				let from = a.left === a.right ? a.left - 1 : a.left;
				while (from >= 0 && !isDataColumn(from)) from--;
				if (from < 0) continue;
				cellsOf(a, (p, k) => {
					if (k === from) return;
					const index = host.at(p);
					writes.push({
						index,
						...move(host.value(index, all[from]), index, all[k]),
						from: { index, column: all[from].id }
					});
				});
			}
		}
		return write(writes);
	}
	/** The fill handle: the values of the range go on into the new cells. */
	function fillSeriesTo({ area, direction }: NonNullable<Drag['to']>): Promise<RangeChange> {
		const from = areaOf(list[list.length - 1]);
		const all = columns();
		const writes: Write[] = [];
		const reverse = direction === 'up' || direction === 'left';
		/** The data rows from `top` to `bottom`, from the nearest to the range. */
		const rows = (top: number, bottom: number) => {
			const out: number[] = [];
			for (let p = top; p <= Math.min(bottom, count() - 1); p++) if (!isSection(p)) out.push(p);
			return out;
		};
		if (direction === 'up' || direction === 'down') {
			const sources = rows(from.top, from.bottom),
				targets = rows(area.top, area.bottom);
			if (reverse) targets.reverse();
			for (let k = from.left; k <= from.right; k++) {
				if (all[k].kind === 'selection') continue;
				const values = fillSeries(
					sources.map((p) => host.value(host.at(p), all[k])),
					targets.length,
					{ reverse }
				);
				targets.forEach((p, i) => {
					// The cells of the range repeat in their order, as the series does.
					const at = reverse ? sources.length - 1 - (i % sources.length) : i % sources.length;
					if (i < values.length)
						writes.push({
							index: host.at(p),
							column: all[k].id,
							value: values[i],
							from: { index: host.at(sources[at]), column: all[k].id }
						});
				});
			}
		} else {
			const targets: number[] = [];
			for (let k = area.left; k <= area.right; k++) if (isDataColumn(k)) targets.push(k);
			if (reverse) targets.reverse();
			for (const p of rows(from.top, from.bottom)) {
				const index = host.at(p);
				const values: unknown[] = [];
				const kept: string[] = [];
				for (let k = from.left; k <= from.right; k++)
					if (isDataColumn(k)) {
						values.push(host.value(index, all[k]));
						kept.push(all[k].id);
					}
				const series = fillSeries(values, targets.length, { reverse });
				targets.forEach((k, i) => {
					const at = reverse ? kept.length - 1 - (i % kept.length) : i % kept.length;
					if (i < series.length)
						writes.push({
							index,
							...move(series[i], index, all[k]),
							from: { index, column: kept[at] }
						});
				});
			}
		}
		set(
			[
				{
					anchor: {
						row: Math.min(from.top, area.top),
						column: Math.min(from.left, area.left)
					},
					focus: {
						row: Math.max(from.bottom, area.bottom),
						column: Math.max(from.right, area.right)
					}
				}
			],
			false
		);
		return write(writes);
	}
	/** A double click on the handle fills down to the end of the data in the column beside the range. */
	function fillToEnd() {
		if (!list.length) return;
		const a = areaOf(list[list.length - 1]);
		const all = columns();
		const beside = a.left - 1 >= firstColumn() ? a.left - 1 : a.right + 1;
		if (beside >= all.length) return;
		let end = a.bottom;
		while (end + 1 < count() && !isSection(end + 1)) {
			const index = host.at(end + 1);
			if (source!.row(index) === undefined || isBlank(host.value(index, all[beside]))) break;
			end++;
		}
		if (end > a.bottom)
			void fillSeriesTo({ direction: 'down', area: { ...a, top: a.bottom + 1, bottom: end } });
	}

	// ───── totals ─────
	function summarize(): RangeSummary | undefined {
		if (summed === version) return summary;
		summed = version;
		const mine = ++job;
		if (!list.length) return (summary = undefined);
		const areas = selectedAreas({ ranges: list });
		const all = columns();
		let cells = 0,
			filled = 0,
			numbers = 0,
			sum = 0,
			min = Infinity,
			max = -Infinity;
		let size = 0;
		for (const a of areas) size += (a.bottom - a.top + 1) * (a.right - a.left + 1);
		const covered = coveredCells();
		function* read() {
			for (const { top, bottom, left, right } of areas)
				for (let p = top; p <= Math.min(bottom, count() - 1); p++) {
					if (isSection(p)) continue;
					const index = host.at(p);
					if (source!.row(index) === undefined) continue;
					for (let k = left; k <= right; k++) {
						if (all[k].kind === 'selection' || covered?.(index, all[k])) continue;
						cells++;
						let v = host.value(index, all[k]);
						if (typeof v === 'bigint') v = Number(v);
						if (typeof v === 'number') {
							if (v !== v) continue;
							filled++;
							numbers++;
							sum += v;
							if (v < min) min = v;
							if (v > max) max = v;
						} else if (!isBlank(v)) filled++;
					}
					if (cells % 500 < right - left + 1) yield;
				}
		}
		const result = (): RangeSummary => ({
			count: filled,
			numbers,
			sum,
			avg: numbers ? sum / numbers : null,
			min: numbers ? min : null,
			max: numbers ? max : null
		});
		const steps = read();
		if (size <= 20_000) {
			while (!steps.next().done);
			return (summary = result());
		}
		// A large selection is read in parts, so that each frame stays free.
		const slice = () => {
			if (mine !== job || dead) return;
			const until = performance.now() + 6;
			while (performance.now() < until)
				if (steps.next().done) {
					summary = result();
					notify?.();
					return;
				}
			setTimeout(slice);
		};
		setTimeout(slice);
		return summary;
	}

	// ───── the keyboard ─────
	function column(k: number, how: 'one' | 'add' | 'extend') {
		if (!count()) return;
		const last = count() - 1;
		const current = list[list.length - 1];
		const whole = (from: number, to = from): Range => ({
			anchor: { row: 0, column: from },
			focus: { row: last, column: to }
		});
		if (how === 'extend') return set([whole(current?.anchor.column ?? k, k)]);
		if (how === 'one') return set([whole(k)]);
		const at = list.findIndex((r) => {
			const a = areaOf(r);
			return a.top === 0 && a.bottom === last && a.left === k && a.right === k;
		});
		// A cell that only has the focus is not a range that the user made.
		const base = list.length === 1 && isSingle(list[0]) ? [] : list;
		set(at < 0 ? [...base, whole(k)] : list.filter((_, i) => i !== at));
	}
	function extend(at: CellPosition, direction: Direction, jump: boolean, step = 1) {
		const current = list[list.length - 1];
		const base =
			current && (samePosition(current.focus, at) || samePosition(current.anchor, at))
				? list
				: [single(at)];
		const all = columns();
		const next = moveCell(
			{ ranges: base },
			direction,
			{ rows: count(), columns: all.length },
			{
				extend: true,
				jump,
				step,
				isEmpty: (p, k) =>
					!isSection(p) && (all[k].kind === 'selection' || isBlank(host.value(host.at(p), all[k])))
			}
		).ranges;
		const end = fit(next[next.length - 1].focus);
		set(next);
		// The focus goes with the end of the range, so that it stays on the screen.
		moving = true;
		host.grid.focus(end.row, all[end.column].id);
		moving = false;
	}
	function key(e: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null): boolean {
		if (e.isComposing || target.closest('[data-grid-editor]') || !cell) return false;
		const command = (e.ctrlKey || e.metaKey) && !e.getModifierState('AltGraph');
		const act = () => {
			e.preventDefault();
			return true;
		};
		const header = cell.parentElement?.parentElement?.classList.contains('hkg-head');
		if (header) {
			const k = (cell as Cell)._c;
			if (!command || columns()[k]?.kind === 'selection') return false;
			if (e.key === ' ') column(k, 'one');
			// Without this, the browser selects the text of the page.
			else if (!e.altKey && e.key.toLowerCase() === 'a')
				set(selectAll({ rows: count(), columns: columns().length }).ranges);
			else return false;
			return act();
		}
		if (target !== cell || ownCell(cell) !== cell || !isData(cell as Cell)) return false;
		const at = positionOf(cell as Cell);
		const current = list[list.length - 1];
		const many = list.length > 1 || (!!current && !isSingle(current));
		const letter = e.key.toLowerCase();
		let direction = ARROWS[e.key];
		if (direction && (direction === 'left' || direction === 'right') && rtl())
			direction = direction === 'left' ? 'right' : 'left';
		if (direction) {
			if (e.altKey) return false;
			if (e.shiftKey) {
				extend(at, direction, command);
				return act();
			}
			// A move drops the ranges, also at the edge, where the focus does not move.
			if (many) set([single(at)], false);
			return false;
		}
		if (e.shiftKey && (e.key === 'PageUp' || e.key === 'PageDown')) {
			const step = Math.max(1, Math.floor(host.geometry.height / host.geometry.size(at.row)) - 1);
			extend(at, e.key === 'PageUp' ? 'up' : 'down', false, step);
			return act();
		}
		if (e.shiftKey && (e.key === 'Home' || e.key === 'End')) {
			const back = e.key === 'Home';
			// With `Ctrl`, to the first or the last cell of the grid.
			if (command) {
				const corner = fit({
					row: back ? 0 : count() - 1,
					column: back ? 0 : columns().length - 1
				});
				set([{ anchor: current?.anchor ?? at, focus: corner }]);
				moving = true;
				host.grid.focus(corner.row, columns()[corner.column].id);
				moving = false;
			} else extend(at, back ? 'left' : 'right', false, columns().length);
			return act();
		}
		if (command && !e.altKey && letter === 'a') {
			set(selectAll({ rows: count(), columns: columns().length }).ranges);
			return act();
		}
		if (command && e.key === ' ') {
			const a = current && areaOf(current);
			const inside = !!a && contains(at.row, at.column);
			const from = inside ? a!.left : at.column;
			const to = inside ? a!.right : at.column;
			set([{ anchor: { row: 0, column: from }, focus: { row: count() - 1, column: to } }]);
			return act();
		}
		if (e.key === 'Escape') {
			if (!many) return false;
			set([single(at)], false);
			return act();
		}
		if ((e.key === 'Delete' || e.key === 'Backspace') && !command && host.editor()) {
			void erase();
			return act();
		}
		if (
			command &&
			!e.altKey &&
			!e.shiftKey &&
			(letter === 'd' || letter === 'r') &&
			host.editor()
		) {
			void copyLine(letter === 'd' ? 'down' : 'right');
			return act();
		}
		return false;
	}

	// ───── events ─────
	/** `true` when the copy and the paste of the page are for the cells of this grid. */
	function owns(e: ClipboardEvent) {
		if (e.defaultPrevented) return false;
		const focused = active();
		// A grid inside a detail has its own cells.
		return !!focused && focused.closest('.hkg') === host.root && !focused.closest(EDITABLE);
	}
	function listen() {
		const root = host.root;
		coarse = !!doc().defaultView?.matchMedia('(pointer:coarse)').matches;
		root.setAttribute('data-grid-ranges', '');
		root.addEventListener('pointerdown', pointerDown, on);
		// A drag over cells is not a drag of text that the page had selected.
		root.addEventListener('dragstart', (e) => drag && e.preventDefault(), on);
		const inEditor = (node: EventTarget | null) =>
			root.toggleAttribute(
				'data-grid-range-editor',
				!!(node as Element | null)?.closest?.('[data-grid-editor]')
			);
		root.addEventListener('focusout', (e) => inEditor(e.relatedTarget), on);
		root.addEventListener(
			'focusin',
			(e) => {
				inEditor(e.target);
				if (pointing || moving) return;
				// The focus that comes back to the grid keeps the ranges, as after a button of a toolbar.
				const from = e.relatedTarget as Node | null;
				if (!from || !root.contains(from)) return;
				const target = e.target as Element;
				const cell = ownCell(target);
				if (!cell || cell !== target || !isData(cell)) return;
				const at = positionOf(cell);
				const current = list[list.length - 1];
				if (current && (samePosition(current.focus, at) || samePosition(current.anchor, at)))
					return;
				set([single(at)], false);
			},
			on
		);
		root.addEventListener(
			'dblclick',
			(e) => {
				if (e.target === handle) fillToEnd();
			},
			on
		);
		doc().addEventListener(
			'copy',
			(e) => {
				if (!owns(e) || !chosen().length) return;
				e.clipboardData!.setData('text/plain', copy());
				e.preventDefault();
				report(words().copied(list.length ? cellCount() : 1));
			},
			on
		);
		doc().addEventListener(
			'cut',
			(e) => {
				if (!owns(e) || !chosen().length) return;
				e.clipboardData!.setData('text/plain', copy());
				e.preventDefault();
				const cells = list.length ? cellCount() : 1;
				if (!host.editor()) return report(words().copied(cells));
				void erase().then((result) => {
					if (!result.skipped.length && !dead) report(words().cut(result.changed));
				});
			},
			on
		);
		doc().addEventListener(
			'paste',
			(e) => {
				if (!owns(e) || !chosen().length) return;
				e.preventDefault();
				const data = e.clipboardData!;
				const text = data.getData('text/plain');
				const cells =
					copied && text === copied.text
						? copied.cells
						: text
							? parseTsv(text)
							: htmlCells(data.getData('text/html'));
				void paste(cells);
			},
			on
		);
	}
	function adopt() {
		if (!host.root.isConnected) return void requestAnimationFrame(() => !dead && adopt());
		const root = host.root.getRootNode() as Document | ShadowRoot;
		const view = doc().defaultView as unknown as { CSSStyleSheet: typeof CSSStyleSheet };
		let sheet = sheets.get(root);
		if (!sheet) {
			sheet = new view.CSSStyleSheet();
			sheet.replaceSync(CSS);
			sheets.set(root, sheet);
		}
		if (!root.adoptedStyleSheets.includes(sheet))
			root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
	}

	const api: GridRangeApi<T> = {
		get selected() {
			subscribe();
			return published();
		},
		select(next) {
			const all = columns();
			const position = (ref: CellRange['anchor']): CellPosition => ({
				row: host.grid.indexOfKey(ref.key),
				column: all.findIndex((c) => c.id === ref.column)
			});
			set(
				next
					.map((r) => ({ anchor: position(r.anchor), focus: position(r.focus) }))
					.filter((r) => [r.anchor, r.focus].every((cell) => cell.row >= 0 && cell.column >= 0))
			);
		},
		selectAll: () => set(selectAll({ rows: count(), columns: columns().length }).ranges),
		clear: () => set([]),
		get summary() {
			subscribe();
			return summarize();
		},
		read(limit = Infinity) {
			const rows = new Map<number, Partial<Record<string, unknown>>>();
			for (const area of selectedAreas({ ranges: list }))
				cellsOf(area, (p, k) => {
					let values = rows.get(p);
					if (!values) {
						if (rows.size >= limit) return;
						rows.set(p, (values = {}));
					}
					values[columns()[k].id] = host.value(host.at(p), columns()[k]);
				});
			return [...rows]
				.sort((a, b) => a[0] - b[0])
				.map(([p, values]) => ({ key: keyAt(p), values: values as never }));
		},
		copy,
		paste: (text) => paste(copied && text === copied.text ? copied.cells : parseTsv(text)),
		erase,
		fill: copyLine,
		tools(kit) {
			rangeTools(kit, api as GridRangeApi);
		}
	};

	return {
		source(next) {
			if (!source) {
				adopt();
				listen();
			} else {
				// New items: the totals are old.
				version++;
				queueMicrotask(() => !dead && notify?.());
			}
			source = next;
			return next;
		},
		cell(cell, _index, position) {
			markCell(cell, position, (cell as Cell)._c);
		},
		paint() {
			if (!list.length) return;
			if (moved()) {
				// The focused cell stays selected.
				const cell = ownCell(active());
				set(cell && isData(cell) ? [single(positionOf(cell))] : [], false, true);
				return;
			}
			draw();
		},
		refresh() {
			if (!list.length || quiet) return;
			// One new read of the totals for all the changes of a turn.
			quiet = true;
			queueMicrotask(() => {
				quiet = false;
				if (dead) return;
				version++;
				notify?.();
				draw();
			});
		},
		key,
		click(e, element, double) {
			const cell = element as Cell;
			const target = e.target as HTMLElement;
			const rows = cell.parentElement?.parentElement;
			if (rows?.classList.contains('hkg-head')) {
				const c = columns()[cell._c];
				if (double || !c || c.kind === 'selection' || !count()) return false;
				if (target.closest('.hkg-rs,.hkg-cb')) return false;
				const control = target.closest(CONTROLS);
				const sort = !!target.closest('.hkg-st');
				if (control && control !== cell && cell.contains(control) && !sort) return false;
				const command = e.ctrlKey || e.metaKey;
				// A key on the button also makes a click: the key did the selection.
				if (command && e.detail === 0) return true;
				// A plain click on a header that sorts keeps the sort.
				if (!command && !e.shiftKey && sort) return false;
				column(cell._c, e.shiftKey ? 'extend' : command ? 'add' : 'one');
				host.grid.focus(-1, c.id);
				return true;
			}
			if (rows !== body()) return false;
			if (dragged) {
				dragged = false;
				return true;
			}
			if (!isData(cell)) return false;
			if (double) return false;
			if (e.shiftKey || e.ctrlKey || e.metaKey) return true;
			if (touch) {
				set([single(positionOf(cell))], false);
				draw();
			}
			return false;
		},
		api: { ranges: api },
		destroy() {
			dead = true;
			clearTimeout(saying);
			ac.abort();
			release?.abort();
			cancelAnimationFrame(frame);
		}
	};
}
