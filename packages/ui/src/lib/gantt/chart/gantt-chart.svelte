<script lang="ts" generics="T extends GanttTask = GanttTask, R extends GanttRow = GanttRow">
	import { tick, untrack } from 'svelte';
	import { isDismissKey } from '../../internal/composition.js';
	import { isRtl } from '../../internal/rtl.js';
	import { holdTouch, type DragPoint } from '../../internal/timeline/pointer-drag.js';
	import { DAY_MS, weekdayOf } from '../../internal/timeline/zoned-time.js';
	import { followFocusVisible } from '../../primitives/focus-visible.svelte.js';
	import { trackPress } from '../../primitives/press.js';
	import {
		shouldShowFocusVisible,
		trackInteractionModality
	} from '../../primitives/input-modality.js';
	import GanttBar from '../bar/gantt-bar.svelte';
	import { useGanttContext } from '../root/context.js';
	import {
		isBroken,
		linkPath,
		sidesOf,
		ticksBetween,
		type Bar,
		type Row,
		type Tick
	} from '../root/model.js';
	import { ROW_HEIGHT, BAR_HEIGHT, type Active } from '../root/state.svelte.js';
	import { CHART, DATES, QUARTER, TASK } from '../root/strings.js';
	import GanttToggle from '../toggle/gantt-toggle.svelte';
	import type {
		GanttChartProps,
		GanttItem,
		GanttKey,
		GanttRow,
		GanttRowItem,
		GanttScale,
		GanttTask
	} from '../types.js';

	/**
	 * Gantt.Chart — the names, the time scale, the bars and the lines between them.
	 *
	 * Only the rows, the bars and the units on the screen are in the document. The chart listens for
	 * the pointer and for the keys of all of the bars.
	 */
	let {
		bar: barSnippet,
		label,
		labelHeader,
		nowLabel = false,
		class: className = '',
		style = '',
		element = $bindable(),
		...restProps
	}: GanttChartProps<T, R> = $props();

	const gantt = useGanttContext('Gantt.Chart');
	const { classes } = gantt;

	const OVERSCAN = 4;
	const LABEL = 'var(--gantt-label-width,14rem)';
	const TIER = 'var(--gantt-unit-height,1.75rem)';

	let scroller: HTMLDivElement | null = $state(null);
	let headerRef: HTMLElement | null = $state(null);
	let cornerRef: HTMLElement | null = $state(null);
	let bodyRef: HTMLElement | null = $state(null);
	let sizeRef: HTMLElement | null = $state(null);

	let scrollLeft = $state.raw(0);
	let scrollTop = $state.raw(0);
	let viewportHeight = $state.raw(600);
	let labelWidth = $state.raw(0);
	let headerHeight = $state.raw(0);
	let rtl = $state.raw(false);

	// --- The window ---------------------------------------------------------------------------

	const rowHeight = $derived(gantt.rowHeight);
	const linesOf = (lines: number) => `calc(${ROW_HEIGHT} * ${lines})`;

	// The window of the time goes in steps, thus most scrolls draw nothing again.
	const step = $derived(Math.max(200, Math.ceil(gantt.viewportWidth / 2)));
	const left = $derived(Math.max(0, (Math.floor(scrollLeft / step) - 1) * step));
	const right = $derived(Math.min(gantt.width, left + gantt.viewportWidth + 3 * step));

	const first = $derived(Math.max(0, gantt.rowAt(scrollTop) - OVERSCAN));
	const last = $derived(
		Math.min(gantt.rows.length - 1, gantt.rowAt(scrollTop + viewportHeight) + OVERSCAN)
	);

	/** The rows on the screen, and the row with the tab stop: it can have the focus. */
	const visible = $derived.by(() => {
		const rows: { row: Row; index: number }[] = [];
		const stop = gantt.rowIndex(gantt.stop?.row);
		if (stop >= 0 && stop < first) rows.push({ row: gantt.rows[stop], index: stop });
		for (let index = first; index <= last; index++) rows.push({ row: gantt.rows[index], index });
		if (stop > last) rows.push({ row: gantt.rows[stop], index: stop });
		return rows;
	});

	function itemsOf(row: Row, index: number): { key: string; item: GanttItem }[] {
		const items = [];
		const { draft } = gantt;
		const task = gantt.stop?.row === row.id ? gantt.stop.task : null;
		for (let at = 0; at < row.bars.length; at++) {
			const bar = row.bars[at];
			const { id } = bar.entry.event!;
			const box = gantt.boxOf(bar);
			if ((box.right < left || box.left > right) && id !== task) continue;
			items.push({ key: `${typeof id}:${id}`, item: gantt.itemOf(bar, row.lanes[at]) });
		}
		if (draft && gantt.draftRow === index) {
			const lane = copyLane(row, draftLane(row));
			items.push({ key: 'preview', item: gantt.itemOf(draftBar(), lane, true) });
		}
		return items;
	}

	function draftBar(): Bar {
		const { source, entry } = gantt.draft!;
		return { ...source, entry, ...sidesOf(entry, gantt.timeZone) };
	}

	/** The line of a task in a row, when the task is in it. */
	function laneOf(row: Row, id: GanttKey): number | undefined {
		return row.lanes[row.bars.findIndex((bar) => bar.entry.event!.id === id)];
	}

	/** The line of the drop when the row has it already, else the line that the bar has in the row. */
	function draftLane(row: Row): number | undefined {
		const { dropLane } = gantt;
		if (dropLane !== undefined && dropLane < row.lines) return dropLane;
		return laneOf(row, gantt.draft!.source.entry.event!.id);
	}

	/**
	 * The line for the copy of a drag. In a row that is taller than the chart it stays on the screen,
	 * also while the chart scrolls.
	 */
	function copyLane(row: Row, lane = 0) {
		if (row.lines * rowHeight <= viewportHeight) return lane;
		const top = scrollTop / rowHeight - row.top;
		const kept = clamp(lane, top, top + viewportHeight / rowHeight - 1);
		return clamp(kept, 0, row.lines - 1);
	}

	// --- The time scale -----------------------------------------------------------------------

	const scaleHeight = $derived(`calc(${TIER} * ${gantt.level.group ? 2 : 1})`);

	const ticksOf = (unit: GanttScale) =>
		ticksBetween(gantt.instantAt(left), gantt.instantAt(right), unit, gantt.calendar);
	const units = $derived(ticksOf(gantt.props.scale));
	const groups = $derived(gantt.level.group ? ticksOf(gantt.level.group) : []);

	/** The place of a unit, cut at the first and the last date: it must not give the chart more room. */
	function place({ start, end }: Tick) {
		const from = Math.max(0, gantt.x(start));
		const width = Math.min(gantt.width, gantt.x(end)) - from;
		return `position:absolute;inset-inline-start:${from}px;width:${width}px;box-sizing:border-box;`;
	}

	const nowX = $derived(
		gantt.now !== undefined && gantt.now >= gantt.range.start && gantt.now <= gantt.range.end
			? gantt.x(gantt.now)
			: undefined
	);
	const hasNow = (unit: Tick) =>
		gantt.now !== undefined && gantt.now >= unit.start && gantt.now < unit.end;
	const isWeekend = (unit: Tick) =>
		(gantt.props.scale === 'day' || gantt.props.scale === 'hour') && weekdayOf(unit.day) % 6 === 0;

	const quarterOf = (day: number) => Math.floor(new Date(day * DAY_MS).getUTCMonth() / 3) + 1;

	function unitText({ start, day }: Tick) {
		switch (gantt.props.scale) {
			case 'hour':
				return gantt.formatHour(start);
			case 'day':
				return gantt.format(day, { day: 'numeric' });
			case 'week':
				return gantt.format(day, { month: 'short', day: 'numeric' });
			case 'month':
				return gantt.format(day, { month: 'short' });
			case 'quarter':
				return gantt.text(QUARTER, { number: quarterOf(day) });
			case 'year':
				return gantt.format(day, { year: 'numeric' });
		}
	}

	function groupText({ day }: Tick) {
		if (gantt.level.group === 'day') {
			return gantt.format(day, { weekday: 'short', month: 'short', day: 'numeric' });
		}
		if (gantt.level.group === 'month') return gantt.format(day, { month: 'long', year: 'numeric' });
		return gantt.format(day, { year: 'numeric' });
	}

	// --- The lines between the bars -----------------------------------------------------------

	function endAt(row: Row, bar: Bar, lane: number, id: GanttKey) {
		return { id, bar, ...gantt.boxOf(bar), y: (row.top + lane + 0.5) * rowHeight };
	}

	function endOf(id: GanttKey, index: number) {
		if (gantt.draft?.source.entry.event!.id === id && gantt.draftRow >= 0) {
			const target = gantt.rows[gantt.draftRow];
			return endAt(target, draftBar(), copyLane(target, draftLane(target)), id);
		}
		const row = gantt.rows[index];
		const at = row.bars.findIndex((bar) => bar.entry.event!.id === id);
		if (at >= 0) return endAt(row, row.bars[at], row.lanes[at], id);
		// The task is in a closed group: the line goes to the bar of the group.
		return !gantt.props.rows && row.bars[0] ? endAt(row, row.bars[0], 0, row.id) : null;
	}

	const topLine = $derived(gantt.rows[first]?.top ?? 0);
	const lineCount = $derived(
		gantt.rows.length ? gantt.rows[last].top + gantt.rows[last].lines - topLine : 0
	);

	const links = $derived.by(() => {
		const { rowOfTask } = gantt.layout;
		const shown = [];
		for (const { from, to, type = 'finish-start' } of gantt.props.dependencies ?? []) {
			const a = rowOfTask.get(from) ?? -1;
			const b = rowOfTask.get(to) ?? -1;
			if (a < 0 || b < 0 || Math.max(a, b) < first || Math.min(a, b) > last) continue;
			const start = endOf(from, a);
			const end = endOf(to, b);
			if (!start || !end || start.id === end.id) continue;
			if (Math.max(start.right, end.right) < left - 40) continue;
			if (Math.min(start.left, end.left) > right + 40) continue;
			const move = ({ left: x1, right: x2, y }: typeof start) => ({
				left: x1 - left,
				right: x2 - left,
				y: y - topLine * rowHeight
			});
			shown.push({
				key: `${typeof from}:${from}|${typeof to}:${to}|${type}`,
				from,
				to,
				path: linkPath(move(start), move(end), type, rowHeight / 2),
				broken: isBroken(start.bar, end.bar, type)
			});
		}
		return shown;
	});

	// --- The scroll ---------------------------------------------------------------------------

	/**
	 * The instant in the middle of the screen. It stays there when the zoom or the dates change, also
	 * when they cannot put it there: only a scroll of the user takes a different one.
	 */
	let middle: number | undefined;
	/** The scroll that the chart gave to `middle`. */
	let placed: number | undefined;
	/** The scroll before the last one. */
	let topBefore = 0;

	function readScroll() {
		if (!scroller) return;
		// The scroll of a page from right to left is negative.
		scrollLeft = Math.abs(scroller.scrollLeft);
		if (scroller.scrollTop !== scrollTop) topBefore = scrollTop;
		scrollTop = scroller.scrollTop;
		if (middle === undefined || scrollLeft === placed) return;
		placed = undefined;
		middle = gantt.instantAt(scrollLeft + gantt.viewportWidth / 2);
	}

	function keepMiddle(instant: number) {
		scrollToX(gantt.x(instant) - gantt.viewportWidth / 2);
		middle = instant;
		placed = scrollLeft;
	}

	// A move of the scroll that the user asks for: the same curve as the other moves of the library.
	// The keys and a user who wants less motion get an instant move. Any input of the user stops it.
	let slide = 0;
	const EASE = [0.23, 1, 0.32, 1];
	function ease(t: number) {
		const [x1, y1, x2, y2] = EASE;
		const at = (a: number, b: number, u: number) =>
			3 * a * (1 - u) ** 2 * u + 3 * b * (1 - u) * u ** 2 + u ** 3;
		let u = t;
		for (let i = 0; i < 8; i++) {
			const error = at(x1, x2, u) - t;
			const slope = (at(x1, x2, u + 1e-4) - at(x1, x2, u - 1e-4)) / 2e-4;
			if (Math.abs(error) < 1e-5 || !slope) break;
			u -= error / slope;
		}
		return at(y1, y2, Math.min(1, Math.max(0, u)));
	}
	function stopSlide() {
		cancelAnimationFrame(slide);
	}
	function slideToX(x: number, animate: boolean) {
		if (!scroller) return;
		stopSlide();
		const from = Math.abs(scroller.scrollLeft);
		const reduced = scroller.ownerDocument.defaultView?.matchMedia(
			'(prefers-reduced-motion: reduce)'
		);
		if (!animate || reduced?.matches || Math.abs(x - from) < 2) return scrollToX(x);
		const begin = performance.now();
		const step = (now: number) => {
			const t = Math.min(1, (now - begin) / 200);
			scrollToX(from + (Math.max(0, x) - from) * ease(t));
			if (t < 1) slide = requestAnimationFrame(step);
		};
		slide = requestAnimationFrame(step);
	}

	/** The side of the screen where all the bars of a row are, when none of them is on the screen. */
	function sideOf(row: Row): 'before' | 'after' | undefined {
		const from = scrollLeft;
		const to = scrollLeft + gantt.viewportWidth;
		let side: 'before' | 'after' | undefined;
		for (const bar of row.bars) {
			const { left, right } = gantt.boxOf(bar);
			if (right > from && left < to) return undefined;
			side = right <= from ? 'before' : 'after';
		}
		return side;
	}

	/** Brings the nearest bar of a row that is off the screen into view. */
	function bring(row: Row, animate: boolean) {
		const side = sideOf(row);
		if (!side) return;
		const boxes = row.bars.map((bar) => gantt.boxOf(bar));
		const { viewportWidth } = gantt;
		if (side === 'before') {
			const right = Math.max(...boxes.map((box) => box.right));
			const left = Math.min(...boxes.filter((box) => box.right === right).map((box) => box.left));
			slideToX(right - left > viewportWidth ? left - 16 : right - viewportWidth + 16, animate);
		} else {
			slideToX(Math.min(...boxes.map((box) => box.left)) - 16, animate);
		}
	}

	function scrollToX(x: number) {
		if (!scroller) return;
		// A place that comes from an instant can be a hair under a whole pixel, and WebKit cuts it.
		const at = Math.round(x * 100) / 100;
		scroller.scrollLeft = rtl ? -Math.max(0, at) : at;
		readScroll();
	}

	$effect(() => {
		element = scroller;
		if (!scroller || !cornerRef || !headerRef || !sizeRef) return;
		const [box, corner, header, size] = [scroller, cornerRef, headerRef, sizeRef];
		const measure = () => {
			rtl = isRtl(box);
			labelWidth = corner.offsetWidth;
			gantt.viewportWidth = Math.max(1, box.clientWidth - labelWidth);
			headerHeight = header.offsetHeight;
			viewportHeight = Math.max(1, box.clientHeight - headerHeight);
			// The style, and not the box: a transform on the page does not change it.
			const { width, height } = getComputedStyle(size);
			gantt.barHeight = Number.parseFloat(width) || gantt.barHeight;
			const next = Number.parseFloat(height) || gantt.rowHeight;
			if (next === gantt.rowHeight) return;
			// The row at the top stays there. The observer runs before the page shows the new height.
			// With lower rows, the page can end above it, and the scroll of that can come first.
			const cut =
				topBefore > scrollTop &&
				box.scrollTop === scrollTop &&
				scrollTop + box.clientHeight >= box.scrollHeight - 1;
			const line = (cut ? topBefore : scrollTop) / gantt.rowHeight;
			gantt.rowHeight = next;
			if (line) scrollTop = box.scrollTop = line * next;
		};
		untrack(measure);
		const observer = new ResizeObserver(measure);
		observer.observe(box);
		observer.observe(corner);
		observer.observe(header);
		observer.observe(size);
		return () => observer.disconnect();
	});

	$effect(() => {
		void [gantt.range.start, gantt.msPerPixel];
		const ready = gantt.now !== undefined;
		const hasDates = gantt.layout.bars.size > 0 || gantt.defaultInstant !== undefined;
		untrack(() => {
			if (!ready) return;
			if (middle !== undefined) return keepMiddle(middle);
			scrollToX(startX());
			if (hasDates) middle = gantt.instantAt(scrollLeft + gantt.viewportWidth / 2);
		});
	});

	/** Where the chart opens: your date, today when the tasks are around it, or the first task. */
	function startX() {
		if (gantt.defaultInstant !== undefined) return gantt.x(gantt.defaultInstant);
		let start = Infinity;
		let end = -Infinity;
		for (const bar of gantt.layout.bars.values()) {
			start = Math.min(start, bar.start);
			end = Math.max(end, bar.end);
		}
		const now = gantt.now!;
		if (start > end || (now >= start && now <= end)) return gantt.x(now) - gantt.viewportWidth / 3;
		return 0;
	}

	/** The pixels that a bar needs on the screen so that you can see it and take it. */
	const USABLE_PX = 24;

	/**
	 * The scroll that shows `from`–`to` in a view that starts at `view`, by the least move. Nothing,
	 * when `need` of those pixels are on the screen. Less than a pixel short counts: a browser keeps
	 * the scroll on the pixels of the screen, thus a thing at the edge can read as cut.
	 */
	function scrollFor(
		from: number,
		to: number,
		view: number,
		size: number,
		need = to - from,
		margin = 0
	) {
		const seen = Math.min(to, view + size) - Math.max(from, view);
		if (seen > Math.min(need, to - from, size) - 1) return undefined;
		// All of what fits. Of what is longer than the view, the side that is the nearest.
		return from < view === to - from <= size ? from - margin : to - size + margin;
	}

	/**
	 * Brings a row, or the line of a task in it, and a part of the time into view. With `usable`,
	 * what you can see and take already stays where it is. With `back`, any part of it stays.
	 */
	function reveal(
		index: number,
		sides?: Pick<Bar, 'start' | 'end' | 'milestone'>,
		{
			task,
			side,
			center,
			usable,
			back
		}: {
			task?: GanttKey;
			side?: 'start' | 'end';
			center?: boolean;
			usable?: boolean;
			back?: boolean;
		} = {}
	) {
		if (!scroller) return;
		const row = gantt.rows[index];
		/** The pixels that are enough to stay. Not set: all that fits. */
		const need = back ? 1 : usable ? USABLE_PX : undefined;
		if (row) {
			// A row of many lines can be taller than the chart: what counts is the line of the bar.
			const dragged = task !== undefined && task === gantt.draft?.source.entry.event!.id;
			const own = dragged ? draftLane(row) : task !== undefined ? laneOf(row, task) : 0;
			const lane = own ?? copyLane(row);
			const top = (row.top + lane) * rowHeight;
			const height = (task === undefined ? row.lines : 1) * rowHeight;
			const view = scroller.scrollTop;
			if (!need || scrollFor(top, top + height, view, viewportHeight, need) !== undefined) {
				// A name that is taller than the chart shows from its top.
				const end = top + Math.min(height, viewportHeight);
				scroller.scrollTop = scrollFor(top, end, view, viewportHeight) ?? view;
			}
		}
		if (!sides) return readScroll();
		const width = gantt.viewportWidth;
		if (center) return scrollToX((gantt.x(sides.start) + gantt.x(sides.end) - width) / 2);
		let { left, right } = gantt.boxOf(sides);
		// Of a resize, only the side that you changed counts: one pixel of the bar there.
		if (side === 'start') right = left + 1;
		if (side === 'end') left = right - 1;
		// A wide bar cannot be all on the screen: a good part of it is enough.
		const enough = need ?? (right - left > width ? width / 4 : undefined);
		const next = scrollFor(left, right, Math.abs(scroller.scrollLeft), width, enough, 16);
		if (next === undefined) readScroll();
		else scrollToX(next);
	}

	const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

	const FOCUSABLE = '[data-gantt-label],[data-gantt-bar]:not([data-preview])';

	function focusStop() {
		scroller
			?.querySelector<HTMLElement>('[data-gantt-body] [tabindex="0"]')
			?.focus({ preventScroll: true });
	}

	$effect(() => {
		gantt.surface = {
			locate: ({ x, y }: DragPoint) => {
				// The scroll of a drag has no event yet.
				readScroll();
				const box = bodyRef!.getBoundingClientRect();
				// A pointer that left the chart takes the place at that side of it: the user does not
				// see the dates or the rows farther than that.
				const port = scroller!.getBoundingClientRect();
				const left = port.left + scroller!.clientLeft;
				const top = port.top + scroller!.clientTop;
				const atX = clamp(x, left, left + scroller!.clientWidth - 1);
				const atY = clamp(y, top + headerHeight, top + scroller!.clientHeight - 1);
				const from = rtl ? box.right - atX : atX - box.left;
				return { instant: gantt.instantAt(from - labelWidth), row: gantt.rowAt(atY - box.top) };
			},
			scroller: () => scroller,
			limitsOf: (range) => {
				const min = gantt.x(range.start);
				const max = Math.max(min, gantt.x(range.end) - gantt.viewportWidth);
				return rtl ? { min: -max, max: -min } : { min, max };
			},
			insets: () => ({
				top: headerRef!.offsetHeight,
				left: rtl ? 0 : labelWidth,
				right: rtl ? labelWidth : 0
			}),
			reveal,
			focus: focusStop,
			look: () => ({ instant: gantt.instantAt(scrollLeft), top: scrollTop }),
			lookAt: ({ instant, top }) => {
				if (scroller) scroller.scrollTop = top;
				scrollToX(gantt.x(instant));
			}
		};
		return () => (gantt.surface = null);
	});

	// --- The pointer and the keys -------------------------------------------------------------

	const CONTROL = 'a,button,input,select,textarea,[contenteditable]';

	const BAR = '[data-gantt-bar]:not([data-preview])';

	function closest(event: Event, selector: string) {
		return (event.target as Element).closest<HTMLElement>(selector);
	}

	function find(target: HTMLElement): { row: Row; bar: Bar | undefined } | null {
		const row = gantt.rows[Number(target.closest<HTMLElement>('[data-gantt-row]')?.dataset.index)];
		if (!row) return null;
		const id = target.dataset.taskId;
		return { row, bar: row.bars.find(({ entry }) => String(entry.event!.id) === id) };
	}

	// The handles of a bar stay active until the user presses somewhere else.
	$effect(() => {
		const id = gantt.handlesId;
		const view = scroller?.ownerDocument.defaultView;
		if (id === null || !view) return;
		const stop = new AbortController();
		const { signal } = stop;
		view.addEventListener(
			'pointerdown',
			(event) => {
				const inside = (event.target as Element).closest?.('[data-gantt-bar]:not([data-preview])');
				if (!inside || inside.getAttribute('data-task-id') !== String(id)) gantt.hideHandles();
			},
			{ capture: true, signal }
		);
		view.addEventListener('keydown', (event) => isDismissKey(event) && gantt.hideHandles(), {
			capture: true,
			signal
		});
		return () => stop.abort();
	});

	// A read-only chart has nothing to drag.
	$effect(() => {
		if (scroller && !gantt.props.readonly) return holdTouch(scroller);
	});

	// The press of a bar ends with the chart: no listener stays on the window.
	const leaving = new AbortController();
	$effect(() => () => leaving.abort());

	// A finger has no hover: the bar shows `data-pressed` from the touch down to the lift, and it goes
	// at once when the browser takes the touch for a scroll.
	function showPress(event: PointerEvent, target: HTMLElement) {
		if (target.dataset.disabled) return;
		target.setAttribute('data-pressed', 'true');
		trackPress(event, () => target.removeAttribute('data-pressed'), undefined, leaving.signal);
	}

	function handlePointerDown(event: PointerEvent) {
		stopSlide();
		trackInteractionModality(event, scroller);
		// The direction can change after the mount, and no size changes with it.
		rtl = isRtl(scroller);
		gantt.pointer = event.pointerType;
		const target = closest(event, BAR);
		const id = target?.getAttribute('data-task-id') ?? null;
		gantt.finger = gantt.edges.fingerPress(event, id);
		if (event.button !== 0 || event.defaultPrevented || closest(event, CONTROL)) return;
		if (target) showPress(event, target);
		const bar = target && find(target)?.bar;
		if (!bar || !gantt.canEdit(bar)) return;
		let edge = (
			closest(event, '[data-gantt-resize]') ?? gantt.edges.under(event, id, '[data-gantt-resize]')
		)?.dataset.ganttResize;
		// Before a tap or a hold selects the bar, a finger on an edge is a finger on the body.
		if (edge && gantt.finger && gantt.handlesId !== bar.entry.event!.id) {
			edge = undefined;
		}
		gantt.press(event, target, bar, edge as 'start' | 'end' | undefined);
	}

	// A mouse and a pen get the edges of the bar that they are over, and no more than that one.
	function handlePointerOver(event: PointerEvent) {
		// A pen comes over the edge of a bar before it presses, and it needs the edge to stop a scroll.
		if (gantt.pointer !== event.pointerType) gantt.pointer = event.pointerType;
		gantt.edges.over(
			event,
			closest(event, BAR)?.getAttribute('data-task-id') ?? null,
			!!gantt.draft
		);
	}

	function handlePointerOut(event: PointerEvent) {
		const from = closest(event, BAR);
		if (from && !from.contains(event.relatedTarget as Node | null)) gantt.edges.out(!!gantt.draft);
	}

	$effect(() => {
		if (!gantt.draft) gantt.edges.settle();
	});

	function press(target: HTMLElement, nativeEvent: Event, reason: 'pointer' | 'keyboard') {
		const found = find(target);
		if (!found) return;
		// A press on a name brings the bar of the row into view.
		if (target.hasAttribute('data-gantt-label')) bring(found.row, reason === 'pointer');
		const id = found.bar?.entry.event!.id ?? (gantt.props.rows ? undefined : found.row.id);
		if (id === undefined) return;
		// A tap selects the bar: a finger can then pull its handles.
		if (reason === 'pointer' && gantt.finger && found.bar && gantt.canEdit(found.bar)) {
			gantt.showHandles(id);
		}
		gantt.props.onTaskPress?.(gantt.taskOf(id), { element: target, reason, nativeEvent });
	}

	function handleClick(event: MouseEvent) {
		if (event.defaultPrevented || closest(event, CONTROL)) return;
		const target = closest(event, FOCUSABLE);
		if (!target) return;
		if (closest(event, '[data-gantt-toggle]')) return gantt.toggle(find(target)!.row);
		press(target, event, 'pointer');
	}

	function go(active: Active, bar?: Bar, usable?: boolean) {
		gantt.active = active;
		reveal(gantt.rowIndex(active.row), bar, { task: active.task ?? undefined, usable });
		void tick().then(focusStop);
	}

	const goBar = (row: Row, bar: Bar) => go({ row: row.id, task: bar.entry.event!.id }, bar);

	function handleKeyDown(event: KeyboardEvent) {
		stopSlide();
		trackInteractionModality(event, scroller);
		rtl = isRtl(scroller);
		if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
		const target = closest(event, FOCUSABLE);
		// A control in your own content keeps its keys.
		if (!target || target !== event.target) return;
		const found = find(target);
		if (!found) return;
		const { row, bar } = found;
		const { rows } = gantt;
		const index = rows.indexOf(row);
		const { key } = event;

		/** From a bar: the bar of the other row that is the nearest in time. */
		const goRow = (next: Row | undefined) => {
			if (!next) return;
			if (!bar || !next.bars.length) return go({ row: next.id, task: null });
			const distance = (other: Bar) => Math.abs(other.start - bar.start);
			const nearest = next.bars.reduce((a, b) => (distance(b) < distance(a) ? b : a));
			goBar(next, nearest);
		};

		if (key === 'Enter' || key === ' ') {
			if (bar && key === ' ' && gantt.canEdit(bar)) gantt.pickUp(bar, rtl);
			else if (!bar && row.expandable) gantt.toggle(row);
			else press(target, event, 'keyboard');
		} else if (key === 'ArrowDown') goRow(rows[index + 1]);
		else if (key === 'ArrowUp') goRow(rows[index - 1]);
		else if (key === 'PageDown' || key === 'PageUp') {
			const page = Math.max(1, Math.floor(viewportHeight / rowHeight) - 1);
			const next = index + (key === 'PageDown' ? page : -page);
			goRow(rows[Math.max(0, Math.min(rows.length - 1, next))]);
		} else if (key === 'Home') goRow(rows[0]);
		else if (key === 'End') goRow(rows[rows.length - 1]);
		else if (key === (rtl ? 'ArrowLeft' : 'ArrowRight')) {
			const next = row.bars[bar ? row.bars.indexOf(bar) + 1 : 0];
			if (!bar && row.expandable && !row.expanded) gantt.toggle(row, true);
			else if (next) goBar(row, next);
		} else if (key === (rtl ? 'ArrowRight' : 'ArrowLeft')) {
			if (bar) {
				const before = row.bars[row.bars.indexOf(bar) - 1];
				if (before) goBar(row, before);
				else go({ row: row.id, task: null });
			} else if (row.expanded) gantt.toggle(row, false);
			else if (row.parentId !== undefined) go({ row: row.parentId, task: null });
		} else return;
		event.preventDefault();
	}

	// --- The focus ----------------------------------------------------------------------------

	/**
	 * A change of the tasks, of the rows or of the open groups can take the focused element out of
	 * the page, or move it. The two leave the focus on the body. It goes back to the same task or
	 * name, or to what takes its place.
	 */
	function keepFocus() {
		const focused = scroller?.ownerDocument.activeElement as HTMLElement | null | undefined;
		const active = gantt.active;
		if (!active || !focused?.matches(FOCUSABLE) || !scroller?.contains(focused)) return;
		const at = Number(focused.closest<HTMLElement>('[data-gantt-row]')!.dataset.index);
		const { ownerDocument: doc } = focused;
		void tick().then(() => {
			if (!scroller || (doc.activeElement && doc.activeElement !== doc.body)) return;
			if (focused.isConnected) return focused.focus({ preventScroll: true });
			const { rows } = gantt;
			const { task } = active;
			// The row of the task, or the group that closed around it.
			const index = task === null ? undefined : gantt.layout.rowOfTask.get(task);
			const row =
				rows[index ?? -1] ??
				rows[gantt.rowIndex(active.row)] ??
				rows[Math.min(at, rows.length - 1)];
			// The user did not ask to go anywhere: what is on the screen already does not move.
			if (row) go({ row: row.id, task: index === undefined ? null : task }, undefined, true);
			else scroller.focus({ preventScroll: true });
		});
	}

	// Before the page changes: the focused element is still there.
	$effect.pre(() => {
		void gantt.layout;
		untrack(keepFocus);
	});

	let stopFollow: (() => void) | undefined;

	function handleFocusIn(event: FocusEvent) {
		const target = closest(event, FOCUSABLE);
		if (!target || target !== event.target) return;
		const found = find(target);
		if (found) gantt.active = { row: found.row.id, task: found.bar?.entry.event!.id ?? null };
		target.setAttribute('data-focused', 'true');
		const show = (shown: boolean) => {
			if (shown) target.setAttribute('data-focus-visible', 'true');
			else target.removeAttribute('data-focus-visible');
		};
		const visible = shouldShowFocusVisible(target);
		show(visible);
		// The browser leaves a bar that is partly under the names where it is.
		if (visible && found) {
			const { row, bar } = found;
			// A name spans its row: with a part of it on the screen, there is nothing to bring. A focus
			// from nowhere is one that the chart puts back after a change, or that comes with the
			// window: the user did not ask to go anywhere.
			const options = { task: bar?.entry.event!.id, usable: !bar, back: !event.relatedTarget };
			reveal(gantt.rowIndex(row.id), bar, options);
		}
		stopFollow = followFocusVisible(target, show);
	}

	function handleFocusOut(event: FocusEvent) {
		stopFollow?.();
		const target = event.target as HTMLElement;
		target.removeAttribute('data-focused');
		target.removeAttribute('data-focus-visible');
	}

	function rowItem(row: Row) {
		const { id, source, level, expandable, expanded } = row;
		const item = {
			id,
			title: gantt.titleOf(row),
			source,
			level,
			expandable,
			expanded,
			// Read when your snippet asks: a scroll does not draw the name again.
			get offscreen() {
				return sideOf(row);
			}
		};
		return item as GanttRowItem<T, R>;
	}
