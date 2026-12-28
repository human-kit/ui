/**
 * Find: `<Grid {finding}>`. It marks the text that matches in the cells, counts the matches and goes from
 * one to the next. It does not remove rows: for that, use the quick filter.
 */
import type { ColumnDef, GridOptions, PluginHooks, PluginHost } from '../core.js';
import { gridStyles } from '../style-sheets.js';
import { en, es, type GridFindMessages } from './messages.js';
import { FindState } from './state.svelte.js';
import { spansOf } from '../data/col-span.js';
import type { Relations } from '../hierarchy/engine.js';

export type { GridFindMessages } from './messages.js';

/** The state and the methods of the find: `grid.finder`. */
export type GridFindApi = {
	/** The text that it looks for. */
	readonly text: string;
	/** The number of matches. A cell can have more than one. */
	readonly count: number;
	/** The match that shows, from 1. It is 0 without a match. */
	readonly current: number;
	/** `true` while it reads many rows. */
	readonly busy: boolean;
	/** Looks for a text, and tells `onFindTextChange`. An empty text removes the marks. */
	search(text: string): void;
	next(): void;
	previous(): void;
	clear(): void;
};

const RULES = [
	'::highlight(hkg-find){background-color:#ffe36e;color:#000}',
	'::highlight(hkg-find-current){background-color:#ff9a2e;color:#000}',
	':where(.hkg-c[data-found=current]){box-shadow:inset 0 0 0 2px #e07b00}',
	'@media (forced-colors:active){::highlight(hkg-find){background-color:Mark;color:MarkText}::highlight(hkg-find-current){background-color:Highlight;color:HighlightText}:where(.hkg-c[data-found=current]){outline:2px solid Highlight;outline-offset:-2px}}'
];
const adoptStyles = gridStyles(...RULES);

/** The time that one part of a search can take before the page gets the thread again. */
const SLICE = 12;

type Options = {
	findText?: string;
	defaultFindText?: string;
	onFindTextChange?: (text: string) => void;
	findMessages?: Partial<GridFindMessages>;
};

type Found = HTMLElement & { _f?: [index: number, column: string] };
type Marks = { add(range: Range): void; delete(range: Range): boolean };

