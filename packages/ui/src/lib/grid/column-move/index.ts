/**
 * Column moves. The user drags a header with a mouse, a pen or a long press, or presses
 * `Ctrl`/`Cmd`+`Shift`+arrows on it. A grid without this module does not load this file.
 */
import type { PluginHooks, PluginHost } from '../core.js';
import { arrangementOf, type Block, type Side } from '../columns/arrange.js';
import { dragHubOf, type DragItem, type DropZone } from '../columns/drag.js';
import { en, es, type ColumnMoveMessages } from './messages.js';

export type { ColumnMoveMessages };
export { en as columnMoveEn, es as columnMoveEs };

/** The distance to a side of the scrolled columns at which the grid scrolls during a drag, in px. */
const EDGE = 40,
	STEP = 12;

export type ColumnMoveOptions = { messages?: Partial<ColumnMoveMessages> };

/** Makes the module with its own texts: `columnMoving={columnMovingWith({ messages })}`. */
export function columnMovingWith(own: ColumnMoveOptions) {
	return <T>(host: PluginHost<T>) => make(host, own);
}

export function columnMoving<T>(host: PluginHost<T>): PluginHooks<T, object> {
	return make(host, {});
}

function make<T>(host: PluginHost<T>, own: ColumnMoveOptions): PluginHooks<T, object> {
	const arrangement = arrangementOf(host);
	arrangement.movable = true;
	const hub = dragHubOf(host);
	const words = () => ({
		...(host.options().locale?.toLowerCase().startsWith('es') ? es : en),
		...own.messages
	});
	let off: (() => void)[] = [];
	let line: HTMLElement | undefined;
	let target: { before: Block | undefined; side: Side } | undefined;
	let pointer = { x: 0, y: 0 };
	let item: DragItem | undefined;
	let frame = 0;
	let speed = 0;

	const geometry = () => host.geometry;
	const nameOf = (block: Block) => {
		const c = block.columns[0];
		return block.group
			? (arrangement.titles.get(block.id) ?? block.id)
			: (c.header ?? c.textValue ?? c.id);
	};
	const find = ({ id, group }: DragItem) => {
		const found = arrangement.siblings(id, group);
		return { ...found, moved: found.blocks[found.index] as Block | undefined };
	};
	/** The distance of a column from the start side of the grid, on the screen. */
	function offset(k: number) {
		const { columns, start, end, width, scroll } = geometry();
		const c = columns[k];
		return k < start ? c.edge : k >= columns.length - end ? width - c.edge - c.w : c.x - scroll;
	}
	/** The start and the end of the visible columns of a block on the screen. */
	function span(block: Block): [number, number] | undefined {
		const ids = new Set(block.columns.map((c) => c.id));
		let from = Infinity,
			to = -Infinity;
		geometry().columns.forEach((c, k) => {
			if (!ids.has(c.id)) return;
			from = Math.min(from, offset(k));
			to = Math.max(to, offset(k) + c.w);
		});
		return from < to ? [from, to] : undefined;
	}

	/** Finds the place under the pointer and shows the drop line there. */
	function aim(): boolean {
		const root = host.root,
			rect = root.getBoundingClientRect(),
			{ x, y } = pointer;
		if (!item || x < rect.left || x > rect.right || y < rect.top - 24 || y > rect.bottom)
			return false;
		const { blocks, moved, depth } = find(item);
		if (!moved) return false;
		const { columns, start, end, width, rtl } = geometry();
		const at = rtl ? rect.right - root.clientLeft - x : x - rect.left - root.clientLeft;
		let lead = 0,
			tail = 0;
		for (let k = 0; k < start; k++) lead += columns[k].w;
		for (let k = columns.length - end; k < columns.length; k++) tail += columns[k].w;
		// A column of a header group stays in its area, so that the group stays in one piece.
		const side: Side = depth
			? moved.side
			: start && at < lead
				? 'left'
				: end && at > width - tail
					? 'right'
					: null;
		const area =
			side === 'left' ? [0, lead] : side === 'right' ? [width - tail, width] : [lead, width - tail];
		let before: Block | undefined;
		let mark: number | undefined;
		let last: { block: Block; to: number } | undefined;
		for (const block of blocks) {
			if (block === moved || block.side !== side) continue;
			const range = span(block);
			if (!range) continue;
			if (at < (range[0] + range[1]) / 2) {
				before = block;
				mark = range[0];
				break;
			}
			last = { block, to: range[1] };
		}
		if (!before) {
			const rank = (s: Side) => (s === 'left' ? 0 : s === 'right' ? 2 : 1);
			before = last
				? blocks[blocks.indexOf(last.block) + 1]
				: blocks.find((b) => b !== moved && rank(b.side) > rank(side));
			mark = last ? last.to : area[0];
		}
		target = { before, side };
		draw(Math.min(area[1], Math.max(area[0], mark!)));
		speed = side ? 0 : at < lead + EDGE ? -STEP : at > width - tail - EDGE ? STEP : 0;
		if (speed && !frame) frame = requestAnimationFrame(scroll);
		return true;
	}
	function draw(mark: number) {
		const root = host.root,
			rect = root.getBoundingClientRect();
		if (!line) {
			line = root.ownerDocument.createElement('div');
			line.setAttribute('aria-hidden', 'true');
			line.setAttribute('data-grid-drop-line', '');
			line.style.cssText =
				'position:fixed;z-index:2147483646;width:3px;border-radius:var(--hkg-radius,2px);pointer-events:none;' +
				'background:var(--hkg-accent,Highlight);forced-color-adjust:none';
			root.ownerDocument.body.append(line);
		}
		const x = geometry().rtl
			? rect.right - root.clientLeft - mark
			: rect.left + root.clientLeft + mark;
		line.style.left = `${Math.min(rect.right - 3, Math.max(rect.left, x - 1.5))}px`;
		line.style.top = `${rect.top + root.clientTop}px`;
		line.style.height = `${root.clientHeight}px`;
	}
	function scroll() {
		frame = 0;
		if (!speed || !item) return;
		host.root.scrollLeft += geometry().rtl ? -speed : speed;
		// The grid puts its columns after the scroll event.
		frame = requestAnimationFrame(() => {
			frame = 0;
			aim();
		});
	}
	function stop() {
		speed = 0;
		cancelAnimationFrame(frame);
		frame = 0;
		line?.remove();
		line = undefined;
		target = undefined;
	}

	/** Shows the new order, and says where the column is. */
	function done(moved: DragItem) {
		host.relay();
		const block = find(moved).moved;
		if (!block) return;
		const shown = geometry().columns.filter(
			(c) => host.columns().find((own) => own.id === c.id)?.kind !== 'selection'
		);
		const ids = new Set(block.columns.map((c) => c.id));
		const n = shown.findIndex((c) => ids.has(c.id)) + 1;
		const format = (value: number) => value.toLocaleString(host.options().locale);
		host.say(words().moved(nameOf(block), format(n), format(shown.length), block.side));
	}

	const zone: DropZone = {
		takes(next) {
			const { moved } = find(next);
			return moved && !moved.locked ? nameOf(moved) : undefined;
		},
		start(next) {
			item = next;
			for (const cell of cellsOf(next)) cell.setAttribute('data-grid-moving', '');
		},
		move(next, x, y) {
			item = next;
			pointer = { x, y };
			const on = aim();
			if (!on) stop();
			return on;
		},
		leave: stop,
		drop(next) {
			if (target && arrangement.place(next.id, next.group, target.before, target.side)) done(next);
		},
		end() {
			stop();
			item = undefined;
			host.root
				.querySelectorAll('[data-grid-moving]')
				.forEach((cell) => cell.removeAttribute('data-grid-moving'));
		}
	};
	const cellsOf = ({ id, group }: DragItem) =>
		host.root.querySelectorAll(
			group
				? `[data-grid-colgroup="${CSS.escape(id)}"]`
				: `[data-grid-header] [role=columnheader][data-column="${CSS.escape(id)}"]`
		);

	return {
		columns(list) {
			if (!arrangement.order && !arrangement.pins) return list;
			return arrangement.apply(list as never) as unknown as typeof list;
		},
		head(cell, column) {
			const on = !arrangement.locked(column as never);
			cell.toggleAttribute('data-grid-draggable', on);
			if (on)
				cell.setAttribute('aria-keyshortcuts', 'Control+Shift+ArrowLeft Control+Shift+ArrowRight');
			else cell.removeAttribute('aria-keyshortcuts');
		},
		key(event, _, cell) {
			const key = event.key;
			if (!cell || !event.shiftKey || !(event.ctrlKey || event.metaKey)) return false;
			if (key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
			const group = cell.getAttribute('data-grid-colgroup');
			if (group === null && cell.getAttribute('role') !== 'columnheader') return false;
			const id = group ?? cell.getAttribute('data-column')!;
			event.preventDefault();
			const by = (key === 'ArrowRight') === !geometry().rtl ? 1 : -1;
			if (arrangement.step(id, group !== null, by)) {
				done({ id, group: group !== null });
				if (group === null) host.grid.focus(-1, id);
				else
					host.root.querySelector<HTMLElement>(`[data-grid-colgroup="${CSS.escape(id)}"]`)?.focus();
			}
			return true;
		},
		chrome() {
			if (!off.length) off = [hub.listen(host.root), hub.zone(zone)];
		},
		update(changed) {
			if (arrangement.update(changed)) host.relay();
			return undefined;
		},
		api: {},
		destroy() {
			stop();
			for (const dispose of off) dispose();
			off = [];
		}
	};
}
