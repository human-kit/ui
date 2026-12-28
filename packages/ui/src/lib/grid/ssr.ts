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
/** The HTML of the snippets of the application, on the server. `undefined`: the text of the value takes its place. */
export type FirstContent<T> = {
	cell?(column: ColumnDef<T>, ctx: CellCtx<T>): string | undefined;
	header?(column: ColumnDef<T>, ctx: HeaderCtx<T>): string | undefined;
	section?(ctx: { row: T; key: Key }): string | undefined;
	checkbox?(ctx: CheckboxCtx): string | undefined;
	empty?(): string | undefined;
};
// The look of the grid, in the layer where a class of the application wins. It is there before the script of the page.
const FIRST_CSS =
	'@layer base{:where(.hkg-first .hkg-r,.hkg-first .hkg-head){background:var(--hkg-bg,Canvas)}' +
	':where(.hkg-first .hkg-f){padding-inline:8px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;align-content:center}' +
	':where(.hkg-first .hkg-f[data-pinned]){background:var(--hkg-pin-bg,var(--hkg-bg,Canvas))}' +
	':where(.hkg-first .hkg-cb[data-custom]){display:flex;align-items:center;justify-content:center;width:100%;height:100%}' +
	':where(.hkg-first .hkg-cb:not([data-custom])){display:inline-block;width:16px;height:16px;box-sizing:border-box;border:1.5px solid currentColor;border-radius:var(--hkg-radius,3px);vertical-align:middle}}';
