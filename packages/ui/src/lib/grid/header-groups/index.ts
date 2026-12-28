/**
 * Titles for groups of columns, in rows above the header. A group can collapse, move and change its width. A
 * grid without this module does not load this file.
 */
import type { GridGeometry, GridOptions, PluginHooks, PluginHost, Width } from '../core.js';
import { arrangementOf } from '../columns/arrange.js';
import { gridStyles } from '../style-sheets.js';
import type { ColumnGroupDef } from '../types.js';
import { en, es, type HeaderGroupMessages } from './messages.js';

export type { ColumnGroupDef, HeaderGroupMessages };
export { en as headerGroupsEn, es as headerGroupsEs };

type Def = ColumnGroupDef<string, string>;
type Options = {
	columnGroups?: readonly Def[];
	collapsedColumnGroups?: readonly string[];
	defaultCollapsedColumnGroups?: readonly string[];
	onCollapsedColumnGroupsChange?: (ids: string[]) => void;
};
type Laid = GridGeometry['columns'][number];
type Segment = {
	key: string;
	id: string;
	level: number;
	/** The positions of the first and the last column among the visible ones. */
	from: number;
	to: number;
};
type Condition = [group: string, show: 'open' | 'closed'];

const STYLES = [
	':where(.hkg-gr){inset-inline-start:0;width:100%;pointer-events:none}',
	// The row of the headers is after these rows in the page, and only its cells take the pointer.
	':where(.hkg-gr~.hkg-r:not(.hkg-gr)){pointer-events:none}',
	':where(.hkg-gr~.hkg-r:not(.hkg-gr)>.hkg-c){pointer-events:auto}',
	// The header of the columns is above the groups, so that a pinned header covers the groups that scroll
	// below it. A row is a layer of its own, so the order is of the rows.
	// It must stay clear, also when the application gives a background to its rows.
	'.hkg-gr~.hkg-r:not(.hkg-gr,[data-grid-pinned-row]){z-index:2;background:none!important}',
	':where(.hkg-gr>.hkg-c){background:var(--hkg-bg,Canvas);pointer-events:auto;font-weight:600}',
	// A line under each group, as wide as its texts. A line between two groups would stop at the titles.
	':where(.hkg-gr>.hkg-c:not(:empty)){background:linear-gradient(color-mix(in srgb,CanvasText 22%,transparent),color-mix(in srgb,CanvasText 22%,transparent)) bottom/calc(100% - 16px) 1px no-repeat,var(--hkg-bg,Canvas)}',
	'@media (forced-colors:active){:where(.hkg-gr>.hkg-c:not(:empty)){border-block-end:1px solid}}',
	':where(.hkg-gl){position:relative;display:inline-flex;align-items:center;gap:4px;max-width:100%;vertical-align:top}',
	':where(.hkg-gln){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
	':where(.hkg-gt){flex:none;display:inline-grid;place-items:center;width:22px;height:22px;padding:0;border:0;border-radius:var(--hkg-radius,4px);background:none;color:inherit;font:inherit;cursor:pointer}',
	':where(.hkg-gt:hover){background:color-mix(in srgb,CanvasText 10%,transparent)}',
	':where(.hkg-gt)::before{content:"";width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;rotate:-45deg}',
	':where([aria-expanded=true] .hkg-gt)::before{rotate:135deg}',
	':where([dir=rtl] [aria-expanded=false] .hkg-gt)::before{rotate:135deg}',
	':where([dir=rtl] [aria-expanded=true] .hkg-gt)::before{rotate:-45deg}',
	':where(.hkg-gr-rs){position:absolute;inset-block:0;inset-inline-end:0;width:8px;cursor:col-resize;touch-action:none}',
	':where(.hkg-gr-rs:hover){background:color-mix(in srgb,var(--hkg-accent,Highlight) 60%,transparent)}',
	'@media (pointer:coarse){:where(.hkg-gt){width:32px;height:32px}:where(.hkg-gr-rs){width:20px}}'
];
const adoptStyles = gridStyles(...STYLES);

/** Makes the module with its own texts. */
export function headerGroupsWith(own: { messages?: Partial<HeaderGroupMessages> }) {
	return Object.assign(<T>(host: PluginHost<T>) => make(host, own.messages), { reserve, titles });
}

export const headerGroups = Object.assign(
	<T>(host: PluginHost<T>): PluginHooks<T, object> => make(host, undefined),
	{ reserve, titles }
);

