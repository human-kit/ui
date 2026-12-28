/**
 * Pages of rows. The grid shows the rows of one page, from its items or from a server. A grid without this
 * module does not load this file. `GridPagination` has the controls.
 */
import { createSubscriber } from 'svelte/reactivity';
import type { GridOptions, PluginHooks, PluginHost } from '../core.js';

export { default as GridPagination } from './grid-pagination.svelte';
export type { PaginationMessages } from './messages.js';
export { en as paginationEn, es as paginationEs } from './messages.js';

/** A number of rows, or `'auto'` for the rows that fit in the height of the grid. */
export type PageSize = number | 'auto';

export type GridPaginationApi = {
	/** The first page is 1. */
	readonly page: number;
	readonly pageCount: number;
	/** What the application or the user asked for. */
	readonly pageSize: PageSize;
	/** The rows of all pages. */
	readonly total: number;
	/**
	 * `false` while a server has not told how many rows there are. `total` and `pageCount` then only say
	 * that there can be a page after this one.
	 */
	readonly totalKnown: boolean;
	/** The first and the last row of the page, from 1. */
	readonly from: number;
	readonly to: number;
	readonly locale: string | undefined;
	setPage(page: number): void;
	setPageSize(size: PageSize): void;
};

type Options = {
	page?: number;
	defaultPage?: number;
	onPageChange?: (page: number) => void;
	pageSize?: PageSize;
	defaultPageSize?: PageSize;
	onPageSizeChange?: (size: PageSize) => void;
	/** For pages from a server: the rows of all pages. `items` is then the current page. */
	totalRows?: number;
};

const SIZE = 50;

