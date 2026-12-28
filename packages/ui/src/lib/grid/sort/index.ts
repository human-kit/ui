/**
 * A sort by many columns: `<Grid {sorting} bind:sortDescriptors>`. `Shift` with a click, `Enter` or `Space` on a
 * header adds its column to the sort, then turns it around, then takes it out.
 *
 * The sort of the grid stays the first key. This module sorts the items by the other keys before the grid
 * does, and the sort of the grid keeps that order for equal values.
 */
import type { ColumnDef, PluginHooks, PluginHost, SortDescriptor } from '../core.js';
import { sortIndex } from '../source.js';

export type GridSortMessages = {
	/** For a screen reader, on the header of a column in a sort of more than one. */
	priority(order: number, descending: boolean): string;
	/** After a change. */
	sorted(keys: { name: string; descending: boolean }[]): string;
};

const en: GridSortMessages = {
	priority: (order, descending) => `sort key ${order}, ${descending ? 'descending' : 'ascending'}`,
	sorted: (keys) =>
		keys.length
			? 'Sorted by ' +
				keys.map((k) => `${k.name} ${k.descending ? 'descending' : 'ascending'}`).join(', then ') +
				'.'
			: 'Not sorted.'
};
const es: GridSortMessages = {
	priority: (order, descending) =>
		`criterio de orden ${order}, ${descending ? 'descendente' : 'ascendente'}`,
	sorted: (keys) =>
		keys.length
			? 'Ordenado por ' +
				keys
					.map((k) => `${k.name} ${k.descending ? 'descendente' : 'ascendente'}`)
					.join(', luego ') +
				'.'
			: 'Sin orden.'
};

/** The sort of a grid. It is `grid.sorting`. */
export type GridSortApi<I extends string = string> = {
	/** The keys of the sort, the first one first. */
	readonly descriptors: SortDescriptor<I>[];
	set(descriptors: SortDescriptor<I>[]): void;
	/**
	 * Adds a column as the last key, or changes its direction. Without a direction, it goes from ascending to
	 * descending and then out of the sort.
	 */
	add(column: I, direction?: 'ascending' | 'descending'): void;
	remove(column: I): void;
};

const signature = (list: readonly SortDescriptor[]) =>
	list.map((d) => d.column + ' ' + d.direction).join('\n');

