import {
	allDayEntry,
	parseEvent,
	timedEntry,
	type Entry
} from '../../internal/timeline/entries.js';
import {
	DAY_MS,
	HOUR_MS,
	MINUTE_MS,
	addMonthsToDay,
	monthStart,
	toInstant,
	toWall,
	weekdayOf
} from '../../internal/timeline/zoned-time.js';
import type { GanttDependencyType, GanttKey, GanttRow, GanttScale, GanttTask } from '../types.js';

// --- The axis ---------------------------------------------------------------------------------

type Level = {
	/** The unit of the row at the top of the header. */
	group: GanttScale | null;
	/** The pixels of one unit. */
	width: number;
	/** The mean length of one unit. A month is longer or shorter than it on the screen. */
	ms: number;
	/** The jump of `Page Up` and `Page Down`, in months or in days. */
	page: { months?: number; days?: number };
};

/** From near to far. */
export const LEVELS: Record<GanttScale, Level> = {
	hour: { group: 'day', width: 48, ms: HOUR_MS, page: { days: 1 } },
	day: { group: 'month', width: 40, ms: DAY_MS, page: { days: 7 } },
	week: { group: 'month', width: 84, ms: 7 * DAY_MS, page: { days: 7 } },
	month: { group: 'year', width: 96, ms: 30.436875 * DAY_MS, page: { months: 1 } },
	quarter: { group: 'year', width: 120, ms: 91.310625 * DAY_MS, page: { months: 3 } },
	year: { group: null, width: 160, ms: 365.2425 * DAY_MS, page: { months: 12 } }
};

export const SCALES = Object.keys(LEVELS) as GanttScale[];

export type Calendar = { timeZone: string; firstWeekday: number };

const MONTHS: Partial<Record<GanttScale, number>> = { month: 1, quarter: 3, year: 12 };

/** The first day of the unit that has `day`, or of the unit `steps` after it. */
export function unitDay(day: number, unit: GanttScale, firstWeekday: number, steps = 0): number {
	const months = MONTHS[unit];
	if (months) {
		const month = new Date(day * DAY_MS).getUTCMonth();
		return monthStart(day, steps * months - (month % months));
	}
	if (unit === 'week') return day - ((weekdayOf(day) - firstWeekday + 7) % 7) + steps * 7;
	return day + steps;
}

/** The start of the unit at an instant. */
export function floorTo(instant: number, unit: GanttScale, calendar: Calendar, steps = 0): number {
	const { day, minutes } = toWall(instant, calendar.timeZone);
	if (unit === 'hour') return instant - (minutes % 60) * MINUTE_MS + steps * HOUR_MS;
	return toInstant(unitDay(day, unit, calendar.firstWeekday, steps), 0, calendar.timeZone);
}

export type Tick = { start: number; end: number; day: number };

/** The units between two instants. The first one and the last one can go past them. */
export function ticksBetween(
	from: number,
	to: number,
	unit: GanttScale,
	calendar: Calendar
): Tick[] {
	const ticks: Tick[] = [];
	let start = floorTo(from, unit, calendar);
	while (start < to) {
		// The hours of a day with a clock change follow from the instants: 23 or 25 of them.
		const end = floorTo(start, unit, calendar, 1);
		ticks.push({ start, end, day: toWall(start, calendar.timeZone).day });
		start = end;
	}
	return ticks;
}

// --- The bars ---------------------------------------------------------------------------------

export type Bar = {
	entry: Entry<GanttTask>;
	/** The instants of the two sides. The last day of a bar of full days counts. */
	start: number;
	end: number;
	milestone: boolean;
	/** The dates come from the tasks in it. */
	summary: boolean;
	progress: number | undefined;
};

export function sidesOf(entry: Entry<unknown>, timeZone: string): { start: number; end: number } {
	return entry.allDay
		? {
				start: toInstant(entry.startDay, 0, timeZone),
				end: toInstant(entry.endDay + 1, 0, timeZone)
			}
		: { start: entry.from, end: entry.to };
}

