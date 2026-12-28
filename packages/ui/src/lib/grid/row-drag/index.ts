/**
 * Row dragging. A column of handles from `rowDragHandle()` moves rows: with a mouse, a pen or a finger, with
 * a press on a handle and then on the new place, or with the keyboard. A grid without this module does not
 * load this file.
 */
import type { CellCtx, GridRow, Key, PluginHooks, PluginHost, Renderer } from '../core.js';
import { en, es, type RowDragMessages } from './messages.js';
import {
	ownGroup,
	type Drag,
	type List,
	type RowDragGroup,
	type RowMove,
	type Spot
} from './group.js';

export { rowDragGroup } from './group.js';
export type { RowDragGroup, RowDragMessages, RowMove };
export { en as rowDragEn, es as rowDragEs };

const HANDLE = 'hkg:drag';
/** The move of a pointer that starts a drag, and the distance to a side that scrolls, in px. */
const START = 4,
	EDGE = 36,
	STEP = 14;

/** The column of the handles. */
export function rowDragHandle(options: { width?: number; pin?: 'left' | 'right' } = {}) {
	const { width = 40, pin = 'left' } = options;
	// One column for rows of each type: the types of the rows come from the other columns.
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const cell: Renderer<CellCtx<any>> = (el) => {
		const grip = el.ownerDocument.createElement('span');
		grip.setAttribute('aria-hidden', 'true');
		grip.setAttribute('data-grid-row-handle', '');
		grip.textContent = '⠿';
		grip.style.cssText = 'display:block;cursor:grab;text-align:center;touch-action:none';
		el.append(grip);
		return { update() {}, destroy: () => grip.remove() };
	};
	return {
		id: HANDLE,
		header: '',
		width,
		pin,
		movable: false,
		groupable: false,
		filter: false as const,
		// The column is not a field of the rows.
		accessor: () => undefined,
		cell
	};
}

export type RowDraggingOptions<T> = {
	/** For rows that go between grids and drop areas: see `rowDragGroup`. */
	group?: RowDragGroup<T>;
	/** The name of this list for a screen reader, in a group. The default is the label of the grid. */
	label?: string;
	/** `false` refuses a drop. */
	canDrop?: (move: RowMove<NoInfer<T>>) => boolean;
	messages?: Partial<RowDragMessages>;
};

/** Makes the module with options: `rowDragging={rowDraggingWith({ group })}`. */
export function rowDraggingWith<T>(own: RowDraggingOptions<T>) {
	return (host: PluginHost<T>) => make(host, own);
}

export function rowDragging<T>(host: PluginHost<T>): PluginHooks<T, object> {
	return make<T>(host, {});
}

/** The options of the grid that this module reads. */
type Options<T> = {
	data: unknown;
	onRowMove?: (move: RowMove<T>) => void;
	onItemsChange?: (items: T[]) => void;
	parentKey?: string;
	getChildren?: unknown;
};

