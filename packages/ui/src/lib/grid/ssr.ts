import { arraySource, sortIndex, withIds } from './source.js';
import type {
	CellCtx,
	CheckboxCtx,
	ColumnDef,
	GridAttributes,
	GridOptions,
	HeaderCtx,
	Key,
	Width
} from './core.js';
import { spansOf } from './data/col-span.js';
const esc = (s: unknown) =>
	String(s ?? '').replace(
		/[&<>"]/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!
	);
type Reserves = { reserve?(options: object): readonly [above: number, below: number] };
/** The titles of the groups of columns: for each level, the title of each run of columns with one group. */
type Titles = {
	titles?(options: object, ids: string[]): (readonly [title: string | undefined, size: number])[][];
};
/** The options of the modules that change the first look. */
type ModuleOptions<T> = {
	headerGroups?: Reserves & Titles;
	filtering?: Reserves;
	filterDisplay?: string;
	menus?: unknown;
	sorting?: unknown;
	pagination?: unknown;
	page?: number;
	pageSize?: number | 'auto';
	totalRows?: number;
	rowPinning?: unknown;
	pinnedTopRows?: readonly T[];
	pinnedBottomRows?: readonly T[];
	rowSpanning?: unknown;
	formulas?: { columnFormula(field: string): string | undefined };
	pivoting?: unknown;
	pivot?: unknown;
};
/** The place of a value that is not known on the server. */
const WAIT = '<span class="hkg-w"></span>';
/** The rows of one page, as in the module of pages. */
const PAGE = 50;
/** The HTML of the snippets of the application, on the server. `undefined`: the text of the value takes its place. */
export type FirstContent<T> = {
	cell?(column: ColumnDef<T>, ctx: CellCtx<T>): string | undefined;
	header?(column: ColumnDef<T>, ctx: HeaderCtx<T>): string | undefined;
	section?(ctx: { row: T; key: Key }): string | undefined;
	checkbox?(ctx: CheckboxCtx): string | undefined;
	empty?(): string | undefined;
	/** The content of a cell of the footer that is not a text. */
	footer?(content: unknown, ctx: { column: ColumnDef<T> }): string | undefined;
};
/**
 * The classes of this HTML are not the ones of the grid: when one grid of a page starts, its styles must not change
 * the HTML of a different one that waits.
 *
 * It has the final widths and the content of the snippets, so nothing moves on hydration.
 */
export function renderToString<T>(
	o: GridOptions<T>,
	max = 30,
	content: FirstContent<T> = {},
	/** The height is the one of the rows. */
	fits = false
): string {
	// Groups, a tree or details add rows and columns. Their module needs only a few methods of the grid.
	// The module reads the options for each row, so they are one object.
	const options = { messages: { yes: 'Yes', no: 'No' }, ...o };
	const more = (o.grouping ?? o.tree ?? o.detail)?.({
		options: () => options,
		columns: () => columns,
		source: () => src,
		sort: () => o.sort,
		get geometry() {
			return { columns: cs };
		},
		rowName: (i: number) => String(src.key(i))
	} as never).rows;
	const data = more ? more.data(o.data) : o.data;
	let src = Array.isArray(data)
		? arraySource(data as readonly T[], o.getKey)
		: (data as import('./source.js').Source<T>);
	const hid = new Set(o.hiddenColumns),
		w = new Map(o.columnWidths),
		rh = typeof o.rowHeight === 'number' ? o.rowHeight : (o.estimatedRowHeight ?? 32);
	const columns = withIds(o.columns) as ColumnDef<T>[],
		shown = columns.filter((c) => !hid.has(c.id));
	if (more) src = more.source(src, o.data);
	const v = more ? more.columns(shown) : shown,
		cs = [
			...v.filter((c) => c.pin === 'left'),
			...v.filter((c) => !c.pin),
			...v.filter((c) => c.pin === 'right')
		].slice(0, 40),
		nCols = v.length; // the first paint does not show more columns
	const flex = (c: ColumnDef<T>) => {
		const x: Width = c.width ?? w.get(c.id) ?? c.fitRows?.(count) ?? c.defaultWidth ?? '1fr',
			s = typeof x === 'number' ? x + 'px' : /^[\d.]+$/.test(x) ? x + 'px' : x,
			b = `min-width:${c.minWidth ?? (s.endsWith('px') ? 0 : 60)}px;${c.maxWidth ? `max-width:${c.maxWidth}px;` : ''}`;
		return s.endsWith('fr')
			? `flex:${parseFloat(s)} 1 0;${b}`
			: `flex:0 ${s.endsWith('%') ? 1 : 0} ${s};${b}`;
	};
	/** The room of the columns of one cell with `colSpan`, as the room of the cells would be. */
	const flexes = (list: ColumnDef<T>[]) => {
		let grow = 0,
			basis = 0,
			min = 0;
		for (const c of list) {
			const x: Width = c.width ?? w.get(c.id) ?? c.fitRows?.(count) ?? c.defaultWidth ?? '1fr',
				s = typeof x === 'number' ? x + 'px' : /^[\d.]+$/.test(x) ? x + 'px' : x;
			// A cell of a share of the room also has its two paddings of 8px outside of the share.
			if (s.endsWith('fr')) [grow, basis] = [grow + parseFloat(s), basis + 16];
			else basis += parseFloat(s);
			min += c.minWidth ?? (s.endsWith('px') ? 0 : 60);
		}
		return `flex:${grow} 0 ${basis}px;min-width:${min}px;`;
	};
	/** The attributes of the application. `class` and `style` go together with the ones of the grid. */
	const attributes = (given: GridAttributes | undefined) =>
		Object.entries(given ?? {})
			.filter(([k, v]) => k !== 'class' && k !== 'style' && v != null && v !== false)
			.map(([k, v]) => ` ${k}="${esc(v)}"`)
			.join('');
	const names = (...given: unknown[]) =>
		given.map((name) => (name ? ` ${esc(name)}` : '')).join('');
	const styled = (given: GridAttributes | undefined) =>
		given?.style ? `;${esc(given.style)}` : '';
	/** A pinned column stays at its side when each column between has a width in pixels. */
	const edges = cs.map((c, k) => {
		if (!c.pin) return '';
		let edge = 0;
		for (const other of c.pin === 'left' ? cs.slice(0, k) : cs.slice(k + 1)) {
			const x = other.width ?? w.get(other.id) ?? other.defaultWidth;
			if (typeof x !== 'number') return '';
			edge += x;
		}
		return `position:sticky;inset-inline-${c.pin === 'left' ? 'start' : 'end'}:${edge}px;z-index:1;`;
	});
	const cell = (
		c: ColumnDef<T>,
		role: string,
		inner: string,
		k: number,
		more = '',
		room = flex(c),
		row?: T,
		extra: GridAttributes = {},
		css = ''
	) => {
		const given = role === 'columnheader' ? c.headerClass : c.class;
		const own = typeof given === 'function' ? row !== undefined && given(row) : given;
		const pinned = c.pin
			? ` data-pinned="${c.pin}"${cs[k + (c.pin === 'left' ? 1 : -1)]?.pin === c.pin ? '' : ' data-pin-edge="true"'}`
			: '';
		return `<div role="${role}" class="hkg-f${names(own, extra.class)}"${more}${attributes(extra)} data-column="${esc(c.id)}"${c.align === 'right' ? ' data-end' : ''}${pinned} aria-colindex="${k + 1}" style="${room}${edges[k]}box-sizing:border-box${c.align === 'right' ? ';text-align:end' : c.align === 'center' ? ';text-align:center' : ''}${o.rowHeight === 'auto' ? ';align-content:normal;white-space:normal;overflow-wrap:anywhere;padding-block:6px' : ''}${css}${styled(extra)}">${inner}</div>`;
	};
	const box = (ctx: CheckboxCtx) =>
		`<span class="hkg-first-cb"${ctx.checked ? ` data-on="${ctx.checked}"` : ''} aria-hidden="true"${content.checkbox ? ' data-custom="true"' : ''}>${content.checkbox?.(ctx) ?? ''}</span>`;
	const chosen = new Set(o.selectedKeys);
	const valueOf = (r: T, i: number, c: ColumnDef<T>): unknown =>
		c.accessor
			? c.accessor(r)
			: i < 0
				? (r as Record<string, unknown>)[c.accessorKey ?? c.id]
				: src.value(i, c.accessorKey ?? c.id);
	/** The text of a value, as the grid writes it. */
	const textOf = (x: unknown) => {
		if (x == null) return '';
		if (x instanceof Date) return x.toLocaleDateString(o.locale);
		return typeof x === 'boolean' && o.messages ? o.messages[x ? 'yes' : 'no'] : String(x);
	};
	/** The content of a cell with a row of the application. A drawing with no HTML of its own shows no text. */
	const inside = (c: ColumnDef<T>, ctx: CellCtx<T>) => {
		const own = content.cell?.(c, ctx) ?? c.cell?.first?.(ctx);
		if (own !== undefined) return own;
		if (c.format) return esc(c.format(ctx.value, ctx.row));
		return c.cell && typeof ctx.value === 'object' && !(ctx.value instanceof Date)
			? ''
			: esc(textOf(ctx.value));
	};
	/** A pinned row: a row of the application that is not one of the items. */
	const pinned = (r: T, k: number, part: 'top' | 'bottom') =>
		row(
			k,
			rh,
			cs
				.map((c, at) => {
					const ctx = {
						row: r,
						value: valueOf(r, -1, c),
						id: c.id,
						column: c,
						key: `pinned-${part}-${k}`,
						index: -1,
						selected: false
					} as CellCtx<T>;
					return cell(
						c,
						c.rowHeader ? 'rowheader' : 'gridcell',
						c.kind === 'selection' ? '' : inside(c, ctx),
						at,
						'',
						undefined,
						r
					);
				})
				.join(''),
			` data-grid-pinned-row="${part}"`
		);
	const row = (
		i: number,
		h: number,
		inner: string,
		more = '',
		own = '',
		given: GridAttributes = {},
		grows = false
	) =>
		`<div role="row" aria-rowindex="${i}"${more}${attributes(given)} class="hkg-first-r${names(own, given.class)}" style="display:flex;${grows ? 'min-' : ''}height:${h}px;box-sizing:border-box${styled(given)}">${inner}</div>`;
	const n = src.length,
		own = o as ModuleOptions<T>;
	const keys =
		own.sorting && o.sortDescriptors?.length ? o.sortDescriptors : o.sort ? [o.sort] : [];
	let order: Uint32Array | null = null;
	// The least important key goes first: each later sort keeps the order of equal values.
	if (!o.manualSort && !o.isSection)
		for (const { column: id, direction } of [...keys].reverse()) {
			const by = columns.find((c) => c.id === id);
			if (!by) continue;
			const get = (i: number) => {
				const r = src.row(i);
				if (r === undefined) return null;
				return by.sortValue ? by.sortValue(r) : valueOf(r, i, by);
			};
			order = sortIndex(
				order ?? Uint32Array.from({ length: n }, (_, i) => i),
				get,
				direction === 'descending',
				o.locale
			);
		}
	if (more) order = more.view(order);
	let count = order ? order.length : n;
	// Only the rows of the page. The rows of a page of a server are already the ones of the page.
	const size = own.pageSize === 'auto' ? undefined : (own.pageSize ?? PAGE);
	const from =
		own.pagination && size && own.totalRows === undefined ? ((own.page ?? 1) - 1) * size : 0;
	if (own.pagination && size) count = Math.max(0, Math.min(count - from, size));
	// What the modules add to the header at mount: each one knows its own height, so nothing moves then.
	let above = 0,
		below = 0;
	for (const module of [own.headerGroups, own.filtering]) {
		const [top, bottom] = module?.reserve?.(o) ?? [0, 0];
		above += top;
		below += bottom;
	}
	const spanning = cs.some((c) => c.colSpan);
	/** The parts that the module of groups, trees and details puts beside a text. */
	type Place = ReturnType<NonNullable<NonNullable<typeof more>['first']>>;
	const lead = (place: Place) => (place ? `;padding-inline-start:${place.space}px` : '');
	const marks = (place: Place) =>
		[place?.toggle, place?.detail]
			.map((at) =>
				at === undefined
					? ''
					: `<span class="hkg-m"${place!.open ? ' data-open' : ''} style="inset-inline-start:${at}px"></span>`
			)
			.join('');
	const counted = (place: Place) =>
		place?.count ? `<span class="hkg-n">${esc(place.count)}</span>` : '';
	/** `-`: the cell above covers this one. `+`: it goes on in the next row. */
	const joins = (c: ColumnDef<T>, r: T, i: number, p: number, x: unknown) => {
		const { rowSpan } = c as { rowSpan?: unknown };
		if (!own.rowSpanning || !rowSpan) return '';
		const same = (at: number, up: boolean) => {
			const k = order ? order[from + at] : from + at,
				other = at < 0 || at >= count ? undefined : src.row(k);
			if (other === undefined) return false;
			const value = valueOf(other, k, c),
				[a, b] = up ? [other, r] : [r, other];
			return typeof rowSpan === 'function'
				? Boolean(rowSpan(a, b))
				: value === x || (value instanceof Date && x instanceof Date && +value === +x);
		};
		return (same(p - 1, true) ? '-' : '') + (same(p + 1, false) ? '+' : '');
	};
	let out = '';
	for (let p = 0; p < Math.min(max, count); p++) {
		const i = order ? order[from + p] : from + p;
		const r = src.row(i);
		let level = '';
		const found: Record<string, string> = {};
		more?.row(
			{
				setAttribute: (k: string, x: string) => (found[k] = x),
				getAttribute: (k: string) => found[k] ?? null,
				hasAttribute: (k: string) => k in found,
				removeAttribute: (k: string) => delete found[k]
			} as never,
			i,
			p
		);
		for (const k in found) level += ` ${k}="${esc(found[k])}"`;
		if (r !== undefined && o.isSection?.(r)) {
			out += row(
				p + 2,
				typeof o.sectionHeight === 'function' ? o.sectionHeight(r) : (o.sectionHeight ?? rh),
				`<div role="gridcell" class="hkg-f" style="width:100%;box-sizing:border-box" aria-colspan="${nCols}">${content.section?.({ row: r, key: src.key(i) }) ?? esc(o.sectionText?.(r))}</div>`,
				'',
				o.sectionClass?.(r),
				o.sectionAttributes?.(r, p)
			);
			continue;
		}
		if (more && i >= n && more.full(i)) {
			const name = cs.find((c) => c.kind !== 'selection')!,
				place = more.first?.(i, name);
			out += row(
				p + 2,
				rh,
				`<div role="gridcell" class="hkg-f" style="flex:1;box-sizing:border-box;${lead(place)}" aria-colspan="${nCols}">${marks(place)}${esc(more.text(i, name))}${counted(place)}</div>`,
				level
			);
			continue;
		}
		const spans = spanning && r !== undefined ? spansOf(cs, r) : undefined;
		out += row(
			p + 2,
			(typeof o.rowHeight === 'function' && r !== undefined && o.rowHeight(r)) || rh,
			cs
				.map((c, k) => {
					const width = spans ? spans[k] : 1;
					if (!width) return '';
					const mine = !!more?.gives(i, c);
					const x = r === undefined || mine ? undefined : valueOf(r, i, c);
					const place = more?.first?.(i, c);
					const joined = r === undefined || mine ? '' : joins(c, r, i, p, x);
					const key = src.key(i);
					const ctx = () =>
						({
							row: r,
							value: x,
							id: c.id,
							column: c,
							key,
							index: from + p,
							selected: chosen.has(key)
						}) as CellCtx<T>;
					const inner =
						c.kind === 'selection'
							? o.selectionMode && o.selectionMode !== 'none' && r !== undefined
								? box({ checked: chosen.has(key), disabled: false, header: false, key })
								: ''
							: mine
								? esc(more!.text(i, c))
								: r === undefined
									? i < n
										? WAIT
										: ''
									: joined.startsWith('-')
										? ''
										: own.formulas?.columnFormula(c.accessorKey ?? c.id) !== undefined
											? WAIT
											: inside(c, ctx());
					return cell(
						c,
						c.rowHeader || place?.named ? 'rowheader' : 'gridcell',
						marks(place) + inner + counted(place),
						k,
						width > 1 ? ` aria-colspan="${width}"` : '',
						width > 1 ? flexes(cs.slice(k, k + width)) : undefined,
						r,
						r === undefined ? undefined : o.cellAttributes?.(ctx()),
						lead(place) + (joined.endsWith('+') ? ';border-bottom-color:transparent' : '')
					);
				})
				.join(''),
			level + (r !== undefined && chosen.has(src.key(i)) ? ' data-selected="true"' : ''),
			r === undefined ? '' : o.rowClass?.(r),
			r === undefined ? undefined : o.rowAttributes?.(r, p),
			o.rowHeight === 'auto'
		);
	}
	const titled = new Map<number, number>();
	const line = o.headerHeight ?? rh;
	/** The titles of the groups of columns, above the ones of the columns. */
	const titles = (
		own.headerGroups?.titles?.(
			o,
			cs.map((c) => c.id)
		) ?? []
	)
		.map((level, up, all) => {
			let k = 0;
			const cells = level.map(([title, size]) => {
				const run = cs.slice(k, k + size);
				// A column with no group at this level has its title in the middle of the free lines.
				if (title === undefined)
					run.forEach((_, at) =>
						titled.set(k + at, Math.max(titled.get(k + at) ?? 0, all.length - up))
					);
				k += size;
				const room = size === 1 ? flex(run[0]) : flexes(run);
				return `<div${title === undefined ? '' : ' role="columnheader"'} class="hkg-f${title === undefined ? '' : ' hkg-g'}" style="${room}box-sizing:border-box">${esc(title ?? '')}</div>`;
			});
			return `<div class="hkg-first-r" style="display:flex;height:${line}px;box-sizing:border-box">${cells.join('')}</div>`;
		})
		.join('');
	const marked = chosen.size > 0 && (chosen.size >= n || 'mixed');
	const head = (c: ColumnDef<T>, k: number) => {
		const at = keys.findIndex((key) => key.column === c.id);
		const sort = at < 0 ? undefined : keys[at].direction;
		const arrow = sort
			? `<span class="hkg-a"${sort === 'descending' ? ' data-down' : ''}>${keys.length > 1 ? at + 1 : ''}</span>`
			: '';
		const title = content.header?.(c, { column: c, sort, id: c.id }) ?? esc(c.header ?? c.id);
		const inner =
			c.kind === 'selection'
				? o.selectionMode === 'multiple'
					? box({ checked: marked, disabled: false, header: true, key: undefined })
					: ''
				: c.align === 'right'
					? arrow + title
					: title + arrow;
		// The buttons that a finger always sees. A pointer sees them when it is over the title.
		const set = c.kind !== 'selection' && !c.fitRows;
		const button =
			set && own.menus && c.menu !== false
				? '<span class="hkg-b" data-menu></span>'
				: set && own.filtering && c.filter !== false && (own.filterDisplay ?? 'menu') !== 'row'
					? '<span class="hkg-b" data-filter></span>'
					: '';
		const given = { ...c.headerAttributes, ...(sort && at === 0 && { 'aria-sort': sort }) };
		const up = titled.get(k) ?? 0;
		return cell(
			c,
			'columnheader',
			inner + button,
			k,
			'',
			undefined,
			undefined,
			given,
			up ? `;margin-top:${-up * line}px;height:${(up + 1) * line}px` : ''
		);
	};
	if (!src.length)
		out = row(
			2,
			rh,
			`<div role="gridcell" aria-colspan="${nCols}">${typeof o.empty === 'string' ? esc(o.empty) : (content.empty?.() ?? '')}</div>`
		);
	const top = own.rowPinning ? (own.pinnedTopRows ?? []) : [],
		bottom = own.rowPinning ? (own.pinnedBottomRows ?? []) : [];
	const footer = (o.footer ?? []).map((values, k) =>
		row(
			count + k + 2,
			rh,
			cs
				.map((c, at) => {
					const x = values[c.id];
					const inner = typeof x === 'function' ? content.footer?.(x, { column: c }) : textOf(x);
					return cell(c, 'gridcell', typeof x === 'function' ? (inner ?? '') : esc(inner), at);
				})
				.join('')
		)
	);
	const feet = [...bottom.map((r, k) => pinned(r, k, 'bottom')), ...footer].join('');
	// The pivot is made from all the rows, after the script of the page starts: its place is empty until then.
	const pivots = own.pivoting && own.pivot;
	if (pivots)
		out = Array.from({ length: Math.min(max, 12) }, (_, k) =>
			row(
				k + 2,
				rh,
				[2, 1, 1]
					.map((x) => `<div role="gridcell" class="hkg-f" style="flex:${x}">${WAIT}</div>`)
					.join('')
			)
		).join('');
	const header = pivots
		? row(1, line, `<div role="columnheader" class="hkg-f" style="flex:1">${WAIT}</div>`)
		: titles +
			row(1, line, cs.map((c, k) => head(c, k)).join('')) +
			top.map((r, k) => pinned(r, k, 'top')).join('');
	const free = titles ? 0 : above;
	/** The fields of the filter row, with no text: their place. */
	const fields =
		below && !pivots
			? `<div style="display:flex;height:${below}px">${cs.map((c, k) => `<div style="${flex(c)}${edges[k]}box-sizing:border-box">${c.kind === 'selection' || c.fitRows || c.filter === false ? '' : '<div class="hkg-i"></div>'}</div>`).join('')}</div>`
			: '';
	return `<div role="${more ? 'treegrid' : 'grid'}" class="hkg-first${fits ? ' hkg-fit' : ''} ${esc(o.class)}" aria-label="${esc(o.label)}" aria-rowcount="${count + 1}" aria-colcount="${nCols}" style="overflow:auto;height:100%;max-height:inherit;display:flex;flex-direction:column${fits ? ';flex-shrink:0' : ''}"><div role="rowgroup" class="hkg-first-head"${!pivots && free ? ` style="padding-top:${free}px"` : ''}>${header}${fields}</div><div role="rowgroup" class="hkg-first-body">${out}</div>${feet && !pivots ? `<div role="rowgroup" class="hkg-first-foot">${feet}</div>` : ''}</div>`;
}