const taskName = (task: GanttTask) => `the task "${task.title ?? task.id}"`;

/** The bar of a task with dates. */
export function barOf(task: GanttTask, timeZone: string): Bar {
	const parsed = parseEvent(task as GanttTask & { start: string }, taskName);
	const entry = parsed.allDay
		? allDayEntry<GanttTask>(task, task.rowId, parsed.start, parsed.end)
		: timedEntry<GanttTask>(task, task.rowId, parsed.start, parsed.end, timeZone);
	return {
		entry,
		...sidesOf(entry, timeZone),
		milestone: !!task.milestone,
		summary: false,
		progress: task.progress
	};
}

/** The bar of a group without dates: from the first to the last of its tasks. */
export function summaryOf(task: GanttTask, bars: readonly Bar[], timeZone: string): Bar | null {
	if (!bars.length) return null;
	let startDay = Infinity;
	let endDay = -Infinity;
	let from = Infinity;
	let to = -Infinity;
	let done = 0;
	let length = 0;
	let hasProgress = false;
	for (const bar of bars) {
		startDay = Math.min(startDay, bar.entry.startDay);
		endDay = Math.max(endDay, bar.entry.endDay);
		from = Math.min(from, bar.start);
		to = Math.max(to, bar.end);
		if (bar.milestone) continue;
		// A long task counts for more than a short one.
		hasProgress ||= bar.progress !== undefined;
		length += bar.end - bar.start;
		done += (bar.end - bar.start) * (bar.progress ?? 0);
	}
	const entry = bars.every((bar) => bar.entry.allDay)
		? allDayEntry<GanttTask>(task, undefined, startDay, endDay)
		: timedEntry<GanttTask>(task, undefined, from, to, timeZone);
	return {
		entry,
		start: from,
		end: to,
		milestone: false,
		summary: true,
		progress: task.progress ?? (hasProgress && length ? done / length : undefined)
	};
}

// --- The rows ---------------------------------------------------------------------------------

export type Row = {
	id: GanttKey;
	key: string;
	title: string | undefined;
	/** Your row, or your task when each task has its own row. */
	source: GanttRow | GanttTask;
	level: number;
	position: number;
	siblings: number;
	parentId: GanttKey | undefined;
	expandable: boolean;
	expanded: boolean;
	bars: Bar[];
	/** The line of each bar in the row. */
	lanes: number[];
	/** The lines above the row, and the lines of it. */
	top: number;
	lines: number;
};

export type RowsInput = {
	tasks: readonly GanttTask[];
	/** Without rows, each task is one. */
	rows: readonly GanttRow[] | undefined;
	/** Without it, every group is open. */
	expanded: ReadonlySet<GanttKey> | undefined;
	barOf: (task: GanttTask) => Bar;
	/** The length of a milestone at this zoom, for the rows with many bars. */
	milestoneLength: number;
	timeZone: string;
};

export type RowsOutput = {
	/** The rows on the screen, thus without the ones in a closed group. */
	rows: Row[];
	/** The row of each task: its own, or the nearest open group. */
	rowOfTask: Map<GanttKey, number>;
	bars: Map<GanttKey, Bar>;
	lines: number;
};

