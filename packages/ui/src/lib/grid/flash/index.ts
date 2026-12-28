/**
 * Marks the cells whose values change: a flash, or an arrow up or down for a number. A grid without this
 * module does not load this file.
 */
import type { ColumnDef, GridRow, Key, PluginHooks, PluginHost } from '../core.js';

export type CellFlashOptions = {
	/** How long a mark stays, in ms. Default 1200. */
	duration?: number;
};

/** Makes the module with options: `cellFlash={cellFlashWith({ duration: 600 })}`. */
export function cellFlashWith(own: CellFlashOptions) {
	return <T>(host: PluginHost<T>) => make(host, own);
}

export function cellFlash<T>(host: PluginHost<T>): PluginHooks<T, object> {
	return make(host, {});
}

type Cell = HTMLElement & { _flash?: { key: Key; animation: Animation } };

const sheets = new WeakSet<Document | ShadowRoot>();
function adopt(root: HTMLElement) {
	const own = root.getRootNode() as Document | ShadowRoot;
	if (sheets.has(own) || !own.adoptedStyleSheets) return;
	sheets.add(own);
	const view = root.ownerDocument.defaultView as unknown as typeof globalThis;
	const sheet = new view.CSSStyleSheet();
	// The arrow is before the text, so a number at the end of its cell does not move.
	sheet.replaceSync(
		'.hkg-c[data-grid-flash=up]::before{content:"▲"/"";color:light-dark(#15803d,#4ade80)}' +
			'.hkg-c[data-grid-flash=down]::before{content:"▼"/"";color:light-dark(#b91c1c,#f87171)}' +
			'.hkg-c[data-grid-flash=up]::before,.hkg-c[data-grid-flash=down]::before{font-size:9px;margin-inline-end:5px;vertical-align:1px}'
	);
	own.adoptedStyleSheets = [...own.adoptedStyleSheets, sheet];
}

const same = (a: unknown, b: unknown) =>
	Object.is(a, b) || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());

function make<T>(host: PluginHost<T>, { duration = 1200 }: CellFlashOptions) {
	/** The last value of each cell of the rows on the page, by the key of the row. */
	const seen = new Map<Key, Map<string, unknown>>();

	function clear(cell: Cell) {
		cell._flash?.animation.cancel();
		cell._flash = undefined;
		cell.removeAttribute('data-grid-flash');
	}
	function flash(cell: Cell, key: Key, way: 'up' | 'down' | '') {
		clear(cell);
		if (!cell.animate) return;
		const view = cell.ownerDocument.defaultView!;
		const media = (query: string) => view.matchMedia(query).matches;
		const tint =
			way === 'up'
				? 'rgb(34 197 94 / 0.28)'
				: way === 'down'
					? 'rgb(239 68 68 / 0.28)'
					: 'color-mix(in srgb, var(--hkg-accent,Highlight) 16%, transparent)';
		// A shadow, and not the background: a pinned cell must stay opaque over the cells under it. With forced
		// colors there are no shadows.
		const frames = media('(forced-colors: active)')
			? [
					{ outline: '2px solid var(--hkg-accent,Highlight)', outlineOffset: '-2px' },
					{ outline: '2px solid transparent', outlineOffset: '-2px' }
				]
			: [
					{ boxShadow: `inset 0 0 0 999px ${tint}` },
					{ boxShadow: 'inset 0 0 0 999px transparent' }
				];
		const animation = cell.animate(frames, {
			duration,
			// With reduced motion, the mark does not fade: it shows, and then it goes.
			easing: media('(prefers-reduced-motion: reduce)') ? 'step-end' : 'ease-in'
		});
		cell._flash = { key, animation };
		cell.setAttribute('data-grid-flash', way);
		animation.onfinish = () => clear(cell);
	}

	/** Forgets the rows that are not on the page, so the memory has the size of the screen. */
	function prune() {
		const rows = host.root.querySelectorAll<HTMLElement>('[data-grid-body]>.hkg-r');
		if (seen.size <= rows.length * 2 + 20) return;
		const mounted = new Set<Key>();
		for (const row of rows) mounted.add(host.source().key((row as GridRow)._i));
		for (const key of seen.keys()) if (!mounted.has(key)) seen.delete(key);
	}

	let adopted = false;
	return {
		api: {},
		cell(cell: Cell, index: number, _: number, column: ColumnDef<T>) {
			if (column.kind === 'selection' || column.flash === false) return;
			const key = host.source().key(index);
			// The element can now be the cell of a different row.
			if (cell._flash && cell._flash.key !== key) clear(cell);
			const value = host.value(index, column);
			let row = seen.get(key);
			if (!row) seen.set(key, (row = new Map()));
			if (row.has(column.id)) {
				const old = row.get(column.id);
				if (!same(old, value)) {
					const arrow =
						column.flash === 'arrow' && typeof old === 'number' && typeof value === 'number';
					flash(cell, key, arrow ? (value > old ? 'up' : 'down') : '');
				}
			}
			row.set(column.id, value);
		},
		paint: prune,
		chrome() {
			if (adopted) return;
			adopted = true;
			queueMicrotask(() => adopt(host.root));
		},
		destroy: () => seen.clear()
	} satisfies PluginHooks<T, object>;
}
