/**
 * Cells that cover the rows below them, for a column with `rowSpan`: the rows with the same value, or the
 * ones that your function joins. A grid without this module does not load this file.
 */
import type { ColumnDef, GridGeometry, GridRow, PluginHooks, PluginHost } from '../core.js';

type Spanning = GridGeometry['columns'][number] & {
	rowSpan?: true | ((row: never, previous: never) => boolean);
};
type Cell = HTMLElement & {
	_c: number;
	/** What the cell shows now, and the space above its text. */
	_span?: 'lead' | 'covered';
	_rows?: number;
	_high?: number;
	_pad?: number;
};
type Row = GridRow & { _z?: string };
type Lead = { cell: Cell; column: Spanning; position: number; height: number };

export function rowSpanning<T>(host: PluginHost<T>): PluginHooks<T, object> {
	const geometry = () => host.geometry as GridGeometry & { columns: readonly Spanning[] };
	const ac = new AbortController();
	let listening = false;
	/** The methods of the grid are there. */
	let ready = false;
	/** The lead cells of the last pass, for the parts that change with the scroll. */
	let leads: Lead[] = [];
	/** The rows of the last pass. With the same rows, only the parts of the scroll change. */
	let seen = '';
	/** The last run of each column that the grid read to its end. */
	const runs = new Map<string, { from: number; to: number }>();
	/** The scroll, read before the grid writes its rows, so that the read costs no layout. */
	let x = 0,
		y = 0;
	/** The position of the row of the focused cell, to know which way the focus goes. */
	let last = { position: -1, column: '' };

	/** `true` when the row at `p` is part of the cell of the row before it. */
	function joins(column: Spanning, p: number): boolean {
		const i = host.at(p),
			before = host.at(p - 1);
		if (typeof column.rowSpan === 'function') {
			const source = host.source(),
				row = source.row(i),
				previous = source.row(before);
			if (row === undefined || previous === undefined) return false;
			return column.rowSpan(row as never, previous as never);
		}
		const c = column as unknown as ColumnDef<T>;
		const value = host.value(i, c),
			other = host.value(before, c);
		return value instanceof Date && other instanceof Date
			? value.getTime() === other.getTime()
			: value === other && value !== undefined;
	}

	/** The last row of the run of the row at `p`, also when it is not on the page. */
	function extent(column: Spanning, p: number): number {
		const known = runs.get(column.id);
		if (known && p >= known.from && p <= known.to) return known.to;
		let to = p;
		const count = host.grid.count;
		while (to + 1 < count) {
			if (known && to + 1 === known.from) {
				if (joins(column, to + 1)) to = known.to;
				break;
			}
			if (host.grid.isSectionAt(to + 1) || !joins(column, to + 1)) break;
			to++;
		}
		runs.set(column.id, { from: p, to });
		return to;
	}

	/** Writes only what changes, because this runs in each frame of a scroll. */
	function set(cell: Cell, span: Cell['_span'], rows = 0, height = 0) {
		const was = cell._span;
		if (was !== span) {
			cell._span = span;
			if (was === 'lead') {
				cell.removeAttribute('data-grid-rowspan');
				cell.removeAttribute('aria-rowspan');
				cell.style.height = cell.style.clipPath = cell.style.paddingTop = '';
				cell._rows = cell._high = cell._pad = 0;
			} else if (was === 'covered') cell.removeAttribute('aria-hidden');
			if (span === 'lead') cell.setAttribute('data-grid-rowspan', '');
			// The cell above is over this one, so only a screen reader must not read it.
			else if (span === 'covered') cell.setAttribute('aria-hidden', 'true');
		}
		if (span !== 'lead') return;
		if (cell._rows !== rows) cell.setAttribute('aria-rowspan', String((cell._rows = rows)));
		if (cell._high !== height) cell.style.height = `${(cell._high = height)}px`;
	}

	function mark() {
		if (host.options().rowHeight === 'auto') return;
		const { columns, body } = geometry();
		const spanning: number[] = [];
		for (let n = 0; n < columns.length; n++) if (columns[n].rowSpan) spanning.push(n);
		// The grid keeps its rows in the order in which they show.
		const rows: Row[] = [];
		let key = `${ready}`;
		for (let e = body.firstElementChild; e; e = e.nextElementSibling) {
			const row = e as Row;
			if (row._p === undefined || !row._cs) continue;
			rows.push(row);
			key += `,${row._p}:${row._i}:${row._cs.length}:${(row._cs[0] as Cell | undefined)?._c}`;
		}
		if (key === seen) return place();
		seen = key;
		leads = [];
		const leading = new Set<Row>();
		/** The cells of the span columns of a row, by the place of their column among these. */
		const cellsOf = (row: Row) => {
			const found: (Cell | undefined)[] = [];
			for (const cell of row._cs as unknown as Cell[]) {
				const k = spanning.indexOf(cell._c);
				if (k >= 0 && !row._sec) found[k] = cell;
				else if (cell._span) set(cell, undefined);
			}
			return found;
		};
		const cells = rows.map(cellsOf);
		spanning.forEach((n, k) => {
			const column = columns[n];
			let first = 0;
			for (let j = 1; j <= rows.length; j++) {
				const lead = rows[first],
					row = rows[j];
				const cell = cells[first][k];
				if (cell && row && cells[j][k] && row._p === rows[j - 1]._p + 1 && joins(column, row._p)) {
					set(cells[j][k]!, 'covered');
					continue;
				}
				if (cell) {
					const bottom = rows[j - 1]._p;
					// Before the grid is made, it can only count the rows on the page.
					const to = ready ? extent(column, lead._p) : bottom;
					if (to > lead._p) {
						const end = Math.min(to, bottom);
						const height = geometry().top(end) + geometry().size(end) - geometry().top(lead._p);
						set(cell, 'lead', to - lead._p + 1, height);
						leading.add(lead);
						leads.push({ cell, column, position: lead._p, height });
					} else set(cell, undefined);
				}
				first = j;
			}
		});
		// A cell that covers rows must be above the rows below, and below the header.
		if (body.style.zIndex !== '0') body.style.zIndex = '0';
		for (const row of rows) {
			const z = leading.has(row) ? String(2_000_000_000 - row._p) : '';
			if ((row._z ?? '') !== z) row.style.zIndex = row._z = z;
		}
		place();
	}

	/** The text stays in view, and a cell does not show over the pinned columns. */
	function place() {
		if (!leads.length) return;
		const { columns, start, end, width, rtl } = geometry();
		let lead = 0,
			tail = 0;
		for (let k = 0; k < start; k++) lead += columns[k].w;
		for (let k = columns.length - end; k < columns.length; k++) tail += columns[k].w;
		const line = geometry().size(0);
		for (const { cell, column, position, height } of leads) {
			const hidden = Math.max(0, Math.min(height - line, y - geometry().top(position)));
			if ((cell._pad ?? 0) !== hidden) {
				cell._pad = hidden;
				cell.style.paddingTop = hidden ? `${hidden}px` : '';
			}
			if (cell.hasAttribute('data-pinned')) continue;
			const before = Math.max(0, x + lead - column.x),
				after = Math.max(0, column.x + column.w - (x + width - tail));
			const clip =
				before || after ? `inset(0 ${rtl ? before : after}px 0 ${rtl ? after : before}px)` : '';
			if (cell.style.clipPath !== clip) cell.style.clipPath = clip;
		}
	}

	/** New rows or new values: the grid reads the runs again. */
	function forget() {
		runs.clear();
		seen = '';
	}

	function focused(event: FocusEvent) {
		const cell = (event.target as Element).closest<Cell>('[data-grid-body] .hkg-c');
		if (!cell || cell.closest('[data-grid]') !== host.root) return;
		const row = cell.parentElement as GridRow;
		const column = geometry().columns[cell._c];
		if (!column) return;
		const from = last;
		last = { position: row._p, column: column.id };
		if (cell._span !== 'covered') return;
		// Down from the cell: the focus goes past the rows that it covers. Else it goes to the cell.
		if (from.column === column.id && from.position < row._p) {
			const next = extent(column, row._p) + 1;
			if (next < host.grid.count) return host.grid.focus(next, column.id);
		}
		// The leads are in the order of the rows: the last one above this row is its cell.
		const lead = leads.filter((l) => l.column.id === column.id && l.position < row._p);
		if (lead.length) host.grid.focus(lead[lead.length - 1].position, column.id);
	}

	let style: HTMLStyleElement | undefined;
	function listen() {
		if (listening) return;
		listening = true;
		// The background of the row, so that the lines of the rows below do not cross the cell.
		style = host.root.ownerDocument.createElement('style');
		style.textContent =
			':where([data-grid-rowspan]){background:inherit;border-block-end:1px solid color-mix(in srgb,CanvasText 10%,transparent)}';
		host.root.parentElement!.append(style);
		let frame = 0;
		host.root.addEventListener(
			'scroll',
			() => {
				// Before the listener of the grid, which writes: here a read is free.
				x = Math.abs(host.root.scrollLeft);
				y = host.root.scrollTop;
				frame ||= requestAnimationFrame(() => {
					frame = 0;
					place();
				});
			},
			{ passive: true, capture: true, signal: ac.signal }
		);
		host.root.addEventListener('focusin', focused, { signal: ac.signal });
		if (host.options().rowHeight === 'auto')
			console.warn('[Grid]: `rowSpan` does not work with `rowHeight="auto"`.');
		queueMicrotask(() => {
			ready = true;
			mark();
		});
	}

	return {
		chrome() {
			listen();
		},
		shape(view) {
			forget();
			return view;
		},
		paint: mark,
		refresh() {
			forget();
			mark();
		},
		laid() {
			seen = '';
			mark();
		},
		api: {},
		destroy() {
			ac.abort();
			style?.remove();
		}
	};
}
