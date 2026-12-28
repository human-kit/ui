/**
 * How the rows of a module live in the grid: the rows that stay at the top or at the bottom, and the work that
 * only these rows need. A grid without a module of rows does not load this file.
 */
import type { GridKernel, GridRow, RowModel } from '../core.js';
import { Bits } from '../source.js';

/** What this file adds to the grid for the module of rows. */
export type RowHost = {
	/** Makes the list again after a module changed its rows. The items are the same. */
	relayout(): void;
	/** Reads the items again. */
	reload(): void;
	/** The height of one row changed. */
	resize(index: number): void;
	/** Selects or clears items. `only` clears all the other rows. */
	select(indexes: Iterable<number>, on: boolean, only?: boolean): void;
	/** The row at this position holds the focus, for content that is not a cell. */
	hold(position: number): void;
};

export function join<T>(
	kernel: GridKernel<T>,
	rows: RowModel<T>,
	signal: AbortSignal
): Partial<RowModel<T>> {
	const k = kernel as GridKernel<T> & RowHost;
	const { extras, focused, root } = k;
	const port = k.head.parentElement!;
	const stick = root.ownerDocument.createElement('div');
	stick.className = 'hkg-stick';
	stick.setAttribute('role', 'presentation');
	stick.setAttribute('aria-hidden', 'true');
	port.append(stick);

	/** Rows that do not scroll, at the top and at the bottom. */
	let top: GridRow[] = [],
		bottom: GridRow[] = [],
		/** The copies of the group rows that stay at the top. */
		stuck: GridRow[] = [],
		/** The height of the content that stays after a row closed, so that no row moves. */
		floor = 0;
	/** Rows out of the view, with their cells, for a list with two kinds of rows. */
	const spare: GridRow[] = [];
	const { columns, update, paint } = rows;

	const mine = (i: number) => i >= k.source().length;
	const { geometry } = k;
	/** The height of a header row and of a foot row, as in the grid. */
	const line = () => {
		const height = k.options().rowHeight;
		return typeof height === 'number' ? height : 32;
	};
	/** The grid lays out and removes the cells of these rows too. */
	const share = () => extras.splice(0, extras.length, ...top, ...stuck, ...bottom);
	const drop = (list: GridRow[]) => {
		for (const r of list) {
			k.clearRow(r);
			r.remove();
		}
		return [] as GridRow[];
	};

	// ───── the rows that stay ─────
	/** The group rows that stay at the top: copies for the eye and the pointer. */
	function stickyRows(y: number) {
		const want = rows.sticky(y);
		if (stuck.length > want.length) drop(stuck.splice(want.length));
		want.forEach(({ index, position, top }, j) => {
			let r = stuck[j];
			const fresh = !r;
			if (fresh) stick.append((r = stuck[j] = k.mkRow()));
			if (fresh || r._i !== index || r._p !== position) {
				k.putRow(r, position, false);
				k.unobserve(r);
			}
			r.style.height = geometry.size(position) + 'px';
			r.style.transform = `translateY(${top}px)`;
			r.style.zIndex = String(want.length - j);
		});
		share();
	}
	/** The copies are filled again, for new values or a new selection. */
	function stickAgain() {
		for (const r of stuck) r._i = -1;
		stickyRows(root.scrollTop + k.now().shift);
	}
	/** A total at the top or at the bottom. */
	function fixedRows() {
		drop([...top, ...stuck, ...bottom]);
		stuck = [];
		const [above, below] = rows.fixed();
		const make = (parent: HTMLElement, ids: number[]) =>
			ids.map((i, p) => {
				const r = k.mkRow();
				r._x = true;
				r._i = i;
				r._p = p;
				r.style.height = line() + 'px';
				r.setAttribute('data-grid-fixed', '');
				parent.append(r);
				k.syncCells(r, false);
				k.paintState(r);
				rows.row(r, i, -1);
				return r;
			});
		top = make(k.head, above);
		bottom = make(k.foot, below);
		top.forEach((r, j) => r.setAttribute('aria-rowindex', String(j + 2)));
		if (bottom.length) port.append(k.foot);
		k.edges(top.length, bottom.length);
		share();
	}

	// ───── changes of the list ─────
	/** A module changed its rows. The row with the focus stays the same, and no row above it moves. */
	k.relayout = () => {
		const had = k.holds(),
			before = k.now(),
			from = focused.r,
			i = from >= 0 && from < before.count ? k.at(from) : -1,
			y = root.scrollTop + before.shift;
		k.arrange();
		const { view, count, total } = k.now();
		if (i >= 0) {
			const j = rows.near(i),
				p = view ? view.indexOf(j) : j;
			focused.r = p >= 0 ? p : Math.min(from, count - 1);
		}
		floor = y + geometry.height;
		// With no row left in view, the user would see an empty grid: the view goes to the last rows.
		if (floor <= total || y > total - line()) floor = 0;
		k.all(had);
	};
	// The space that a closed group left goes away as the user scrolls back.
	root.addEventListener(
		'scroll',
		() => {
			if (!floor) return;
			const { shift, total } = k.now(),
				need = root.scrollTop + shift + geometry.height;
			if (need < floor) {
				floor = need > total ? need : 0;
				k.sizes();
			}
		},
		{ passive: true, signal }
	);
	k.resize = (i) => {
		const { view, tops, count, shift, base, rows: mounted } = k.now(),
			height = k.options().rowHeight;
		if (!tops || height === 'auto') return;
		const p = view ? view.indexOf(i) : i;
		if (p < 0) return;
		const at = tops.top(p),
			was = tops.top(p + 1) - at,
			d = (rows.height(i) ?? (typeof height === 'number' ? height : 32)) - was;
		if (Math.abs(d) < 0.5) return;
		const above = at + was <= root.scrollTop + shift;
		k.grow(p, d);
		for (const r of mounted)
			if (r._p >= p && r._p < count) {
				r.style.transform = `translateY(${geometry.top(r._p) - base}px)`;
				if (r._p === p) r.style.height = geometry.size(p) + 'px';
			}
		k.sizes();
		// A row above the view that grows does not move the rows that the user sees.
		if (above) root.scrollTop += d;
		k.render();
	};
	k.reload = () => {
		const had = k.holds();
		k.load(k.options().data);
		k.all(had);
	};
	k.select = (list, on, only) => {
		const b = only ? new Bits(k.source().length) : k.now().selected.clone();
		let first = -1;
		for (const i of list)
			if (k.isSelectable(i)) {
				if (on) b.set(i);
				else b.del(i);
				if (first < 0) first = i;
			}
		k.commit(b, first, !only);
	};
	k.hold = (p) => {
		focused.r = p;
		focused.c = Math.max(0, focused.c);
		k.rove();
	};

	return {
		pool: {
			fit: (r, p) => {
				const i = k.at(p);
				return r._x === mine(i) && r._sec === rows.full(i);
			},
			rest: spare
		},
		prepare(r, i, section) {
			const x = mine(i),
				turn = x !== r._x;
			// A recycled row can come with the columns of an earlier time.
			if (!r.parentNode && r._cs.length && !r._sec) {
				r._dirty = true;
				k.syncCells(r, false);
				for (const d of r._cs) k.pos(d);
			}
			r._x = x;
			if (!turn) return;
			if (r._sec) {
				// The one cell of a row of this module is not the one of a section row, and the reverse.
				if (section) {
					k.clearRow(r);
					r._sec = false;
				}
			} else if (!section) for (const d of r._cs) k.putCell(d, d._c, false, x);
		},
		sized() {
			// Below all of the header: its rows, the fixed rows and the ones of other modules.
			stick.style.top = k.geometry.body.style.top;
			stick.style.width = k.head.style.width;
			let at = k.now().count + 2 + top.length;
			for (const r of bottom) r.setAttribute('aria-rowindex', String(at++));
			// The rows can also go away with new data, while the space of a closed group is still there.
			const { shift, total } = k.now();
			// A grid as tall as its rows has nothing to scroll, and the space would hold its height for ever.
			if (k.options().fit || root.scrollTop + shift > total - line()) floor = 0;
			return floor;
		},
		chrome() {
			root.setAttribute('role', 'treegrid');
			fixedRows();
		},
		columns(given) {
			spare.length = 0;
			return columns(given);
		},
		update(changed) {
			const out = update(changed);
			// The rows have indexes of the old list. They go away, and new ones come.
			if (out) {
				stuck = drop(stuck);
				for (const r of spare) k.clearRow(r);
				spare.length = 0;
				share();
			}
			return out;
		},
		paint(y) {
			const x = k.head.style.transform;
			if (stick.style.transform !== x) stick.style.transform = x;
			stickyRows(y);
			paint(y);
		},
		refresh() {
			for (const r of [...top, ...bottom]) {
				k.paintState(r);
				rows.row(r, r._i, -1);
				for (const d of r._cs) k.fillCell(d, r._i, -1);
			}
			stickAgain();
		},
		stick: stickAgain
	};
}
