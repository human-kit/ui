/**
 * Printing: a table with all the rows of the view, with the header on each page. `grid.print()` prints it, and
 * so does the print of the browser. A grid without this module does not load this file.
 */
import type { ColumnDef, PluginHooks, PluginHost } from '../core.js';
import { spansOf } from '../data/col-span.js';

export type GridPrintOptions = {
	/** A title above the table. The default is the label of the grid. */
	title?: string;
};

export type GridPrintApi = {
	print(options?: GridPrintOptions): void;
};

const CSS =
	'[data-grid-print]{display:none}' +
	'@media print{body>:not([data-grid-print]){display:none!important}' +
	'body>[data-grid-print]{display:block!important;color:#000;background:#fff;font:12px/1.4 system-ui,sans-serif}' +
	'[data-grid-print] table{width:100%;border-collapse:collapse}' +
	'[data-grid-print] caption{text-align:start;font-size:15px;font-weight:600;padding-bottom:8px}' +
	'[data-grid-print] thead{display:table-header-group}[data-grid-print] tr{break-inside:avoid}' +
	'[data-grid-print] :is(th,td){border:1px solid #999;padding:3px 6px;text-align:start;vertical-align:top}}';

export function printing<T>(host: PluginHost<T>): PluginHooks<T, GridPrintApi> {
	const ac = new AbortController();
	/** All the rows of the view, before a module takes a page of them. */
	let view: Uint32Array | null = null;
	let sheet: HTMLElement | undefined;
	let started = false;

	function build(title?: string) {
		remove();
		const doc = host.root.ownerDocument;
		const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
			const element = doc.createElement(tag);
			if (text !== undefined) element.textContent = text;
			return element;
		};
		const columns = host
			.columns()
			.filter(
				(c: ColumnDef<T>) =>
					c.kind !== 'selection' &&
					!c.id.startsWith('hkg:drag') &&
					!host.grid.hiddenColumns.includes(c.id)
			);
		const table = make('table');
		table.append(make('caption', title ?? host.root.getAttribute('aria-label') ?? ''));
		const head = make('tr');
		for (const column of columns) {
			const th = make('th', column.header ?? column.textValue ?? column.id);
			th.scope = 'col';
			if (column.align) th.style.textAlign = column.align;
			head.append(th);
		}
		table.createTHead().append(head);
		const body = table.createTBody();
		const spans = columns.some((c) => c.colSpan);
		const line = (index: number) => {
			const tr = make('tr');
			const row = host.source().row(index);
			const widths = row !== undefined && spans ? spansOf(columns, row) : undefined;
			columns.forEach((column, k) => {
				const width = widths?.[k] ?? 1;
				if (!width) return;
				const td = make('td', host.text(index, column));
				if (width > 1) td.colSpan = width;
				if (column.align) td.style.textAlign = column.align;
				tr.append(td);
			});
			body.append(tr);
		};
		const groups = host.grid.expansion;
		if (groups) {
			// The groups and the rows that are open, as the grid shows them.
			for (let p = 0; p < host.grid.count; p++) {
				const entry = groups.at(p);
				if (entry?.kind === 'row') line(host.at(p));
				else if (entry?.kind === 'group') {
					const td = make('td', `${entry.group.label} (${entry.group.count})`);
					td.colSpan = columns.length;
					td.style.fontWeight = '600';
					td.style.paddingInlineStart = `${6 + (entry.group.level - 1) * 16}px`;
					body.append(make('tr'));
					body.lastElementChild!.append(td);
				}
			}
		} else {
			const length = view ? (view as Uint32Array).length : host.source().length;
			for (let p = 0; p < length; p++) line(view ? (view as Uint32Array)[p] : p);
		}
		sheet = make('div');
		sheet.setAttribute('data-grid-print', '');
		sheet.dir = host.geometry.rtl ? 'rtl' : 'ltr';
		const style = make('style', CSS);
		sheet.append(style, table);
		doc.body.append(sheet);
	}
	function remove() {
		sheet?.remove();
		sheet = undefined;
	}

	return {
		shape(next) {
			view = next;
			return next;
		},
		api: {
			print(options) {
				const window = host.root.ownerDocument.defaultView!;
				build(options?.title);
				window.print();
			}
		},
		chrome() {
			if (started) return;
			started = true;
			const window = host.root.ownerDocument.defaultView!;
			window.addEventListener('beforeprint', () => !sheet && build(), { signal: ac.signal });
			window.addEventListener('afterprint', remove, { signal: ac.signal });
		},
		destroy() {
			ac.abort();
			remove();
		}
	};
}