/** The first HTML, with the final widths and the content of the snippets, so nothing moves on hydration. */
export function renderToString<T>(
	o: GridOptions<T>,
	max = 30,
	content: FirstContent<T> = {}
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
		extra: GridAttributes = {}
	) => {
		const given = role === 'columnheader' ? c.headerClass : c.class;
		const own = typeof given === 'function' ? row !== undefined && given(row) : given;
		const pinned = c.pin
			? ` data-pinned="${c.pin}"${cs[k + (c.pin === 'left' ? 1 : -1)]?.pin === c.pin ? '' : ' data-pin-edge="true"'}`
			: '';
		return `<div role="${role}" class="hkg-f${names(own, extra.class)}"${more}${attributes(extra)} data-column="${esc(c.id)}"${pinned} aria-colindex="${k + 1}" style="${room}${edges[k]}box-sizing:border-box${c.align === 'right' ? ';text-align:end' : c.align === 'center' ? ';text-align:center' : ''}${o.rowHeight === 'auto' ? ';align-content:normal;white-space:normal' : ''}${styled(extra)}">${inner}</div>`;
	};
	const box = (ctx: CheckboxCtx) =>
		`<span class="hkg-cb" aria-hidden="true"${content.checkbox ? ' data-custom="true"' : ''}>${content.checkbox?.(ctx) ?? ''}</span>`;
	const chosen = new Set(o.selectedKeys);
	const row = (
		i: number,
		h: number,
		inner: string,
		more = '',
		own = '',
		given: GridAttributes = {}
	) =>
		`<div role="row" aria-rowindex="${i}"${more}${attributes(given)} class="hkg-r${names(own, given.class)}" style="display:flex;height:${h}px;box-sizing:border-box${styled(given)}">${inner}</div>`;
	const by =
			o.sort && !o.manualSort && !o.isSection
				? columns.find((c) => c.id === o.sort!.column)
				: undefined,
		n = src.length;
	const get = (i: number) => {
		const r = src.row(i);
		return !by || r === undefined
			? null
			: by.sortValue
				? by.sortValue(r)
				: by.accessor
					? by.accessor(r)
					: src.value(i, by.accessorKey ?? by.id);
	};
	let order = by
		? sortIndex(
				Uint32Array.from({ length: n }, (_, i) => i),
				get,
				o.sort!.direction === 'descending',
				o.locale
			)
		: null;
	if (more) order = more.view(order);
	const count = order ? order.length : n;
	// What the modules add to the header at mount: each one knows its own height, so nothing moves then.
	let above = 0,
		below = 0;
	const own = o as { headerGroups?: Reserves; filtering?: Reserves };
	for (const module of [own.headerGroups, own.filtering]) {
		const [top, bottom] = module?.reserve?.(o) ?? [0, 0];
		above += top;
		below += bottom;
	}
	const spanning = cs.some((c) => c.colSpan);
	let out = '';
	for (let p = 0; p < Math.min(max, count); p++) {
		const i = order ? order[p] : p;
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
			out += row(
				p + 2,
				rh,
				`<div role="gridcell" aria-colspan="${nCols}">${esc(
					more.text(
						i,
						cs.find((c) => c.kind !== 'selection')!
					)
				)}</div>`,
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
					const x = mine
						? more!.text(i, c)
						: r === undefined
							? ''
							: c.accessor
								? c.accessor(r)
								: src.value(i, c.accessorKey ?? c.id);
					const text = () => {
						if (c.format && r !== undefined && !mine) return c.format(x, r);
						if (x == null) return '';
						if (x instanceof Date) return x.toLocaleDateString(o.locale);
						return typeof x === 'boolean' && o.messages ? o.messages[x ? 'yes' : 'no'] : String(x);
					};
					const key = src.key(i);
					const ctx = () =>
						({
							row: r,
							value: x,
							id: c.id,
							column: c,
							key,
							index: p,
							selected: chosen.has(key)
						}) as CellCtx<T>;
					const inner =
						c.kind === 'selection'
							? o.selectionMode && o.selectionMode !== 'none' && r !== undefined
								? box({ checked: chosen.has(key), disabled: false, header: false, key })
								: ''
							: ((r !== undefined && !mine ? content.cell?.(c, ctx()) : undefined) ?? esc(text()));
					return cell(
						c,
						c.rowHeader ? 'rowheader' : 'gridcell',
						inner,
						k,
						width > 1 ? ` aria-colspan="${width}"` : '',
						width > 1 ? flexes(cs.slice(k, k + width)) : undefined,
						r,
						r === undefined ? undefined : o.cellAttributes?.(ctx())
					);
				})
				.join(''),
			level + (r !== undefined && chosen.has(src.key(i)) ? ' data-selected="true"' : ''),
			r === undefined ? '' : o.rowClass?.(r),
			r === undefined ? undefined : o.rowAttributes?.(r, p)
		);
	}
	const head = (c: ColumnDef<T>, k: number) => {
		const sort = o.sort?.column === c.id ? o.sort.direction : undefined;
		const inner =
			c.kind === 'selection'
				? o.selectionMode === 'multiple'
					? box({ checked: false, disabled: false, header: true, key: undefined })
					: ''
				: (content.header?.(c, { column: c, sort, id: c.id }) ?? esc(c.header ?? c.id));
		const given = { ...c.headerAttributes, ...(sort && { 'aria-sort': sort }) };
		return cell(c, 'columnheader', inner, k, '', undefined, undefined, given);
	};
	if (!src.length)
		out = row(
			2,
			rh,
			`<div role="gridcell" aria-colspan="${nCols}">${typeof o.empty === 'string' ? esc(o.empty) : (content.empty?.() ?? '')}</div>`
		);
	return `<div role="${more ? 'treegrid' : 'grid'}" class="hkg hkg-first ${esc(o.class)}" aria-label="${esc(o.label)}" aria-rowcount="${count + 1}" aria-colcount="${nCols}" style="overflow:auto;height:100%;max-height:inherit"><style>${FIRST_CSS}</style><div role="rowgroup" class="hkg-head"${above || below ? ` style="padding:${above}px 0 ${below}px"` : ''}>${row(1, o.headerHeight ?? rh, cs.map((c, k) => head(c, k)).join(''))}</div><div role="rowgroup" class="hkg-body">${out}</div></div>`;
}
