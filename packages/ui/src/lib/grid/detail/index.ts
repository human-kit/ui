/** Master and detail: `<Grid {detail}>` with the snippet `rowDetail`. */
import type { DetailCtx, PluginHooks, PluginHost, Renderer, GridDetailApi } from '../core.js';
import { engineOf, type Details, type Engine } from '../hierarchy/engine.js';
import type { RowHost } from '../hierarchy/join.js';
import type { Key } from '../source.js';

export type { DetailCtx, GridDetailApi, GridHierarchyMessages } from '../core.js';

/** The height of a detail before the grid can measure it. */
const ESTIMATE = 200;

type Entry<T> = {
	element: HTMLElement;
	row: T;
	/** The index of the row of the detail in the list. */
	index: number;
	item: number;
	renderer?: { update?(ctx: DetailCtx<T>): void; destroy?(): void };
	by: Renderer<DetailCtx<T>>;
};

function details<T>(host: PluginHost<T>, engine: Engine<T>): Details {
	const o = () => host.options();
	let open: Set<Key> | undefined;
	const keys = () => (open ??= new Set(o().detailKeys));
	const heights = new Map<Key, number>();
	const entries = new Map<Key, Entry<T>>();
	let observer: ResizeObserver | undefined;
	const measured = new WeakMap<Element, Key>();

	function observe(element: HTMLElement, key: Key) {
		if (o().detailHeight !== undefined || typeof ResizeObserver === 'undefined') return;
		observer ??= new ResizeObserver((list) => {
			for (const { target } of list) {
				const key = measured.get(target)!;
				const entry = entries.get(key);
				if (!entry || !target.isConnected) continue;
				const height = Math.ceil((target as HTMLElement).offsetHeight);
				if (!height || Math.abs((heights.get(key) ?? ESTIMATE) - height) < 1) continue;
				heights.set(key, height);
				(host as typeof host & RowHost).resize(entry.index);
			}
		});
		measured.set(element, key);
		observer.observe(element);
	}
	function drop(key: Key) {
		const entry = entries.get(key);
		if (!entry) return;
		observer?.unobserve(entry.element);
		entry.renderer?.destroy?.();
		entry.element.remove();
		entries.delete(key);
	}
	const context = (row: T, key: Key): DetailCtx<T> => ({
		row,
		key,
		close: () => {
			const i = entries.get(key)?.item;
			if (i === undefined) return;
			engine.setDetail(i, false);
			const active = host.grid.active;
			if (!active.header) host.grid.focus(active.row, active.column);
		}
	});

	return {
		get size() {
			return keys().size;
		},
		has(i) {
			const row = host.source().row(i);
			return row !== undefined && !!o().rowDetail && (o().hasDetail?.(row) ?? true);
		},
		isOpen: (i) => keys().has(host.source().key(i)),
		set(i, on) {
			const key = host.source().key(i);
			if (on) keys().add(key);
			else keys().delete(key);
			// A detail that opens with the focus inside it closes: the focus goes to its row.
			const element = entries.get(key)?.element;
			if (!on && element?.contains(element.ownerDocument.activeElement)) {
				const active = host.grid.active;
				if (!active.header) host.grid.focus(active.row - 1, active.column);
			}
		},
		keys: () => [...keys()],
		replace(next) {
			open = new Set(next);
		},
		load() {},
		height(i) {
			return o().detailHeight ?? heights.get(host.source().key(i)) ?? ESTIMATE;
		},
		fill(cell, i, at) {
			const key = host.source().key(i),
				row = host.source().row(i) as T,
				render = o().rowDetail!;
			let entry = entries.get(key);
			if (entry && entry.by !== render) {
				drop(key);
				entry = undefined;
			}
			const made = !entry;
			if (!entry) {
				const element = cell.ownerDocument.createElement('div');
				element.className = 'hkg-detail-content';
				entry = { element, row, index: at, item: i, by: render };
				entries.set(key, entry);
			}
			entry.index = at;
			entry.item = i;
			if (cell.firstChild !== entry.element) cell.replaceChildren(entry.element);
			cell.setAttribute('aria-label', engine.words().detail(host.rowName(i)));
			// The content mounts in its place on the page, so that it can measure itself.
			if (made) {
				entry.renderer = render(entry.element, context(row, key));
				observe(entry.element, key);
			} else if (entry.row !== row) {
				entry.row = row;
				entry.renderer?.update?.(context(row, key));
			}
		},
		paint() {
			const keep = !!o().detailKeepAlive;
			for (const [key, entry] of entries)
				if (!keys().has(key) || (!entry.element.isConnected && !keep)) drop(key);
		},
		destroy() {
			for (const key of [...entries.keys()]) drop(key);
			observer?.disconnect();
		}
	};
}

/** The plugin of the details of rows. */
export function detail<T>(host: PluginHost<T>): PluginHooks<T, { details: GridDetailApi }> {
	const engine = engineOf(host);
	engine.detail(details(host, engine));
	return engine.hooks as PluginHooks<T, { details: GridDetailApi }>;
}
