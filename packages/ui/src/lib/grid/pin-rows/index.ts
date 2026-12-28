/**
 * Rows of data that stay at the top or at the bottom of the grid, such as a row of goals. They are not part
 * of the items: the grid does not sort, filter, select or edit them. A grid without this module does not load
 * this file.
 */
import type {
	CellCtx,
	ColumnDef,
	GridGeometry,
	GridOptions,
	GridRow,
	PluginHooks,
	PluginHost
} from '../core.js';

type Options = { pinnedTopRows?: readonly unknown[]; pinnedBottomRows?: readonly unknown[] };
type Laid = GridGeometry['columns'][number];
type Cell = HTMLElement & {
	_own?: { update(ctx: unknown): void; destroy?(): void } | null;
	_row?: unknown;
	_value?: unknown;
};
type Part = 'top' | 'bottom';

const STYLES =
	':where([data-grid-pinned-row]){font-weight:600}' +
	':where([data-grid-pinned-row=top]:last-of-type>.hkg-c){border-block-end:2px solid color-mix(in srgb,CanvasText 22%,transparent)}' +
	':where([data-grid-pinned-row=bottom]:first-of-type>.hkg-c){border-block-start:2px solid color-mix(in srgb,CanvasText 22%,transparent)}';

export function rowPinning<T>(host: PluginHost<T>): PluginHooks<T, object> {
	const o = () => host.options() as GridOptions<T> & Options;
	let top = (o().pinnedTopRows ?? []) as readonly T[];
	let bottom = (o().pinnedBottomRows ?? []) as readonly T[];
	const made: Record<Part, HTMLElement[]> = { top: [], bottom: [] };
	let style: HTMLStyleElement | undefined;
	let mounted: number[] = [];
	const list = (part: Part) => (part === 'top' ? top : bottom);
	const geometry = () => host.geometry;
	const line = () => {
		const height = o().rowHeight;
		return typeof height === 'number' ? height : 32;
	};

	const valueOf = (row: T, c: ColumnDef<T>) =>
		c.accessor ? c.accessor(row) : (row as Record<string, unknown>)[c.accessorKey ?? c.id];
	function textOf(row: T, c: ColumnDef<T>, value: unknown): string {
		if (c.format) return c.format(value, row);
		if (value == null) return '';
		if (value instanceof Date) return value.toLocaleDateString(o().locale);
		if (typeof value === 'boolean') return o().messages![value ? 'yes' : 'no'];
		return String(value);
	}

	function drop(cell: Cell) {
		cell._own?.destroy?.();
		cell.remove();
	}

	function fill(cell: Cell, row: T, c: Laid, part: Part, k: number) {
		const column = c as unknown as ColumnDef<T>;
		const value = c.kind === 'selection' ? undefined : valueOf(row, column);
		if (cell._row === row && cell._value === value) return;
		cell._row = row;
		cell._value = value;
		if (c.kind === 'selection') return;
		if (!column.cell) return void (cell.textContent = textOf(row, column, value));
		const ctx: CellCtx<T> = {
			row,
			value,
			id: c.id,
			column,
			key: `pinned-${part}-${k}`,
			index: -1,
			selected: false
		};
		if (cell._own) cell._own.update(ctx);
		else cell._own = column.cell(cell, ctx) as Cell['_own'];
	}

	function drawPart(part: Part, box: HTMLElement) {
		const rows = made[part],
			data = list(part),
			{ columns, start, end, width } = geometry(),
			doc = box.ownerDocument,
			height = line();
		while (rows.length > data.length) {
			const row = rows.pop()!;
			for (const cell of [...row.children]) drop(cell as Cell);
			row.remove();
		}
		data.forEach((item, k) => {
			let row = rows[k];
			if (!row) {
				rows.push((row = doc.createElement('div')));
				row.className = 'hkg-r';
				// The grid reads the cells of the rows of its footer. These cells are not of the grid.
				(row as HTMLElement & { _cs: unknown[] })._cs = [];
				row.setAttribute('role', 'row');
				row.setAttribute('data-grid-pinned-row', part);
			}
			if (row.parentElement !== box) box.append(row);
			row.style.height = `${height}px`;
			const cells = new Map(
				[...(row.children as unknown as Cell[])].map((d) => [
					d.getAttribute('data-pinned-cell')!,
					d
				])
			);
			let place = 0;
			for (const n of mounted) {
				const c = columns[n];
				if (!c) continue;
				let cell = cells.get(c.id);
				if (cell) cells.delete(c.id);
				else {
					cell = doc.createElement('div') as Cell;
					cell.setAttribute('role', c.rowHeader ? 'rowheader' : 'gridcell');
					cell.setAttribute('data-pinned-cell', c.id);
					// The grid does not take the focus away when it puts its rows in place again.
					cell.setAttribute('data-grid-keep', '');
					cell.tabIndex = -1;
				}
				const index = place++;
				if (row.children[index] !== cell) row.insertBefore(cell, row.children[index] ?? null);
				cell.className = `hkg-c ${(typeof c.class === 'function' ? c.class(item as never) : c.class) ?? ''}`;
				const side = n < start ? 'left' : n >= columns.length - end ? 'right' : '';
				const at = side === 'left' ? c.edge : side === 'right' ? width - c.edge - c.w : c.x;
				const s = cell.style;
				s.insetInlineStart = `${at}px`;
				s.width = `${c.w}px`;
				s.lineHeight = `${height - 1}px`;
				s.textAlign = c.align === 'right' ? 'end' : c.align === 'center' ? 'center' : '';
				// The last pinned column of each side draws the line, as in the other rows.
				cell.toggleAttribute('data-pin-edge', n === start - 1 || n === columns.length - end);
				if (side) cell.setAttribute('data-pinned', side);
				else {
					cell.removeAttribute('data-pinned');
					s.transform = '';
				}
				cell.setAttribute('aria-colindex', String(n + 1));
				fill(cell, item, c, part, k);
			}
			cells.forEach(drop);
		});
	}

	/** The numbers of the rows, for a screen reader. The grid knows the total after it makes its rows. */
	function count() {
		const row = made.top[0] ?? made.bottom[0];
		if (!row) return;
		const root = row.closest('[data-grid]');
		if (!root) return;
		const first = Number(header?.getAttribute('aria-rowindex') ?? 1);
		const total = Number(root.getAttribute('aria-rowcount'));
		const set = (row: HTMLElement, value: number) => {
			if (row.getAttribute('aria-rowindex') !== String(value))
				row.setAttribute('aria-rowindex', String(value));
		};
		made.top.forEach((row, k) => set(row, first + k + 1));
		made.bottom.forEach((row, k) => set(row, total - made.bottom.length + k + 1));
	}

	/** The columns that the header has on the page: the pinned rows have the same ones. */
	const inHeader = () =>
		Array.from(
			host.root.querySelectorAll<HTMLElement>(
				'[data-grid-header]>.hkg-r:not(.hkg-gr,[data-grid-pinned-row])>[data-column-index]'
			),
			(d) => Number(d.dataset.columnIndex)
		).sort((a, b) => a - b);

	let header: Element | null = null;
	/**
	 * The count and the sum of the column numbers of the header: they tell if a scroll changed the columns.
	 * The first and the last cell are not enough, because pinned columns stay at the two ends.
	 */
	const shape = () => {
		let sum = 0;
		for (let d = header?.firstElementChild; d; d = d.nextElementSibling)
			sum += Number(d.getAttribute('data-column-index'));
		return `${header?.childElementCount} ${sum}`;
	};
	let drawn = '';

	/** After a scroll: new cells only when the columns on the page change. */
	function follow() {
		if (!made.top.length && !made.bottom.length) return;
		if (shape() !== drawn) draw();
		else count();
	}

	function draw() {
		const head = host.root.querySelector<HTMLElement>('[data-grid-header]');
		if (!head) return;
		if (!style) {
			style = head.ownerDocument.createElement('style');
			style.textContent = STYLES;
			host.root.parentElement!.append(style);
		}
		mounted = inHeader();
		header = head.querySelector(':scope>.hkg-r:not(.hkg-gr,[data-grid-pinned-row])');
		drawn = shape();
		drawPart('top', head);
		const foot = host.foot;
		if (bottom.length && !foot.isConnected) head.parentElement!.append(foot);
		drawPart('bottom', foot);
		count();
	}

	/** The cell of a row of the grid for a column, when the focus leaves the pinned rows. */
	const columnOf = (cell: Element) =>
		cell.getAttribute('data-pinned-cell') ?? cell.getAttribute('data-column');
	function focus(part: Part, k: number, column: string): boolean {
		const cell = made[part][k]?.querySelector<HTMLElement>(
			`[data-pinned-cell="${CSS.escape(column)}"]`
		);
		cell?.focus();
		return !!cell;
	}

	return {
		count: () => [0, top.length, bottom.length, 0],
		laid: draw,
		chrome: draw,
		paint: follow,
		key(event, target) {
			if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
			const key = event.key,
				row = target.parentElement as GridRow | null;
			if (!row) return false;
			const part = row.getAttribute('data-grid-pinned-row') as Part | null;
			const column = columnOf(target);
			if (column === null) return false;
			let done = false;
			if (!part) {
				// Into the pinned rows, from the header and from the first and the last row.
				if (target.getAttribute('role') === 'columnheader') {
					done = key === 'ArrowDown' && focus('top', 0, column);
				} else if (row.closest('[data-grid-body]')) {
					if (key === 'ArrowUp' && row._p === 0) done = focus('top', top.length - 1, column);
					else if (key === 'ArrowDown' && row._p === host.grid.count - 1)
						done = focus('bottom', 0, column);
				}
			} else {
				const k = made[part].indexOf(row),
					columns = geometry().columns,
					n = columns.findIndex((c) => c.id === column),
					forward = geometry().rtl ? 'ArrowLeft' : 'ArrowRight';
				const across = (to: number) => {
					const id = columns[to]?.id;
					if (id === undefined || focus(part, k, id)) return;
					// The column is not on the page: the grid goes to it first.
					host.grid.focus(-1, id);
					focus(part, k, id);
				};
				if (key === 'ArrowUp') {
					if (!focus(part, k - 1, column))
						host.grid.focus(part === 'top' ? -1 : host.grid.count - 1, column);
				} else if (key === 'ArrowDown') {
					if (!focus(part, k + 1, column) && part === 'top') host.grid.focus(0, column);
				} else if (key === 'ArrowLeft' || key === 'ArrowRight')
					across(n + (key === forward ? 1 : -1));
				else if (key === 'Home') across(0);
				else if (key === 'End') across(columns.length - 1);
				else if (key !== 'Enter' && key !== ' ') return false;
				// Enter and Space do nothing: a pinned row has no selection and no edit.
				done = true;
			}
			if (done) event.preventDefault();
			return done;
		},
		update(changed) {
			const next = changed as Partial<Options>;
			if (!('pinnedTopRows' in next) && !('pinnedBottomRows' in next)) return undefined;
			if ('pinnedTopRows' in next) top = (next.pinnedTopRows ?? []) as readonly T[];
			if ('pinnedBottomRows' in next) bottom = (next.pinnedBottomRows ?? []) as readonly T[];
			host.relay();
			return undefined;
		},
		api: {},
		destroy() {
			style?.remove();
			for (const rows of [made.top, made.bottom])
				for (const row of rows) for (const cell of [...row.children]) drop(cell as Cell);
		}
	};
}