export function multiSort<T>(host: PluginHost<T>): PluginHooks<T, { sorting: GridSortApi }> {
	const o = () => host.options();
	const messages = (): GridSortMessages => ({
		...(o().locale?.toLowerCase().startsWith('es') ? es : en),
		...o().sortMessages
	});
	/** The keys after the first one. */
	let others: SortDescriptor[] = [];
	/** The column of the first key that these keys follow. */
	let lead: string | undefined;
	let told = '';

	const columnOf = (id: string) => (host.columns() as ColumnDef<T>[]).find((c) => c.id === id);
	const nameOf = (id: string) => {
		const c = columnOf(id);
		return c?.textValue ?? c?.header ?? id;
	};
	/** The keys that are in use. A change of the first column from outside drops the other ones. */
	function list(): SortDescriptor[] {
		const first = host.sort();
		if (first?.column !== lead) {
			others = [];
			lead = first?.column;
		}
		return first ? [first, ...others] : [];
	}
	/** Tells the application about a change, after the grid ends its work. */
	function sync() {
		const keys = list(),
			next = signature(keys);
		if (next === told) return;
		told = next;
		queueMicrotask(() => o().onSortDescriptorsChange?.(keys.map((k) => ({ ...k }))));
	}
	function apply(keys: SortDescriptor[], quietly = false) {
		const seen = new Set<string>();
		const clean = keys.filter((k) => !seen.has(k.column) && seen.add(k.column));
		const [first, ...rest] = clean;
		if (signature(clean) === signature(list())) return;
		const now = host.sort();
		others = rest;
		lead = first?.column;
		if (now?.column === first?.column && now?.direction === first?.direction) host.reorder();
		// Also sorts again, with the new other keys.
		else host.grid.setSort(first as never);
		sync();
		if (!quietly && (rest.length || !first))
			host.grid.announce(
				messages().sorted(
					clean.map((k) => ({ name: nameOf(k.column), descending: k.direction === 'descending' }))
				)
			);
	}
	function add(column: string, direction?: 'ascending' | 'descending') {
		const keys = list(),
			at = keys.findIndex((k) => k.column === column);
		const next: SortDescriptor = { column, direction: direction ?? 'ascending' };
		if (at < 0) return apply([...keys, next]);
		if (!direction) {
			if (keys[at].direction === 'descending') return remove(column);
			next.direction = 'descending';
		}
		apply(keys.with(at, next));
	}
	function remove(column: string) {
		apply(list().filter((k) => k.column !== column));
	}
	/** A plain click or key on a header sorts by that column only. */
	function single() {
		if (!others.length) return;
		others = [];
		// The grid then turns the first key around, or takes the new column. Both sort again.
		sync();
	}

	const api: GridSortApi = {
		get descriptors() {
			return list().map((k) => ({ ...k }));
		},
		set: (keys) => apply(keys),
		add,
		remove
	};

	// The keys that the application gives before the first read of the items.
	const given = o().sortDescriptors;
	if (given?.length) {
		others = given.slice(1) as SortDescriptor[];
		lead = given[0].column;
		told = signature(given);
	}

	const sortableOf = (cell: HTMLElement) => {
		if (cell.getAttribute('role') !== 'columnheader') return undefined;
		const c = columnOf(cell.dataset.column!);
		return c?.sortable ? c : undefined;
	};

	return {
		view(order) {
			const keys = list();
			sync();
			if (keys.length < 2 || o().manualSort) return order;
			const src = host.source(),
				section = o().isSection;
			let ids = order;
			if (!ids) {
				ids = new Uint32Array(src.length);
				for (let i = 0; i < ids.length; i++) ids[i] = i;
			}
			// The least important key goes first: each later sort keeps the order of equal values.
			for (let k = keys.length - 1; k > 0; k--) {
				const c = columnOf(keys[k].column);
				if (!c) continue;
				const get = c.sortValue
						? (i: number) => {
								const row = src.row(i);
								return row === undefined ? null : c.sortValue!(row);
							}
						: (i: number) => host.ownValue(i, c),
					down = keys[k].direction === 'descending';
				if (!section) ids = sortIndex(ids, get, down, o().locale);
				else {
					// Each section sorts by itself.
					const next = ids.slice();
					const isSection = (i: number) => {
						const row = src.row(i);
						return row !== undefined && section(row);
					};
					for (let a = 0; a < next.length;) {
						if (isSection(next[a])) {
							a++;
							continue;
						}
						let b = a;
						while (b < next.length && !isSection(next[b])) b++;
						next.set(sortIndex(next.slice(a, b), get, down, o().locale), a);
						a = b;
					}
					ids = next;
				}
			}
			return ids;
		},
		head(cell, column) {
			sync();
			const keys = list(),
				at = keys.length > 1 ? keys.findIndex((k) => k.column === column.id) : -1;
			let mark = cell.querySelector<HTMLElement>(':scope>.hkg-sn');
			let text = cell.querySelector<HTMLElement>(':scope>.hkg-st-n');
			if (at < 0) {
				mark?.remove();
				text?.remove();
				cell.removeAttribute('data-sort-order');
				const trigger = cell.querySelector(':scope>.hkg-st');
				trigger?.removeAttribute('data-sort-badge');
				trigger?.querySelector(':scope>.hkg-so')?.remove();
				return;
			}
			const doc = cell.ownerDocument;
			if (!mark) {
				mark = doc.createElement('span');
				mark.className = 'hkg-sn';
				mark.setAttribute('aria-hidden', 'true');
				text = doc.createElement('span');
				text.className = 'hkg-st-n hkg-sr';
				cell.append(mark, text);
				adopt(host.root);
			}
			const down = keys[at].direction === 'descending';
			cell.setAttribute('data-sort-order', String(at + 1));
			// After the title, in the place of the arrow of the first key. A header of the application has its own
			// content there, so it gets the number in a corner. The sr text says the order.
			const trigger = cell.querySelector<HTMLElement>(':scope>.hkg-st:not([data-custom])');
			/** The direction and the order, as data. CSS draws the arrow. */
			const badge = (down ? '▼' : '▲') + (at + 1);
			if (trigger) {
				let after = trigger.querySelector<HTMLElement>(':scope>.hkg-so');
				if (!after) {
					after = doc.createElement('span');
					after.className = 'hkg-so';
					after.setAttribute('aria-hidden', 'true');
					// At the end of a column, the order goes before the title, as the arrow does.
					if (cell.style.textAlign === 'end') trigger.prepend(after);
					else trigger.append(after);
				}
				after.textContent = String(at + 1);
				after.dataset.dir = down ? 'down' : 'up';
				trigger.setAttribute('data-sort-badge', badge);
			}
			mark.textContent = trigger ? '' : String(at + 1);
			mark.dataset.dir = down ? 'down' : 'up';
			text!.textContent = `, ${messages().priority(at + 1, down)}`;
		},
		key(event, target, cell) {
			if ((event.key !== 'Enter' && event.key !== ' ') || !cell) return false;
			const c = sortableOf(cell);
			if (!c || (target !== cell && !target.classList.contains('hkg-st'))) return false;
			if (!event.shiftKey) {
				single();
				return false;
			}
			event.preventDefault();
			if (!event.repeat) add(c.id);
			return true;
		},
		click(event, cell) {
			const c = sortableOf(cell);
			if (!c || !(event.target as Element).closest('.hkg-st')) return false;
			if (!event.shiftKey) {
				single();
				return false;
			}
			event.preventDefault();
			// The browser selects text with `Shift`.
			cell.ownerDocument.getSelection()?.removeAllRanges();
			add(c.id);
			return true;
		},
		update(changed) {
			const next = (changed as { sortDescriptors?: SortDescriptor[] }).sortDescriptors;
			if ('sortDescriptors' in changed) apply(next ?? [], true);
			return undefined;
		},
		api: { sorting: api },
		destroy() {}
	};
}