</script>

<div
	aria-label={gantt.text(CHART)}
	{...restProps}
	bind:this={scroller}
	role="treegrid"
	tabindex={gantt.rows.length ? -1 : 0}
	aria-rowcount={gantt.rows.length + 1}
	aria-colcount={2}
	class={className}
	style="position:relative;overflow:auto;isolation:isolate;touch-action:manipulation;--gantt-header-height:{headerHeight
		? `${headerHeight}px`
		: scaleHeight};{style}"
	data-gantt-chart="true"
	onwheel={(event) => {
		restProps.onwheel?.(event);
		stopSlide();
	}}
	ontouchstart={(event) => {
		restProps.ontouchstart?.(event);
		stopSlide();
	}}
	onscroll={(event) => {
		restProps.onscroll?.(event);
		readScroll();
	}}
	onpointerdown={(event) => {
		restProps.onpointerdown?.(event);
		handlePointerDown(event);
	}}
	onpointerover={(event) => {
		restProps.onpointerover?.(event);
		handlePointerOver(event);
	}}
	onpointerout={(event) => {
		restProps.onpointerout?.(event);
		handlePointerOut(event);
	}}
	onclick={(event) => {
		restProps.onclick?.(event);
		handleClick(event);
	}}
	onkeydown={(event) => {
		restProps.onkeydown?.(event);
		handleKeyDown(event);
	}}
	onfocusin={(event) => {
		restProps.onfocusin?.(event);
		handleFocusIn(event);
	}}
	onfocusout={(event) => {
		restProps.onfocusout?.(event);
		handleFocusOut(event);
	}}