export function buildRows(input: RowsInput): RowsOutput {
	const { tasks, rows: given, expanded, timeZone } = input;
	const nodes: readonly (GanttRow | GanttTask)[] = given ?? tasks;
	const known = new Map(nodes.map((node) => [node.id, node]));
	const children = new Map<GanttKey | undefined, (GanttRow | GanttTask)[]>();
	for (const node of nodes) {
		// A parent that is not there: the row goes to the top, and it does not get lost.
		const { parentId } = node;
		const parent = parentId != null && known.has(parentId) ? parentId : undefined;
		const list = children.get(parent);
		if (list) list.push(node);
		else children.set(parent, [node]);
	}

	const bars = new Map<GanttKey, Bar>();
	const barsOfRow = new Map<GanttKey, Bar[]>();
	for (const task of tasks) {
		if (!task.start) continue;
		const bar = input.barOf(task);
		bars.set(task.id, bar);
		if (!given || task.rowId === undefined) continue;
		const list = barsOfRow.get(task.rowId);
		if (list) list.push(bar);
		else barsOfRow.set(task.rowId, [bar]);
	}

	const rows: Row[] = [];
	const rowOfTask = new Map<GanttKey, number>();
	const rowOfNode = new Map<GanttKey, number>();
	const visited = new Set<GanttKey>();
	let top = 0;

	/** Adds a row and the rows in it. Gives the bars below it, for the summary of the group. */
	function visit(
		node: GanttRow | GanttTask,
		level: number,
		position: number,
		siblings: number,
		shown: boolean,
		nearest: number
	): Bar[] {
		visited.add(node.id);
		const inside = (children.get(node.id) ?? []).filter((child) => !visited.has(child.id));
		const open = !expanded || expanded.has(node.id);
		let index = nearest;
		let row: Row | undefined;
		if (shown) {
			index = rows.length;
			row = {
				id: node.id,
				key: `${typeof node.id}:${node.id}`,
				title: node.title,
				source: node,
				level,
				position,
				siblings,
				parentId: level > 1 ? (node.parentId ?? undefined) : undefined,
				expandable: inside.length > 0,
				expanded: inside.length > 0 && open,
				bars: [],
				lanes: [],
				top: 0,
				lines: 1
			};
			rows.push(row);
		}
		rowOfNode.set(node.id, index);

		if (row && given) {
			row.bars = barsOfRow.get(node.id) ?? [];
			row.lanes = packRow(row.bars, input.milestoneLength);
			row.lines = row.lanes.reduce((lines, lane) => Math.max(lines, lane + 1), 1);
		}
		if (row) {
			row.top = top;
			top += row.lines;
		}

		const below = inside.flatMap((child, at) =>
			visit(child, level + 1, at + 1, inside.length, shown && open, index)
		);
		if (given) return below;
		let own = bars.get(node.id);
		if (!own && inside.length) {
			own = summaryOf(node as GanttTask, below, timeZone) ?? undefined;
			if (own) bars.set(node.id, own);
		}
		if (row && own) {
			row.bars = [own];
			row.lanes = [0];
		}
		return own && !own.summary ? [own, ...below] : below;
	}

	const roots = children.get(undefined) ?? [];
	roots.forEach((node, index) => visit(node, 1, index + 1, roots.length, true, -1));
	// Rows that are the parent of each other have no top. They stay on the screen too.
	for (const node of nodes) if (!visited.has(node.id)) visit(node, 1, 1, 1, true, -1);

	for (const task of tasks) {
		const index = rowOfNode.get(given ? task.rowId! : task.id);
		if (index !== undefined) rowOfTask.set(task.id, index);
	}
	return { rows, rowOfTask, bars, lines: top };
}

/**
 * The line of each bar of a row. It sorts `bars`, which come in the order of your tasks, by their
 * start: a tie keeps that order.
 */
export function packRow(bars: Bar[], milestoneLength: number): number[] {
	bars.sort((a, b) => a.start - b.start || b.end - a.end);
	return lanesOf(bars, milestoneLength);
}

/** Puts the bars that overlap on different lines. The bars come in the order of their start. */
export function lanesOf(bars: readonly Bar[], milestoneLength: number): number[] {
	const ends: number[] = [];
	return bars.map((bar) => {
		const { start, end } = bar.milestone ? around(bar, milestoneLength) : bar;
		let lane = ends.findIndex((last) => last <= start);
		if (lane < 0) lane = ends.length;
		ends[lane] = Math.max(end, start + 1);
		return lane;
	});
}

function around({ start, end }: Bar, length: number) {
	const middle = (start + end) / 2;
	return { start: middle - length / 2, end: middle + length / 2 };
}