/** For the HTML of the server: the height of the titles of the groups, above the titles of the columns. */
function reserve(o: Pick<GridOptions<never>, 'headerHeight' | 'rowHeight'> & Options) {
	const depth = (groups: Def['columns'] = []): number =>
		Math.max(
			0,
			...groups.map((g) => (typeof g === 'object' && 'columns' in g ? 1 + depth(g.columns) : 0))
		);
	const line = o.headerHeight ?? (typeof o.rowHeight === 'number' ? o.rowHeight : 32);
	return [depth(o.columnGroups) * line, 0] as const;
}

/** For the HTML of the server: the titles of each level, for runs of the columns that show. */
function titles(o: Options, ids: string[]) {
	const levels: Map<string, { id: string; title: string }>[] = [];
	const walk = (group: Def, level: number): string[] => {
		const own = group.columns.flatMap((child) => {
			if (typeof child === 'string') return [child];
			return 'columns' in child ? walk(child, level + 1) : [child.column];
		});
		levels[level] ??= new Map();
		for (const id of own) levels[level].set(id, { id: group.id, title: group.header ?? group.id });
		return own;
	};
	for (const group of o.columnGroups ?? []) walk(group, 0);
	return levels.map((level) => {
		const runs: { id: string | undefined; title: string | undefined; size: number }[] = [];
		for (const id of ids) {
			const group = level.get(id),
				last = runs.at(-1);
			if (last && group && last.id === group.id) last.size++;
			else runs.push({ id: group?.id, title: group?.title, size: 1 });
		}
		return runs.map((run) => [run.title, run.size] as const);
	});
}