const sheets = new WeakSet<Document | ShadowRoot>();
/** The look of the order numbers. It has no weight, so a rule of the application wins. */
function adopt(root: HTMLElement) {
	const own = root.getRootNode() as Document | ShadowRoot;
	if (sheets.has(own) || !own.adoptedStyleSheets) return;
	sheets.add(own);
	const view = root.ownerDocument.defaultView as unknown as typeof globalThis;
	const sheet = new view.CSSStyleSheet();
	sheet.replaceSync(
		// One class more than the arrow of the grid, so it takes its place.
		'.hkg-c>:where(.hkg-st[data-sort-badge])::after{content:none}:where(.hkg-so){font-variant-numeric:tabular-nums}' +
			':where(.hkg-sn){position:absolute;inset-inline-end:11px;top:0;font-size:10px;font-weight:600;font-variant-numeric:tabular-nums;line-height:14px;opacity:.75;pointer-events:none}' +
			':where([style*=": end"]>.hkg-sn){inset-inline:11px auto}' +
			// The arrow of each key, and its place in the order.
			':where(.hkg-so,.hkg-sn[data-dir]:not(:empty))::before{content:"";display:inline-block;width:.95em;height:.95em;vertical-align:-.125em;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 19V5M6 11l6-6 6 6%27/%3E%3C/svg%3E") center/contain no-repeat}' +
			':where(.hkg-so[data-dir=down],.hkg-sn[data-dir=down])::before{mask-image:url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27black%27 stroke-width=%272.5%27 stroke-linecap=%27round%27 stroke-linejoin=%27round%27%3E%3Cpath d=%27M12 5v14M6 13l6 6 6-6%27/%3E%3C/svg%3E")}' +
			':where(.hkg-so){font-size:.85em;margin-inline:.4em 0}:where([style*=": end"] .hkg-so){margin-inline:0 .4em}' +
			// The order that is before a title takes the place of its arrow.
			'.hkg-c>:where(.hkg-st[data-sort-badge])::before{content:none}'
	);
	own.adoptedStyleSheets = [...own.adoptedStyleSheets, sheet];
}
