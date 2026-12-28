/**
 * A tooltip for the cells: the full text of a cell that is cut, or your own text. A grid without this module
 * does not load this file.
 */
import { mount, unmount, type Snippet } from 'svelte';
import type { ColumnDef, GridRow, PluginHooks, PluginHost } from '../core.js';
import Tip from './tip.svelte';
import { watchCells } from './float.js';

/** What the snippet `cellTooltip` gets. */
export type CellTooltipCtx<T = unknown, I extends string = string> = {
	row: T;
	column: I;
	value: unknown;
};

export function cellTooltips<T>(host: PluginHost<T>): PluginHooks<T, object> {
	const ac = new AbortController();
	let tip:
		{ show(cell: HTMLElement, text: string, data?: unknown): void; hide(): void } | undefined;
	let layer: HTMLElement | undefined;
	let started = false;
	const snippet = () =>
		(host.options() as unknown as { cellTooltip?: Snippet<[never]> }).cellTooltip;

	function open(cell: HTMLElement) {
		// A cell with a note shows its note, and a cell in an editor shows nothing.
		if (cell.hasAttribute('data-grid-note') || cell.querySelector('input,textarea')) return;
		const column = host.columns().find((c) => c.id === cell.dataset.column) as
			ColumnDef<T> | undefined;
		const row = cell.parentElement as GridRow;
		if (!column) return;
		let text = '';
		let data: CellTooltipCtx<T> | undefined;
		if (row._i !== undefined && cell.closest('[data-grid-body]')) {
			const value = host.value(row._i, column);
			const item = host.source().row(row._i) as T;
			if (column.tooltip) text = column.tooltip(item) ?? '';
			else if (snippet()) data = { row: item, column: column.id, value };
		}
		if (!text && !data) {
			const clipped = (e: Element) => e.scrollWidth > e.clientWidth;
			if (clipped(cell) || [...cell.children].some(clipped)) text = cell.textContent!.trim();
		}
		if (!text && !data) return;
		if (!tip) {
			layer = host.root.ownerDocument.createElement('div');
			layer.setAttribute('data-grid-tips', '');
			host.root.parentElement!.append(layer);
			tip = mount(Tip, {
				target: layer,
				props: { content: snippet },
				context: (host.options() as unknown as { context?: Map<unknown, unknown> }).context
			});
		}
		tip.show(cell, text, data);
	}

	return {
		api: {},
		chrome() {
			if (started) return;
			started = true;
			queueMicrotask(() => {
				if (!ac.signal.aborted) watchCells(host.root, ac.signal, open, () => tip?.hide());
			});
		},
		destroy() {
			ac.abort();
			if (tip) void unmount(tip as object);
			layer?.remove();
		}
	};
}