function make<T>(host: PluginHost<T>, own: RowDraggingOptions<T>): PluginHooks<T, object> {
	const group = own.group ?? ownGroup<T>();
	const ac = new AbortController();
	const o = () => host.options() as unknown as Options<T>;
	const words = () => ({
		...(host.options().locale?.toLowerCase().startsWith('es') ? es : en),
		...own.messages
	});
	const format = (n: number) => n.toLocaleString(host.options().locale);
	const tree = () => !!(o().parentKey || o().getChildren);
	const items = () => (Array.isArray(o().data) ? (o().data as T[]) : undefined);
	const label = () => own.label ?? host.root.getAttribute('aria-label') ?? '';

	let drag: Drag | undefined;
	let spot: Spot | undefined;
	/** `'pointer'` follows the pointer. `'pick'` waits for the keyboard or a press on the new place. */
	let mode: 'pointer' | 'pick' | undefined;
	let ghost: HTMLElement | undefined;
	let line: HTMLElement | undefined;
	let press: AbortController | undefined;
	let frame = 0;
	let point = { x: 0, y: 0 };

	const entry = (p: number) => host.grid.expansion?.at(p);
	const rowAt = (p: number): T | undefined => {
		const e = entry(p);
		if (e) return e.kind === 'row' ? e.row : undefined;
		return host.source().row(host.at(p));
	};
	/** The name of a row: of its row header, or the text of its first column. */
	const nameOfRow = (index: number) => {
		const column = host.columns().find((c) => c.id !== HANDLE && c.accessorKey);
		return host.rowName(index) || (column ? host.text(index, column) : '');
	};
	const nameAt = (p: number) => {
		const e = entry(p);
		return e?.kind === 'group' ? e.group.label : nameOfRow(host.at(p));
	};
	const rowElement = (p: number) =>
		[...host.root.querySelectorAll<HTMLElement>('[data-grid-body]>.hkg-r')].find(
			(r) => (r as GridRow)._p === p
		);

	/** The field of a column, for a change of the group of a row. */
	const fieldOf = (id: string) => host.columns().find((c) => c.id === id)?.accessorKey;
	/** The values of the groups around a position, and of the position itself when it is a group. */
	function groupValues(p: number): Record<string, unknown> {
		const values: Record<string, unknown> = {};
		let level = Infinity;
		for (let q = p; q >= 0 && level > 1; q--) {
			const e = entry(q);
			if (e?.kind !== 'group' || e.group.level >= level) continue;
			level = e.group.level;
			const field = e.group.field !== undefined && fieldOf(e.group.field);
			if (field) values[field] = e.group.value;
		}
		return values;
	}

	/** A copy of a row with new values, when one of them is not the old one. */
	function patch(row: T, changes: Record<string, unknown>): T {
		const old = row as Record<string, unknown>;
		if (Object.keys(changes).every((k) => Object.is(old[k], changes[k]))) return row;
		return Object.assign(Object.create(Object.getPrototypeOf(row)), row, changes);
	}

	/** The change that a drop at this place makes, or nothing for a place that cannot take the rows. */
	function plan(to: Spot, d: Drag): RowMove<T> | undefined {
		const count = host.grid.count;
		const at = Math.min(to.at, count - 1);
		const rows = d.rows as T[];
		const moving = new Set(rows);
		const e = at >= 0 && to.at < count ? entry(at) : undefined;
		const target = to.at < count ? rowAt(to.at) : undefined;
		const list = items();
		let changes: Record<string, unknown> = {};
		if (host.grid.expansion?.groupBy.length)
			changes = groupValues(e?.kind === 'group' && to.position === 'before' ? at - 1 : at);
		const parent = o().parentKey;
		if (parent && list) {
			const key = (row: T) => host.source().key(list.indexOf(row));
			const above =
				to.position === 'inside' && target
					? key(target)
					: target
						? (target as Record<string, unknown>)[parent]
						: null;
			// A row cannot go inside itself.
			const byKey = new Map<unknown, T>(list.map((row, i) => [host.source().key(i), row]));
			for (let up = above, n = 0; up != null && n <= list.length; n++) {
				const row = byKey.get(up);
				if (!row || moving.has(row)) break;
				up = (row as Record<string, unknown>)[parent];
				if (up != null && moving.has(byKey.get(up)!)) return;
			}
			if (above != null && moving.has(byKey.get(above)!)) return;
			changes[parent] = above;
		}
		if (target && moving.has(target)) return;
		let next: T[] | undefined;
		if (list) {
			next = list.filter((row) => !moving.has(row));
			let i = next.length;
			if (target) i = next.indexOf(target) + (to.position === 'before' ? 0 : 1);
			else if (e?.kind === 'group') {
				// A group takes the rows after its last one.
				const keys = Object.keys(changes);
				const last = next.findLastIndex((row) =>
					keys.every((k) => Object.is((row as Record<string, unknown>)[k], changes[k]))
				);
				if (last >= 0) i = last + 1;
			}
			next.splice(i, 0, ...rows.map((row) => patch(row, changes)));
		}
		const move: RowMove<T> = {
			type: d.source === mine ? 'move' : 'add',
			rows,
			target,
			position: to.position,
			changes: changes as Partial<T>,
			items: next
		};
		return own.canDrop?.(move) === false ? undefined : move;
	}

	/** Gives a change to the application, or writes it to `items`. */
	function commit(move: RowMove<T>) {
		const { onRowMove, onItemsChange } = o();
		if (onRowMove) onRowMove(move);
		else if (move.items) onItemsChange?.(move.items);
	}

	function markLine(spot: Spot | undefined) {
		for (const row of host.root.querySelectorAll('[data-row-drop-target]'))
			row.removeAttribute('data-row-drop-target');
		line?.remove();
		line = undefined;
		if (!spot) return;
		const root = host.root,
			doc = root.ownerDocument,
			box = root.getBoundingClientRect(),
			count = host.grid.count;
		const row = rowElement(Math.min(spot.at, count - 1));
		if (spot.position === 'inside') return void row?.setAttribute('data-row-drop-target', '');
		const body = root.querySelector<HTMLElement>('[data-grid-body]')!.getBoundingClientRect();
		const r = row?.getBoundingClientRect();
		const y = !r ? body.top : spot.position === 'after' || spot.at >= count ? r.bottom : r.top;
		line = doc.createElement('div');
		line.setAttribute('aria-hidden', 'true');
		line.setAttribute('data-grid-drop-line', '');
		line.style.cssText =
			'position:fixed;z-index:2147483646;height:3px;border-radius:var(--hkg-radius,2px);pointer-events:none;' +
			`background:var(--hkg-accent,Highlight);forced-color-adjust:none;left:${box.left}px;width:${root.clientWidth}px;` +
			`top:${Math.min(box.bottom - 3, Math.max(box.top, y - 1.5))}px`;
		doc.body.append(line);
	}

	const mine: List = {
		get element() {
			return host.root;
		},
		get label() {
			return label();
		},
		aim(x, y) {
			const root = host.root,
				r = root.getBoundingClientRect();
			if (x < r.left || x > r.right || y < r.top || y > r.bottom || host.sort()) return;
			const count = host.grid.count;
			const under = root.ownerDocument.elementFromPoint(x, y)?.closest<HTMLElement>('.hkg-r');
			const p = (under as GridRow | null)?._p;
			if (p === undefined || under!.closest('.hkg') !== root) {
				// Below the last row, or an empty grid.
				const body = root.querySelector('[data-grid-body]')!.getBoundingClientRect();
				return y > body.top || !count ? { list: mine, at: count, position: 'before' } : undefined;
			}
			const box = under!.getBoundingClientRect();
			const part = (y - box.top) / box.height;
			const e = entry(p);
			if (e?.kind === 'group') return { list: mine, at: p, position: 'inside' };
			if (tree() && part > 0.3 && part < 0.7) return { list: mine, at: p, position: 'inside' };
			return { list: mine, at: p, position: part < 0.5 ? 'before' : 'after' };
		},
		show: markLine,
		drop(to, d) {
			const move = plan(to, d);
			if (!move) return false;
			if (d.source !== mine) d.remove();
			commit(move);
			return true;
		},
		step(from, by) {
			if (host.sort()) return;
			const count = host.grid.count;
			const at = from ? from.at + by : by < 0 ? count : 0;
			if (at < 0 || at > count) return from;
			if (at < count) rowElement(at)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
			return { list: mine, at, position: entry(at)?.kind === 'group' ? 'inside' : 'before' };
		},
		enter(to, into) {
			if (to.at >= host.grid.count || entry(to.at)?.kind === 'group' || !tree()) return to;
			return { ...to, position: into ? 'inside' : 'before' };
		},
		describe(to) {
			const w = words();
			if (to.at >= host.grid.count) return w.end(label());
			const name = nameAt(to.at);
			return to.position === 'inside'
				? w.inside(name)
				: to.position === 'after'
					? w.after(name)
					: w.before(name);
		},
		scroll(_, y) {
			const root = host.root,
				r = root.querySelector('[data-grid-header]')!.getBoundingClientRect(),
				box = root.getBoundingClientRect();
			const by = y < r.bottom + EDGE ? -STEP : y > box.bottom - EDGE ? STEP : 0;
			const before = root.scrollTop;
			root.scrollTop += by;
			return root.scrollTop !== before;
		}
	};

	/** The rows that a drag of the row at `p` moves: all the selected ones when it is one of them. */
	function take(p: number): Drag | undefined {
		const row = rowAt(p);
		if (row === undefined) return;
		if (host.sort()) return void host.say(words().sorted);
		const selected = host.isSelected(host.at(p)) ? host.grid.selectedRows : [];
		const rows = selected.length > 1 ? selected : [row];
		return {
			source: mine,
			rows,
			name: rows.length > 1 ? words().rows(format(rows.length)) : nameOfRow(host.at(p)),
			remove() {
				const gone = new Set<unknown>(rows);
				commit({
					type: 'remove',
					rows,
					target: undefined,
					position: 'after',
					changes: {},
					items: items()?.filter((r) => !gone.has(r))
				});
			}
		};
	}

	function aim(x: number, y: number) {
		point = { x, y };
		let next: Spot | undefined;
		for (const list of group.lists) if ((next = list.aim(x, y, drag!))) break;
		if (spot && spot.list !== next?.list) spot.list.show(undefined);
		spot = next;
		spot?.list.show(spot);
		if (ghost) ghost.style.transform = `translate(${x + 14}px,${y + 10}px)`;
		if (!frame && spot?.list.scroll) frame = requestAnimationFrame(scroll);
	}
	function scroll() {
		frame = 0;
		// The grid puts its rows after the scroll event, so the mark goes on the next frame.
		if (drag && mode === 'pointer' && spot?.list.scroll?.(point.x, point.y))
			frame = requestAnimationFrame(() => {
				frame = 0;
				aim(point.x, point.y);
			});
	}

	function finish() {
		press?.abort();
		press = undefined;
		cancelAnimationFrame(frame);
		frame = 0;
		spot?.list.show(undefined);
		ghost?.remove();
		for (const row of host.root.querySelectorAll('[data-grid-moving]'))
			row.removeAttribute('data-grid-moving');
		drag = spot = ghost = mode = undefined;
	}
	function cancel() {
		if (!drag) return finish();
		finish();
		host.say(words().cancelled);
	}
	function end() {
		const d = drag,
			to = spot;
		if (!d || !to) return cancel();
		const place = to.list.describe(to, d);
		const active = host.root.contains(host.root.ownerDocument.activeElement);
		finish();
		if (!to.list.drop(to, d)) return host.say(words().cancelled);
		host.say(words().moved(d.name, place));
		// The new list comes after the application or the grid writes it.
		if (active && to.list === mine) {
			const first = host.source().key(items()?.indexOf(d.rows[0] as T) ?? -1);
			requestAnimationFrame(() => {
				const list = items();
				const i = list?.findIndex((_, k) => host.source().key(k) === first) ?? -1;
				if (i >= 0) host.grid.focusRow(first as Key, HANDLE as never);
			});
		}
	}

	function start(p: number, how: 'pointer' | 'pick') {
		const next = take(p);
		if (!next) return false;
		drag = next;
		mode = how;
		rowElement(p)?.setAttribute('data-grid-moving', '');
		if (how === 'pick') {
			spot = { list: mine, at: p, position: 'before' };
			host.say(words().picked(next.name));
			return true;
		}
		const doc = host.root.ownerDocument;
		ghost = doc.createElement('div');
		ghost.setAttribute('aria-hidden', 'true');
		ghost.setAttribute('data-grid-drag', '');
		ghost.textContent = next.name;
		const font = getComputedStyle(host.root);
		ghost.style.cssText =
			'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;padding:6px 12px;' +
			'border-radius:var(--hkg-radius,6px);border:1px solid color-mix(in srgb,CanvasText 25%,transparent);' +
			'background:Canvas;color:CanvasText;box-shadow:0 6px 16px rgb(0 0 0/.2);white-space:nowrap';
		ghost.style.font = font.font;
		ghost.style.colorScheme = font.colorScheme;
		doc.body.append(ghost);
		return true;
	}

	const positionOf = (cell: Element | null) => {
		const row = cell?.closest<HTMLElement>('.hkg-r') as GridRow | null | undefined;
		return row?.closest('.hkg') === host.root ? row._p : undefined;
	};

	function down(event: PointerEvent) {
		if (event.button !== 0 || mode === 'pick') return;
		const handle = (event.target as Element).closest('[data-grid-row-handle]');
		const p = positionOf(handle);
		if (p === undefined) return;
		event.preventDefault();
		event.stopPropagation();
		(handle!.parentElement as HTMLElement).focus({ preventScroll: true });
		press = new AbortController();
		const options = { signal: press.signal, capture: true };
		const doc = host.root.ownerDocument;
		doc.addEventListener(
			'pointermove',
			(e) => {
				if (e.pointerId !== event.pointerId) return;
				if (!drag) {
					if (Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < START) return;
					if (!start(p, 'pointer')) return finish();
				}
				aim(e.clientX, e.clientY);
			},
			options
		);
		doc.addEventListener(
			'pointerup',
			(e) => {
				if (e.pointerId !== event.pointerId) return;
				if (!drag) return finish();
				// The release after a drag is not a press.
				const eat = (click: Event) => {
					click.stopPropagation();
					click.preventDefault();
				};
				doc.addEventListener('click', eat, true);
				setTimeout(() => doc.removeEventListener('click', eat, true));
				end();
			},
			options
		);
		doc.addEventListener('pointercancel', cancel, options);
		doc.addEventListener(
			'keydown',
			(e) => {
				if (e.key !== 'Escape' || !drag) return;
				e.preventDefault();
				e.stopPropagation();
				cancel();
			},
			options
		);
	}

	/** A press on a handle picks its row up. The next press on a row or on a drop area moves it there. */
	function click(event: MouseEvent) {
		const target = event.target as Element;
		if (mode === 'pick') {
			event.preventDefault();
			event.stopPropagation();
			const handle = target.closest('[data-grid-row-handle]');
			const at = handle && positionOf(handle);
			if (at !== undefined && at !== null && rowAt(at) === drag!.rows[0]) return cancel();
			aim(event.clientX, event.clientY);
			return end();
		}
		const handle = target.closest('[data-grid-row-handle]');
		const p = positionOf(handle);
		if (p === undefined) return;
		event.preventDefault();
		event.stopPropagation();
		(handle!.parentElement as HTMLElement).focus({ preventScroll: true });
		if (!start(p, 'pick')) return;
		press = new AbortController();
		// A press outside of the lists ends the move too.
		host.root.ownerDocument.addEventListener(
			'click',
			(e) => {
				if (mode === 'pick' && !host.root.contains(e.target as Node)) {
					aim(e.clientX, e.clientY);
					end();
				}
			},
			{ signal: press.signal, capture: true }
		);
	}

	/** One step of the selected rows or of the row, without a pick. */
	function nudge(p: number, by: number) {
		const d = take(p);
		if (!d) return;
		const moving = new Set(d.rows);
		let at = p + by;
		while (at >= 0 && at < host.grid.count && moving.has(rowAt(at))) at += by;
		if (at < 0 || at >= host.grid.count) return;
		drag = d;
		spot = { list: mine, at, position: by < 0 ? 'before' : 'after' };
		end();
	}

	function key(event: KeyboardEvent, target: HTMLElement, cell: HTMLElement | null) {
		if (mode === 'pick') {
			const d = drag!;
			let handled = true;
			if (event.key === 'Escape') cancel();
			else if (event.key === 'Enter' || event.key === ' ') end();
			else if (event.key === 'Tab') {
				const lists = group.lists;
				const by = event.shiftKey ? -1 : 1;
				const list = lists[(lists.indexOf(spot!.list) + by + lists.length) % lists.length];
				const next = list.step
					? list.step(undefined, 1, d)
					: { list, at: 0, position: 'inside' as const };
				if (next) show(next);
			} else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
				const next = spot!.list.step?.(spot, event.key === 'ArrowUp' ? -1 : 1, d);
				if (next) show(next);
			} else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
				const into = (event.key === 'ArrowRight') !== host.geometry.rtl;
				const next = spot!.list.enter?.(spot!, into, d);
				if (next) show(next);
			} else handled = false;
			if (handled) event.preventDefault();
			return handled;
		}
		const p = positionOf(cell);
		if (p === undefined || target !== cell) return false;
		if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
			event.preventDefault();
			nudge(p, event.key === 'ArrowUp' ? -1 : 1);
			return true;
		}
		if (
			(event.key === 'Enter' || event.key === ' ') &&
			cell.querySelector('[data-grid-row-handle]')
		) {
			event.preventDefault();
			start(p, 'pick');
			return true;
		}
		return false;
	}
	function show(next: Spot) {
		if (spot && spot.list !== next.list) spot.list.show(undefined);
		spot = next;
		// The focus moves the grid to the row, so the mark goes on the next frame.
		requestAnimationFrame(() => {
			if (spot === next) next.list.show(next);
		});
		host.say(next.list.describe(next, drag!));
	}

	let listening = false;
	return {
		api: {},
		key,
		cell(cell, index, _, column) {
			if (column.id === HANDLE) cell.setAttribute('aria-label', words().handle(nameOfRow(index)));
		},
		head(cell, column) {
			if (column.id !== HANDLE || cell.querySelector('.hkg-sr')) return;
			const name = cell.ownerDocument.createElement('span');
			name.className = 'hkg-sr';
			name.textContent = words().column;
			cell.append(name);
		},
		chrome() {
			if (listening) return;
			listening = true;
			// The grid is not ready while it makes itself.
			queueMicrotask(() => {
				if (ac.signal.aborted) return;
				group.lists.push(mine);
				const options = { signal: ac.signal, capture: true };
				host.root.addEventListener('pointerdown', down, options);
				host.root.addEventListener('click', click, options);
			});
		},
		destroy() {
			finish();
			ac.abort();
			const at = group.lists.indexOf(mine);
			if (at >= 0) group.lists.splice(at, 1);
		}
	};
}