export function pagination<T>(
	host: PluginHost<T>
): PluginHooks<T, { pagination: GridPaginationApi }> {
	const o = () => host.options() as GridOptions<T> & Options;
	let page = o().page ?? o().defaultPage ?? 1;
	let size: PageSize = o().pageSize ?? o().defaultPageSize ?? SIZE;
	/** The rows of one page as the grid shows them now. */
	let shown = SIZE;
	/** `shown` is a guess: the page is `'auto'`, and the grid did not measure itself. */
	let guess = false;
	let total = 0;
	let known = true;
	let length = 0;
	/** The display list before the page, to find an item. */
	let full: Uint32Array | null = null;
	let ready = false;
	let signature = '';
	let match: unknown;
	let notify: (() => void) | undefined;
	const subscribe = createSubscriber((update) => {
		notify = update;
		return () => (notify = undefined);
	});
	let observer: ResizeObserver | undefined;
	let queued = false;

	const server = () => o().totalRows !== undefined;
	const pages = () => Math.max(1, Math.ceil(total / shown));

	/** The rows that fit, for `'auto'`. */
	function fit(): number {
		const height = o().rowHeight;
		const line = typeof height === 'number' ? height : (o().estimatedRowHeight ?? 32);
		// Before the grid measures itself, its height is not known.
		const view = ready ? host.geometry.height : 0;
		return view > 0 ? Math.max(1, Math.floor(view / line)) : SIZE;
	}

	/** A filter or a sort gives a different list, so the first page shows. */
	function changed(): boolean {
		if (!ready) return false;
		const grid = host.grid as unknown as {
			filtering?: { model: unknown };
			expansion?: { groupBy: unknown };
			sorting?: { descriptors: unknown };
		};
		const next = JSON.stringify([
			grid.filtering?.model,
			(o() as { quickFilter?: string }).quickFilter,
			host.sort(),
			grid.sorting?.descriptors,
			grid.expansion?.groupBy
		]);
		const filter = (o() as { filter?: unknown }).filter;
		const other = signature !== '' && (next !== signature || filter !== match);
		signature = next;
		match = filter;
		return other;
	}

	function go(next: number) {
		page = next;
		o().onPageChange?.(page);
	}

	function shape(view: Uint32Array | null): Uint32Array | null {
		const rows = view ? view.length : host.source().length;
		if (changed() && page !== 1) go(1);
		guess = size === 'auto' && !(ready && host.geometry.height > 0);
		shown = size === 'auto' ? fit() : Math.max(1, size);
		total = o().totalRows ?? rows;
		// A source of server rows has a `total`, `undefined` until the server tells it. The one that the
		// application gave has it: other modules can put a source of their own around it.
		const source: object = o().data;
		known = o().totalRows !== undefined || !('total' in source) || source.total !== undefined;
		full = view;
		// Before a server answers, the total can be 0: the page stays. It stays also while the size is a guess.
		if (total && !guess && page > pages()) go(pages());
		else if (page < 1) go(1);
		const start = (page - 1) * shown;
		const root = host.root;
		root.dataset.gridPageStart = String(start);
		notify?.();
		if (server()) {
			length = rows;
			return view;
		}
		const end = Math.min(rows, start + shown);
		length = Math.max(0, end - start);
		if (view) return view.subarray(start, end);
		const ids = new Uint32Array(length);
		for (let k = 0; k < length; k++) ids[k] = start + k;
		return ids;
	}

	/** Shows a page from its first row. */
	function show() {
		host.root.scrollTop = 0;
		host.reorder();
	}

	function setPage(next: number) {
		const to = Math.min(pages(), Math.max(1, Math.round(next)));
		if (to === page) return;
		go(to);
		show();
	}
	function setPageSize(next: PageSize) {
		if (next === size) return;
		// The first row of the page stays in view.
		const first = (page - 1) * shown;
		size = next;
		o().onPageSizeChange?.(next);
		shown = next === 'auto' ? fit() : Math.max(1, next);
		const to = Math.floor(first / shown) + 1;
		if (to !== page) go(to);
		show();
	}

	/** With `'auto'`, the page follows the height of the grid. */
	function refit() {
		if (size !== 'auto' || queued) return;
		queued = true;
		queueMicrotask(() => {
			queued = false;
			if (size !== 'auto' || (fit() === shown && !guess)) return;
			const first = (page - 1) * shown;
			const to = guess ? page : Math.floor(first / fit()) + 1;
			if (to !== page) go(to);
			host.reorder();
		});
	}

	const api: GridPaginationApi = {
		get page() {
			subscribe();
			return page;
		},
		get pageCount() {
			subscribe();
			return pages();
		},
		get pageSize() {
			subscribe();
			return size;
		},
		get total() {
			subscribe();
			return total;
		},
		get totalKnown() {
			subscribe();
			return known;
		},
		get from() {
			subscribe();
			return total ? (page - 1) * shown + 1 : 0;
		},
		get to() {
			subscribe();
			return Math.min(total, (page - 1) * shown + length);
		},
		get locale() {
			return o().locale;
		},
		setPage,
		setPageSize
	};

	return {
		shape,
		count: () => {
			const start = (page - 1) * shown;
			return [start, 0, 0, Math.max(0, total - start - length)];
		},
		reveal(index) {
			if (server()) return false;
			const at = full ? full.indexOf(index) : index < host.source().length ? index : -1;
			if (at < 0) return false;
			const to = Math.floor(at / shown) + 1;
			if (to === page) return false;
			go(to);
			host.reorder();
			return true;
		},
		chrome() {
			if (observer) return;
			observer = new ResizeObserver(refit);
			// After the grid exists: its methods are not there before.
			queueMicrotask(() => {
				ready = true;
				changed();
				observer!.observe(host.root);
				refit();
			});
		},
		laid: refit,
		update(next) {
			const props = next as Partial<Options>;
			let again = false;
			if (props.pageSize !== undefined && props.pageSize !== size) {
				// The first row of the page stays, as when the user changes the size.
				const first = (page - 1) * shown;
				size = props.pageSize;
				if (props.page === undefined && !server()) {
					const to = Math.floor(first / (size === 'auto' ? fit() : Math.max(1, size))) + 1;
					if (to !== page) go(to);
				}
				again = true;
			}
			if (props.page !== undefined && props.page !== page) {
				page = props.page;
				host.root.scrollTop = 0;
				again = true;
			}
			if ('totalRows' in props) again = true;
			if (again) host.reorder();
			return undefined;
		},
		api: { pagination: api },
		destroy() {
			observer?.disconnect();
		}
	};
}