function make<T>(
	host: PluginHost<T>,
	messages: Partial<HeaderGroupMessages> | undefined
): PluginHooks<T, object> {
	const o = () => host.options() as GridOptions<T> & Options;
	const arrangement = arrangementOf(host);
	const words = () => ({ ...(o().locale?.toLowerCase().startsWith('es') ? es : en), ...messages });
	let collapsed = new Set(o().collapsedColumnGroups ?? o().defaultCollapsedColumnGroups);
	let signature = '';
	let depth = 0;
	let collapsible = new Set<string>();
	let conditions = new Map<string, Condition[]>();
	let segments: Segment[] = [];
	const rows: HTMLElement[] = [];
	const cells = new Map<string, HTMLElement>();
	const ac = new AbortController();
	let listening = false;
	/** The horizontal scroll. */
	let scroll = 0;

	/** Reads the definitions. `false` when they did not change. */
	function read(defs: readonly Def[]): boolean {
		const next = JSON.stringify(defs);
		if (next === signature) return false;
		signature = next;
		const paths = new Map<string, string[]>(),
			titles = new Map<string, string>();
		collapsible = new Set();
		conditions = new Map();
		depth = 0;
		const walk = (group: Def, path: string[], when: Condition[]) => {
			titles.set(group.id, group.header ?? group.id);
			const own = [...path, group.id];
			depth = Math.max(depth, own.length);
			for (const child of group.columns) {
				const show = typeof child === 'string' ? undefined : child.show;
				if (show) collapsible.add(group.id);
				const rules: Condition[] = show ? [...when, [group.id, show]] : when;
				if (typeof child !== 'string' && 'columns' in child) walk(child, own, rules);
				else {
					const column = typeof child === 'string' ? child : child.column;
					paths.set(column, own);
					conditions.set(column, rules);
				}
			}
		};
		for (const group of defs) walk(group, [], []);
		arrangement.paths = paths;
		arrangement.titles = titles;
		return true;
	}
	read(o().columnGroups ?? []);

	const lineHeight = () => {
		const row = o().rowHeight;
		return o().headerHeight ?? (typeof row === 'number' ? row : 32);
	};
	const geometry = () => host.geometry;
	const shows = (id: string) =>
		(conditions.get(id) ?? []).every(([group, show]) => collapsed.has(group) === (show !== 'open'));
	const titleOf = (id: string) => arrangement.renamed.get(id) ?? arrangement.titles.get(id) ?? id;
	const find = (selector: string) => host.root.querySelector<HTMLElement>(selector);
	const groupCell = (id: string) => find(`[data-grid-colgroup="${CSS.escape(id)}"]`);
	const leaf = (column: string) =>
		find(`[data-grid-header] [role=columnheader][data-column="${CSS.escape(column)}"]`);

	function setCollapsed(next: Set<string>) {
		collapsed = next;
		host.relay();
	}
	function toggle(id: string) {
		if (!collapsible.has(id)) return;
		const next = new Set(collapsed);
		if (!next.delete(id)) next.add(id);
		setCollapsed(next);
		o().onCollapsedColumnGroupsChange?.([...next]);
	}

	// ───── the rows of the groups ─────
	function segmentsOf(columns: readonly Laid[]): Segment[] {
		const { start, end } = geometry();
		const part = (k: number) => (k < start ? 0 : k >= columns.length - end ? 2 : 1);
		const result: Segment[] = [],
			count = new Map<string, number>();
		for (let level = 0; level < depth; level++) {
			let open: Segment | undefined;
			columns.forEach((c, k) => {
				const id = arrangement.pathOf(c.id)[level];
				if (id === undefined) return void (open = undefined);
				if (open && open.id === id && part(open.to) === part(k)) return void (open.to = k);
				const n = count.get(id) ?? 0;
				count.set(id, n + 1);
				result.push((open = { key: `${id}\u0000${n}`, id, level, from: k, to: k }));
			});
		}
		return result;
	}

	const resizable = (segment: Segment) => {
		const own = geometry().columns.slice(segment.from, segment.to + 1);
		const ids = new Set(own.map((c) => c.id));
		return host.columns().filter((c) => ids.has(c.id) && c.resizable && c.width === undefined);
	};

	/** Changes the widths of the columns of a segment, in proportion to the widths that they have. */
	function resizer(segment: Segment) {
		const laid = new Map(geometry().columns.map((c) => [c.id, c.w]));
		const own = resizable(segment).map((c) => ({ c, w: laid.get(c.id)! }));
		const total = own.reduce((sum, x) => sum + x.w, 0);
		return (by: number) => {
			const widths = new Map<string, Width>(host.grid.columnWidths);
			for (const { c, w } of own) {
				const next = (w * (total + by)) / total;
				widths.set(
					c.id,
					Math.round(Math.min(c.maxWidth ?? Infinity, Math.max(c.minWidth ?? 60, next)))
				);
			}
			host.grid.setColumnWidths(widths);
			return widths;
		};
	}
	function resized(widths: Map<string, Width> | undefined) {
		if (!widths) return;
		o().onColumnWidthsChange?.(widths as never);
		o().onColumnResizeEnd?.(widths as never);
	}

	function makeCell(segment: Segment): HTMLElement {
		const doc = host.root.ownerDocument;
		const cell = doc.createElement('div');
		cell.className = 'hkg-c';
		cell.tabIndex = -1;
		cell.setAttribute('role', 'columnheader');
		cell.setAttribute('data-grid-colgroup', segment.id);
		// The grid does not take the focus away when it puts its columns in place again.
		cell.setAttribute('data-grid-keep', '');
		const label = cell.appendChild(doc.createElement('span'));
		label.className = 'hkg-gl';
		label.appendChild(doc.createElement('span')).className = 'hkg-gln';
		return cell;
	}

	function fillCell(cell: HTMLElement, segment: Segment) {
		const { columns, start, end, width } = geometry();
		const first = columns[segment.from],
			last = columns[segment.to];
		const w = last.x + last.w - first.x;
		const side =
			segment.from < start ? 'left' : segment.from >= columns.length - end ? 'right' : '';
		const at = side === 'left' ? first.edge : side === 'right' ? width - last.edge - w : first.x;
		cell.style.insetInlineStart = `${at}px`;
		cell.style.width = `${w}px`;
		cell.style.lineHeight = `${lineHeight() - 1}px`;
		if (side) cell.setAttribute('data-pinned', side);
		else {
			cell.removeAttribute('data-pinned');
			cell.style.transform = '';
		}
		const title = titleOf(segment.id);
		cell.setAttribute('aria-label', title);
		cell.setAttribute('aria-colindex', String(segment.from + 1));
		cell.setAttribute('aria-colspan', String(segment.to - segment.from + 1));
		cell.toggleAttribute('data-grid-draggable', arrangement.movable);
		const label = cell.firstElementChild as HTMLElement & { _wide?: number };
		// A new title or a new width: the grid measures the title again.
		label._wide = undefined;
		label.firstElementChild!.textContent = title;
		let button = label.querySelector('button');
		if (collapsible.has(segment.id)) {
			const open = !collapsed.has(segment.id);
			cell.setAttribute('aria-expanded', String(open));
			if (!button) {
				button = label.appendChild(cell.ownerDocument.createElement('button'));
				button.type = 'button';
				button.className = 'hkg-gt';
				button.tabIndex = -1;
			}
			button.setAttribute(
				'aria-label',
				open ? words().collapseGroup(title) : words().expandGroup(title)
			);
		} else {
			cell.removeAttribute('aria-expanded');
			button?.remove();
		}
		let handle = cell.querySelector<HTMLElement>('.hkg-gr-rs');
		if (resizable(segment).length) {
			if (!handle) {
				handle = cell.appendChild(cell.ownerDocument.createElement('span'));
				handle.className = 'hkg-gr-rs hkg-rs';
				handle.setAttribute('aria-hidden', 'true');
			}
		} else handle?.remove();
	}

	/** Draws the rows of the groups above the header. */
	function draw() {
		const head = find('[data-grid-header]');
		const header = head?.querySelector<HTMLElement>(':scope>.hkg-r:not(.hkg-gr)');
		if (!head || !header) return;
		const doc = head.ownerDocument,
			line = lineHeight(),
			focused = doc.activeElement as HTMLElement | null;
		if (depth) adoptStyles(host.root);
		while (rows.length > depth) rows.pop()!.remove();
		while (rows.length < depth) {
			const row = doc.createElement('div');
			row.className = 'hkg-r hkg-gr';
			// Inline, so that it wins over the styles of the rows.
			row.style.cssText = 'position:absolute;z-index:1;background:none;border:0';
			row.setAttribute('role', 'row');
			head.insertBefore(row, header);
			rows.push(row);
		}
		segments = segmentsOf(geometry().columns);
		const wanted = new Set(segments.map((s) => s.key));
		for (const [key, cell] of cells)
			if (!wanted.has(key)) {
				cell.remove();
				cells.delete(key);
			}
		const places = rows.map(() => 0);
		for (const segment of segments) {
			let cell = cells.get(segment.key);
			if (!cell) cells.set(segment.key, (cell = makeCell(segment)));
			fillCell(cell, segment);
			const row = rows[segment.level],
				place = places[segment.level]++;
			if (row.children[place] !== cell) row.insertBefore(cell, row.children[place] ?? null);
		}
		rows.forEach((row, level) => {
			row.style.top = `${level * line}px`;
			row.style.height = `${line}px`;
			row.setAttribute('aria-rowindex', String(level + 1));
		});
		if (depth) header.setAttribute('aria-rowindex', String(depth + 1));
		if (focused?.isConnected && doc.activeElement !== focused && head.contains(focused))
			focused.focus({ preventScroll: true });
		stick();
	}

	/** The title of a wide group stays in view while the user scrolls. */
	function stick() {
		const { columns, start, end, width } = geometry();
		if (!columns.length) return;
		let lead = 0,
			tail = 0;
		for (let k = 0; k < start; k++) lead += columns[k].w;
		for (let k = columns.length - end; k < columns.length; k++) tail += columns[k].w;

		for (const segment of segments) {
			const cell = cells.get(segment.key)!;
			if (cell.hasAttribute('data-pinned')) continue;
			const label = cell.firstElementChild as HTMLElement & { _at?: number; _wide?: number };
			const x = columns[segment.from].x,
				w = columns[segment.to].x + columns[segment.to].w - x;
			// Not past the end of the group, and not past the end of the view. The width of the title is read
			// one time, because a read in each frame of a scroll makes the browser lay out the page.
			const start = Math.max(0, scroll + lead - x);
			const room = start ? w - (label._wide ??= label.offsetWidth) - 16 : 0;
			const by = Math.max(0, Math.min(room, start, scroll + width - tail - x - 40));
			if (label._at === by) continue;
			label._at = by;
			label.style.insetInlineStart = by ? `${by}px` : '';
		}
	}

	// ───── pointer and keyboard ─────
	function listen() {
		if (listening) return;
		listening = true;
		const root = host.root,
			signal = ac.signal;
		let frame = 0;
		root.addEventListener(
			'scroll',
			() => {
				// Before the listener of the grid, which writes: here a read is free. A vertical scroll moves
				// no title.
				const next = Math.abs(root.scrollLeft);
				if (next === scroll) return;
				scroll = next;
				frame ||= requestAnimationFrame(() => {
					frame = 0;
					stick();
				});
			},
			{ passive: true, capture: true, signal }
		);
		root.addEventListener(
			'click',
			(event) => {
				const button = (event.target as Element).closest('.hkg-gt');
				const id = button?.closest('[data-grid-colgroup]')?.getAttribute('data-grid-colgroup');
				if (id == null || button!.closest('.hkg') !== root) return;
				event.stopPropagation();
				const cell = button!.closest<HTMLElement>('[data-grid-colgroup]')!;
				cell.focus({ preventScroll: true });
				toggle(id);
			},
			{ signal }
		);
		root.addEventListener(
			'pointerdown',
			(event) => {
				const handle = (event.target as Element).closest<HTMLElement>('.hkg-gr-rs');
				if (!handle || event.button !== 0 || handle.closest('.hkg') !== root) return;
				const id = handle.parentElement!.getAttribute('data-grid-colgroup')!;
				const segment = segments.find((s) => cells.get(s.key) === handle.parentElement);
				if (!segment || id !== segment.id) return;
				event.preventDefault();
				event.stopPropagation();
				const change = resizer(segment),
					sign = geometry().rtl ? -1 : 1,
					doc = root.ownerDocument,
					on = new AbortController();
				let widths: Map<string, Width> | undefined;
				let next = 0,
					pending = 0;
				doc.addEventListener(
					'pointermove',
					(e) => {
						next = (e.clientX - event.clientX) * sign;
						pending ||= requestAnimationFrame(() => {
							pending = 0;
							widths = change(next);
						});
					},
					{ signal: on.signal }
				);
				const end = () => {
					on.abort();
					if (pending) {
						cancelAnimationFrame(pending);
						widths = change(next);
					}
					resized(widths);
				};
				doc.addEventListener('pointerup', end, { signal: on.signal });
				doc.addEventListener('pointercancel', end, { signal: on.signal });
			},
			{ signal, capture: true }
		);
	}

	/** The header cell of the column that follows or comes before a segment, at the same level. */
	function beside(segment: Segment, by: 1 | -1) {
		const k = by > 0 ? segment.to + 1 : segment.from - 1;
		const column = geometry().columns[k];
		if (!column) return;
		const other = segments.find((s) => s.level === segment.level && s.from <= k && s.to >= k);
		if (other) return cells.get(other.key)!.focus();
		host.grid.focus(-1, column.id);
	}

	return {
		columns(list) {
			const next = arrangement.apply(list as never) as unknown as typeof list;
			return next.filter((c) => shows(c.id));
		},
		headSize: () => depth * lineHeight(),
		count: () => [depth, 0, 0, 0],
		head(cell, column) {
			// A column with fewer groups takes the rows of the groups that it does not have.
			const level = depth ? arrangement.pathOf(column.id).length : 0,
				line = lineHeight();
			cell.style.top = level ? `${level * line}px` : '';
			cell.style.height = level ? `calc(100% - ${level * line}px)` : '';
			if (depth && !cell.hasAttribute('data-filter-row'))
				cell.style.lineHeight = `${(depth - level + 1) * line - 1}px`;
		},
		laid: draw,
		chrome() {
			listen();
			draw();
		},
		key(event, target, cell) {
			const id = target.getAttribute('data-grid-colgroup');
			const key = event.key,
				plain = !event.ctrlKey && !event.metaKey && !event.altKey;
			if (id === null) {
				// From the header of a column up to its group.
				const column = cell?.getAttribute('data-column');
				if (key !== 'ArrowUp' || !plain || event.shiftKey || !column) return false;
				if (cell!.getAttribute('role') !== 'columnheader') return false;
				const k = geometry().columns.findIndex((c) => c.id === column);
				const above = segments.filter((s) => s.from <= k && s.to >= k).pop();
				if (!above) return false;
				event.preventDefault();
				cells.get(above.key)!.focus();
				return true;
			}
			const segment = segments.find((s) => cells.get(s.key) === target);
			if (!segment || !plain) return false;
			const sign = geometry().rtl ? -1 : 1;
			if (key === 'Enter' || key === ' ') toggle(id);
			else if (key === 'ArrowLeft' || key === 'ArrowRight') {
				const by = ((key === 'ArrowRight' ? 1 : -1) * sign) as 1 | -1;
				if (event.shiftKey) resized(resizer(segment)(by * 10 * sign * sign));
				else beside(segment, by);
			} else if (key === 'ArrowUp' && !event.shiftKey) {
				const path = arrangement.pathOf(geometry().columns[segment.from].id);
				if (segment.level) groupCell(path[segment.level - 1])?.focus();
			} else if (key === 'ArrowDown' && !event.shiftKey) {
				const column = geometry().columns[segment.from].id;
				const next = arrangement.pathOf(column)[segment.level + 1];
				if (next !== undefined) groupCell(next)?.focus();
				else if (leaf(column)) leaf(column)!.focus();
				else host.grid.focus(-1, column);
			} else return false;
			event.preventDefault();
			return true;
		},
		update(changed) {
			const next = changed as Partial<Options>;
			let again = false;
			if ('columnGroups' in next) again = read(next.columnGroups ?? []);
			if ('collapsedColumnGroups' in next) {
				const ids = next.collapsedColumnGroups ?? [];
				if (ids.length !== collapsed.size || ids.some((id) => !collapsed.has(id))) {
					collapsed = new Set(ids);
					again = true;
				}
			}
			if (again) host.relay();
			return undefined;
		},
		api: {},
		destroy() {
			ac.abort();
			rows.forEach((row) => row.remove());
		}
	};
}