>
	<div
		bind:this={headerRef}
		role="row"
		aria-rowindex={1}
		class={classes.header}
		style="position:sticky;top:0;z-index:3;display:flex;width:calc({LABEL} + {gantt.width}px);"
		data-gantt-header
	>
		<div
			bind:this={cornerRef}
			role="columnheader"
			class={classes.labelHeader}
			style="position:sticky;inset-inline-start:0;z-index:1;flex:none;width:{LABEL};box-sizing:border-box;"
			data-gantt-label-header
		>
			{#if labelHeader}{@render labelHeader()}{:else}{gantt.text(TASK)}{/if}
		</div>
		<div
			role="columnheader"
			aria-label={gantt.text(DATES)}
			class={classes.axis}
			style="position:relative;flex:none;width:{gantt.width}px;height:{scaleHeight};overflow-x:clip;"
		>
			{#each groups as group (group.start)}
				<div
					class={classes.columnGroup}
					style="{place(group)}top:0;height:{TIER};overflow:clip;"
					data-gantt-group
				>
					<!-- The name of a long unit stays on the screen. The box has no width, thus the end of the unit never pushes the name under the names: the end cuts it. -->
					<span
						style="position:sticky;inset-inline-start:calc({LABEL} + 0.5rem);display:block;width:0;white-space:nowrap;text-align:start;"
					>
						{groupText(group)}
					</span>
				</div>
			{/each}
			{#each units as unit (unit.start)}
				<div
					class={classes.columnHeader}
					style="{place(unit)}bottom:0;height:{TIER};overflow:hidden;white-space:nowrap;"
					data-gantt-unit={gantt.dateOf(unit.start)}
					data-today={hasNow(unit) ? 'true' : undefined}
					data-weekend={isWeekend(unit) ? 'true' : undefined}
				>
					{unitText(unit)}
				</div>
			{/each}
			{#if nowLabel && nowX !== undefined}
				<div
					aria-hidden="true"
					class={classes.nowLabel}
					style="position:absolute;bottom:0;inset-inline-start:{nowX}px;transform:translateX({rtl
						? '50%'
						: '-50%'});white-space:nowrap;"
					data-gantt-now-label
				>
					{#if nowLabel === true}{gantt.nowText}{:else}{@render nowLabel(gantt.nowText)}{/if}
				</div>
			{/if}
		</div>
	</div>

	<div
		bind:this={bodyRef}
		role="rowgroup"
		style="position:relative;width:calc({LABEL} + {gantt.width}px);height:{linesOf(
			gantt.layout.lines
		)};overflow-x:clip;"
		data-gantt-body
	>
		<div
			role="presentation"
			style="position:absolute;inset-block:0;inset-inline-start:{LABEL};width:{gantt.width}px;overflow:clip;pointer-events:none;"
		>
			<!-- The page turns the two CSS sizes into pixels here, and the chart reads them. -->
			<div
				bind:this={sizeRef}
				style="position:absolute;visibility:hidden;width:{BAR_HEIGHT};height:{ROW_HEIGHT};"
			></div>
			{#each units as unit (unit.start)}
				<div
					class={classes.column}
					style="{place(unit)}inset-block:0;"
					data-gantt-column
					data-today={hasNow(unit) ? 'true' : undefined}
					data-weekend={isWeekend(unit) ? 'true' : undefined}
				></div>
			{/each}
		</div>

		{#each visible as { row, index } (row.key)}
			<div
				role="row"
				aria-rowindex={index + 2}
				aria-level={row.level}
				aria-posinset={row.position}
				aria-setsize={row.siblings}
				aria-expanded={row.expandable ? row.expanded : undefined}
				class={classes.row}
				style="position:absolute;inset-inline:0;top:{linesOf(row.top)};height:{linesOf(
					row.lines
				)};box-sizing:border-box;--gantt-level:{row.level - 1};"
				data-gantt-row={row.id}
				data-offscreen={sideOf(row)}
				data-index={index}
				data-expanded={row.expanded ? 'true' : undefined}
				data-expandable={row.expandable ? 'true' : undefined}
			>
				<div
					role="rowheader"
					tabindex={gantt.stop?.row === row.id && gantt.stop.task === null ? 0 : -1}
					class={classes.label}
					style="position:sticky;inset-inline-start:0;z-index:2;width:{LABEL};height:100%;box-sizing:border-box;"
					data-gantt-label
					data-offscreen={sideOf(row)}
				>
					{#if label}
						{@render label(rowItem(row))}
					{:else}
						<span
							style="display:flex;align-items:center;height:{ROW_HEIGHT};padding-inline-start:calc(var(--gantt-level) * var(--gantt-indent,1rem));"
						>
							<GanttToggle row={rowItem(row)} />
							<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
								{gantt.titleOf(row)}
							</span>
						</span>
					{/if}
				</div>
				<div
					role="gridcell"
					style="position:absolute;inset-block:0;inset-inline-start:{LABEL};width:{gantt.width}px;z-index:1;"
				>
					{#each itemsOf(row, index) as { key, item } (key)}
						{#if barSnippet}
							{@render barSnippet(item as GanttItem<T>)}
						{:else}
							<GanttBar {item} />
						{/if}
					{/each}
				</div>
			</div>
		{/each}

		{#if links.length}
			<svg
				aria-hidden="true"
				width={right - left}
				viewBox="0 0 {right - left} {lineCount * rowHeight}"
				preserveAspectRatio="none"
				style="position:absolute;top:{linesOf(topLine)};height:{linesOf(
					lineCount
				)};inset-inline-start:calc({LABEL} + {left}px);pointer-events:none;overflow:hidden;clip-path:inset(0 0 0 {Math.max(
					0,
					scrollLeft - left
				)}px);{rtl ? 'transform:scaleX(-1);' : ''}"
				data-gantt-links
			>
				{#each links as link (link.key)}
					<path
						d={link.path}
						fill="none"
						stroke="currentColor"
						class={classes.link}
						data-gantt-link
						data-from={link.from}
						data-to={link.to}
						data-broken={link.broken ? 'true' : undefined}
					/>
				{/each}
			</svg>
		{/if}

		{#if nowX !== undefined && nowX >= scrollLeft}
			<div
				aria-hidden="true"
				class={classes.now}
				style="position:absolute;inset-block:0;inset-inline-start:calc({LABEL} + {nowX}px);z-index:1;pointer-events:none;"
				data-gantt-now
			></div>
		{/if}
	</div>
</div>