export function finding<T>(host: PluginHost<T>): PluginHooks<T, { finder: GridFindApi }> {
	type Column = ColumnDef<T>;
	const state = new FindState();
	const o = () => host.options() as GridOptions<T> & Options;
	const words = (): GridFindMessages => {
		const next = o();
		const base = next.locale?.toLowerCase().startsWith('es') ? es : en;
		return { ...base, ...next.findMessages };
	};
	const doc = host.root.ownerDocument;
	const view = doc.defaultView as unknown as {
		CSS?: { highlights?: Map<string, Marks> };
		Highlight?: new () => Marks;
	};
	adoptStyles(host.root);

	let needle = '';
	/** The rows of the view, from before the rows of one page. `null` for all the items in order. */
	let list: Uint32Array | null = null;
	/** The cells with a match: their rows, their columns, and the matches up to each one. */
	let rows: number[] = [];
	let columns: string[] = [];
	let ends: number[] = [];
	let labels = new Map<string, string>();
	let shown = '';
	let run = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let marking = false;
	/** `true` while this module fills the cells again: the values did not change. */
	let filling = false;
	let dead = false;
	const ranges: [Marks, Range][] = [];

	const times = (text: string) => {
		let n = 0;
		const low = text.toLocaleLowerCase();
		for (let at = low.indexOf(needle); at >= 0; at = low.indexOf(needle, at + needle.length)) n++;
		return n;
	};
	const searchable = () => (host.grid.visibleColumns as unknown as Column[]).filter((c) => !c.kind);
	/**
	 * The rows in the order of groups and trees, also the ones in a closed group or node: a match there
	 * opens the way to it. `undefined` for a grid without them.
	 */
	function deep(): number[] | undefined {
		const tree = (host.grid.expansion as { relations?: Relations } | undefined)?.relations;
		if (!tree) return;
		const out: number[] = [],
			left: number[] = [];
		const add = (ids: ArrayLike<number>) => {
			for (let k = ids.length - 1; k >= 0; k--) left.push(ids[k]);
		};
		add(tree.children(-1));
		while (left.length) {
			const i = left.pop()!;
			out.push(i);
			add(tree.children(i));
		}
		return out;
	}

	/** The cell of one match, and its number inside that cell. */
	function match(current: number): [index: number, column: string, nth: number] | undefined {
		if (!current) return;
		let low = 0,
			high = ends.length - 1;
		while (low < high) {
			const middle = (low + high) >> 1;
			if (ends[middle] < current) low = middle + 1;
			else high = middle;
		}
		if (rows[low] === undefined) return;
		return [rows[low], columns[low], current - (ends[low - 1] ?? 0) - 1];
	}

	function group(name: string): Marks | undefined {
		const registry = view.CSS?.highlights;
		if (!registry || !view.Highlight) return;
		let marks = registry.get(name);
		if (!marks) registry.set(name, (marks = new view.Highlight()));
		return marks;
	}
	function unmark() {
		for (const [marks, range] of ranges) marks.delete(range);
		ranges.length = 0;
	}
	function mark() {
		marking = false;
		unmark();
		if (dead) return;
		const at = match(state.current);
		const all = group('hkg-find'),
			one = group('hkg-find-current');
		for (const cell of host.root.querySelectorAll<Found>('.hkg-c[data-found]')) {
			const here = !!at && cell._f?.[0] === at[0] && cell._f[1] === at[1];
			cell.dataset.found = here ? 'current' : '';
			if (!all || !one) continue;
			const walk = doc.createTreeWalker(cell, 4 /* text nodes */);
			let nth = 0;
			for (let node = walk.nextNode(); node; node = walk.nextNode()) {
				const low = (node as Text).data.toLocaleLowerCase();
				for (let i = low.indexOf(needle); i >= 0; i = low.indexOf(needle, i + needle.length)) {
					const range = doc.createRange();
					range.setStart(node, Math.min(i, (node as Text).length));
					range.setEnd(node, Math.min(i + needle.length, (node as Text).length));
					const marks = here && nth++ === at![2] ? one : all;
					marks.add(range);
					ranges.push([marks, range]);
				}
			}
		}
	}
	const later = () => {
		if (marking) return;
		marking = true;
		queueMicrotask(mark);
	};

	function show() {
		const at = match(state.current);
		if (!at) return;
		const [index, column] = at;
		host.grid.scrollToRow(host.source().key(index));
		// The column, without a move of the focus: it can be in the field of the search.
		queueMicrotask(() => {
			for (const cell of host.root.querySelectorAll<Found>('.hkg-c[data-found]'))
				if (cell._f?.[0] === index && cell._f[1] === column) {
					cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
					break;
				}
			mark();
		});
	}
	function go(current: number, tell = true) {
		state.current = current;
		if (!current) return later();
		show();
		if (!tell) return;
		const [, column] = match(current)!;
		host.say(words().at(current, state.count, labels.get(column) ?? column));
	}
	const move = (by: number) => {
		if (state.count) go(((state.current - 1 + by + state.count) % state.count) + 1);
	};

	/** Reads all the rows again. `tell`: the user asked, so the grid says the result and shows a match. */
	function scan(tell: boolean) {
		const mine = ++run;
		clearTimeout(timer);
		const keep = match(state.current);
		const found: number[] = [],
			of: string[] = [],
			sums: number[] = [];
		const cols = searchable();
		labels = new Map(cols.map((c) => [c.id, c.textValue ?? c.header ?? c.id]));
		const order = needle ? (deep() ?? list) : null;
		const length = needle ? (order?.length ?? host.source().length) : 0;
		/** The row with the focus, and the number of cells with a match before it. */
		const active = host.grid.active;
		const from = active.header || active.row >= host.grid.count ? 0 : host.at(active.row);
		let before = 0;
		const shown = host.grid.visibleColumns as ColumnDef<T>[];
		const spanning = shown.some((c) => c.colSpan) ? shown : undefined;
		let p = 0,
			total = 0;
		const step = () => {
			if (mine !== run || dead) return;
			const until = performance.now() + SLICE;
			for (; p < length; p++) {
				if (!(p & 63) && p && performance.now() > until) {
					state.busy = true;
					timer = setTimeout(step);
					return;
				}
				const i = order ? order[p] : p;
				if (i === from) before = found.length;
				const row = spanning && host.source().row(i);
				const spans = row ? spansOf(spanning!, row) : undefined;
				for (const c of cols) {
					// A cell under a `colSpan` does not show.
					if (spans && !spans[spanning!.indexOf(c)]) continue;
					const n = times(host.text(i, c));
					if (!n) continue;
					found.push(i);
					of.push(c.id);
					sums.push((total += n));
				}
			}
			rows = found;
			columns = of;
			ends = sums;
			state.busy = false;
			state.count = total;
			// The match stays where it was. A new search starts at the row with the focus.
			let next = total ? 1 : 0;
			if (total) {
				const same = keep ? found.findIndex((i, k) => i === keep[0] && of[k] === keep[1]) : -1;
				if (same >= 0 && !tell) next = (sums[same - 1] ?? 0) + 1;
				else if (tell) {
					if (before > 0 && before < found.length) next = sums[before - 1] + 1;
				} else next = Math.min(state.current || 1, total);
			}
			if (tell) {
				go(next, false);
				if (needle) host.say(total ? words().matches(total) : words().none);
			} else {
				state.current = next;
				later();
			}
		};
		step();
	}

	function search(text: string, user: boolean) {
		if (text === state.text) return;
		state.text = text;
		needle = text.toLocaleLowerCase();
		shown = searchable()
			.map((c) => c.id)
			.join();
		if (user) o().onFindTextChange?.(text);
		for (const cell of host.root.querySelectorAll<Found>('.hkg-c[data-found]'))
			delete cell.dataset.found;
		filling = true;
		host.grid.refresh();
		filling = false;
		scan(user);
	}

	let queued = false;
	const stale = () => {
		if (!needle || queued || filling) return;
		queued = true;
		queueMicrotask(() => {
			queued = false;
			if (!dead) scan(false);
		});
	};
	const start = () => {
		const first = o().findText ?? o().defaultFindText;
		if (first) queueMicrotask(() => !dead && search(first, false));
	};
	start();

	const api: GridFindApi = {
		get text() {
			return state.text;
		},
		get count() {
			return state.count;
		},
		get current() {
			return state.current;
		},
		get busy() {
			return state.busy;
		},
		search: (text) => search(text, true),
		next: () => move(1),
		previous: () => move(-1),
		clear: () => search('', true)
	};

	return {
		shape(next) {
			list = next;
			stale();
			return next;
		},
		refresh: stale,
		laid() {
			if (!needle) return;
			const now = searchable()
				.map((c) => c.id)
				.join();
			if (now === shown) return later();
			shown = now;
			stale();
		},
		cell(cell: Found, index, _position, column) {
			if (!needle) {
				if (cell.dataset.found !== undefined) delete cell.dataset.found;
				return;
			}
			cell._f = [index, column.id];
			if (!column.kind && times(host.text(index, column))) cell.dataset.found = '';
			else delete cell.dataset.found;
			later();
		},
		key(event) {
			const g = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'g';
			if (!state.count || (event.key !== 'F3' && !g)) return false;
			event.preventDefault();
			move(event.shiftKey ? -1 : 1);
			return true;
		},
		update(changed) {
			const next = changed as Options;
			if ('findText' in next) search(next.findText ?? '', false);
			return undefined;
		},
		api: { finder: api },
		destroy() {
			dead = true;
			clearTimeout(timer);
			unmark();
		}
	};
}