/** The first row that ends after a line. */
export function rowAtLine(rows: readonly Row[], line: number): number {
	let low = 0;
	let high = rows.length - 1;
	while (low < high) {
		const middle = (low + high) >> 1;
		if (rows[middle].top + rows[middle].lines > line) high = middle;
		else low = middle + 1;
	}
	return low;
}

// --- Changes ----------------------------------------------------------------------------------

export type Shift = { months?: number; days?: number; minutes?: number };

function shiftDay(day: number, { months = 0, days = 0 }: Shift) {
	return (months ? addMonthsToDay(day, months) : day) + days;
}

function shiftInstant(instant: number, shift: Shift, timeZone: string) {
	if (shift.minutes) return instant + shift.minutes * MINUTE_MS;
	const { day, minutes } = toWall(instant, timeZone);
	const next = shiftDay(day, shift);
	return next === day ? instant : toInstant(next, minutes, timeZone);
}

/** Moves a bar. It keeps its length: the days of full days, and the exact time of the others. */
export function shiftEntry<T>(
	entry: Entry<T>,
	shift: Shift,
	timeZone: string,
	rowId = entry.resourceId
): Entry<T> {
	if (entry.allDay) {
		const start = shiftDay(entry.startDay, shift);
		return allDayEntry(entry.event, rowId, start, start + entry.endDay - entry.startDay);
	}
	const from = shiftInstant(entry.from, shift, timeZone);
	return timedEntry(entry.event, rowId, from, from + entry.to - entry.from, timeZone);
}

/** Moves one side of a bar. A bar keeps one day, or one step of `snap` minutes. */
export function resizeEntry<T>(
	entry: Entry<T>,
	edge: 'start' | 'end',
	shift: Shift,
	snap: number,
	timeZone: string
): Entry<T> {
	const { event, resourceId, startDay, endDay } = entry;
	if (entry.allDay) {
		return edge === 'start'
			? allDayEntry(event, resourceId, Math.min(shiftDay(startDay, shift), endDay), endDay)
			: allDayEntry(event, resourceId, startDay, Math.max(shiftDay(endDay, shift), startDay));
	}
	// A bar that is shorter than one step can keep its length.
	const least = Math.min(snap * MINUTE_MS, entry.to - entry.from);
	let { from, to } = entry;
	if (edge === 'start') from = Math.min(shiftInstant(from, shift, timeZone), to - least);
	else to = Math.max(shiftInstant(to, shift, timeZone), from + least);
	return timedEntry(event, resourceId, from, to, timeZone);
}

// --- Dependencies -----------------------------------------------------------------------------

export type Anchor = { left: number; right: number; y: number };

const GAP = 10;
const ARROW = 5;

/** The line from one bar to a different one: straight lines, and an arrow at its end. */
export function linkPath(
	from: Anchor,
	to: Anchor,
	type: GanttDependencyType,
	halfRow: number
): string {
	const [source, target] = type.split('-');
	// 1 is a line on the right of its bar, and -1 is a line on the left.
	const out = source === 'finish' ? 1 : -1;
	const into = target === 'finish' ? 1 : -1;
	const x1 = out > 0 ? from.right : from.left;
	const x2 = into > 0 ? to.right : to.left;
	const a = x1 + out * GAP;
	const b = x2 + into * GAP;
	let path = `M${x1} ${from.y}`;
	if (out === into) path += `H${out > 0 ? Math.max(a, b) : Math.min(a, b)}V${to.y}`;
	else if ((b - a) * out >= 0) path += `H${a}V${to.y}`;
	else path += `H${a}V${from.y + (to.y < from.y ? -halfRow : halfRow)}H${b}V${to.y}`;
	return `${path}H${x2}m${into * ARROW} -${ARROW}l${-into * ARROW} ${ARROW}l${into * ARROW} ${ARROW}`;
}

/** Whether the second task goes before its dependency lets it. */
export function isBroken(from: Bar, to: Bar, type: GanttDependencyType): boolean {
	const [source, target] = type.split('-');
	const first = source === 'finish' ? from.end : from.start;
	return (target === 'finish' ? to.end : to.start) < first;
}
