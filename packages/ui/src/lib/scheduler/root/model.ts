import { allDayEntry, timedEntry, type Entry } from '../../internal/timeline/entries.js';
import {
	compare,
	layoutColumns,
	layoutLanes,
	overlap,
	type ColumnSlot
} from '../../internal/timeline/lanes.js';
import {
	DAY_MINUTES,
	MINUTE_MS,
	toInstant,
	weekdayOf
} from '../../internal/timeline/zoned-time.js';
import type { SchedulerKey, SchedulerRange } from '../types.js';

/** Whether an entry is in the columns of a resource. Without an id, it is in each one. */
export function isInResource(
	entry: { resourceId?: SchedulerKey },
	resourceId: SchedulerKey | undefined
): boolean {
	return (
		resourceId === undefined || entry.resourceId === undefined || entry.resourceId === resourceId
	);
}

export type Block<T> = {
	entry: Entry<T>;
	/** The minutes in the day. */
	start: number;
	end: number;
	continuesBefore: boolean;
	continuesAfter: boolean;
};

/** The shortest block, in minutes: a shorter event still has a place for its name. */
const MIN_BLOCK = 15;

/** The part of an entry in one day, or `null` when it has none between `dayStart` and `dayEnd`. */
export function blockOf<T>(
	entry: Entry<T>,
	day: number,
	dayStart: number,
	dayEnd: number
): Block<T> | null {
	if (day < entry.startDay || day > entry.endDay) return null;
	const start = day === entry.startDay ? entry.startMinutes : 0;
	let end = day === entry.endDay ? entry.endMinutes : DAY_MINUTES;
	// A clock that goes back can end an event before its start on the wall: its real length then.
	if (end <= start) end = start + (entry.to - entry.from) / MINUTE_MS;
	end = Math.min(DAY_MINUTES, Math.max(end, start + MIN_BLOCK));
	if (start >= dayEnd || end <= dayStart) return null;
	return {
		entry,
		start: Math.max(start, dayStart),
		end: Math.min(end, dayEnd),
		continuesBefore: day > entry.startDay || start < dayStart,
		continuesAfter: day < entry.endDay || end > dayEnd
	};
}

/** A block with its place across the column of the day. */
export type PlacedBlock<T> = Block<T> & ColumnSlot;

/** The blocks of one column, with overlapping ones side by side, in the order of time. */
export function blocksOf<T>(
	entries: readonly Entry<T>[],
	day: number,
	dayStart: number,
	dayEnd: number
): PlacedBlock<T>[] {
	const blocks: Block<T>[] = [];
	for (const entry of entries) {
		const block = entry.bar ? null : blockOf(entry, day, dayStart, dayEnd);
		if (block) blocks.push(block);
	}
	blocks.sort(compare);
	return layoutColumns(blocks).map((slot, index) => ({ ...blocks[index], ...slot }));
}

export type Bar<T> = {
	entry: Entry<T>;
	/** The index of the first column, and the index after the last one. */
	start: number;
	end: number;
	lane: number;
	continuesBefore: boolean;
	continuesAfter: boolean;
};

/**
 * The bars of a row of days. `days` can miss days (a hidden weekend): a bar goes over the gap, and
 * an event with no day in the row has no bar.
 */
export function barsOf<T>(entries: readonly Entry<T>[], days: readonly number[]): Bar<T>[] {
	const bars: Omit<Bar<T>, 'lane'>[] = [];
	for (const entry of entries) {
		let start = -1;
		let end = -1;
		for (let index = 0; index < days.length; index++) {
			if (days[index] < entry.startDay || days[index] > entry.endDay) continue;
			if (start < 0) start = index;
			end = index + 1;
		}
		if (start < 0) continue;
		bars.push({
			entry,
			start,
			end,
			continuesBefore: entry.startDay < days[start],
			continuesAfter: entry.endDay > days[end - 1]
		});
	}
	// The bars first, then the events of the day in the order of time.
	bars.sort(
		(a, b) =>
			+b.entry.bar - +a.entry.bar ||
			compare(a, b) ||
			+b.entry.allDay - +a.entry.allDay ||
			a.entry.from - b.entry.from
	);
	const lanes = layoutLanes(bars);
	return bars.map((bar, index) => ({ ...bar, lane: lanes[index] }));
}

/** Whether a range stops an entry. A range with a time does not stop an event of full days. */
export function isBlockedBy(entry: Entry<unknown>, range: Entry<SchedulerRange>): boolean {
	if (range.event?.blocked === false) return false;
	if (range.resourceId !== undefined && !isInResource(range, entry.resourceId)) return false;
	if (!range.allDay && !entry.allDay) {
		return overlap({ start: entry.from, end: entry.to }, { start: range.from, end: range.to });
	}
	return range.allDay && entry.startDay <= range.endDay && entry.endDay >= range.startDay;
}

/** The first day of a week. */
export function weekStart(day: number, firstWeekday: number): number {
	return day - ((weekdayOf(day) - firstWeekday + 7) % 7);
}

/** `count` days that are not hidden, from `day` on (or back from it). */
export function takeDays(
	day: number,
	count: number,
	hidden: ReadonlySet<number>,
	step: 1 | -1 = 1
): number[] {
	const days: number[] = [];
	if (hidden.size >= 7) return days;
	for (let next = day; days.length < count; next += step) {
		if (!hidden.has(weekdayOf(next))) days.push(next);
	}
	return days;
}

/** A place that the pointer or the keyboard aims at. */
export type Aim = {
	/**
	 * `time` is the grid of hours. `allday` is the row above it, and it takes the time out of an
	 * event. `date` is a day of a month, and an event keeps its time in it.
	 */
	mode: 'time' | 'allday' | 'date';
	day: number;
	minutes: number;
	resourceId: SchedulerKey | undefined;
};

export type PlaceOptions = {
	timeZone: string;
	snap: number;
	slot: number;
	dayStart: number;
	dayEnd: number;
};

/** The length of an event that gets a time, when it had none. */
const DEFAULT_LENGTH = 60 * MINUTE_MS;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/**
 * The entry after a move from one place to another. An event with a time keeps its length to the
 * second, also across a clock change.
 */
export function moveEntry<T>(
	entry: Entry<T>,
	grab: Aim,
	aim: Aim,
	options: PlaceOptions,
	length = entry.allDay ? DEFAULT_LENGTH : entry.to - entry.from
): Entry<T> {
	const { timeZone, snap, dayStart, dayEnd } = options;
	const { event } = entry;
	// An event of each resource stays one.
	const resourceId =
		entry.resourceId === undefined ? undefined : (aim.resourceId ?? entry.resourceId);
	const days = aim.day - grab.day;

	if (aim.mode === 'time' && entry.allDay) {
		const minutes = clamp(Math.floor(aim.minutes / snap) * snap, dayStart, dayEnd - snap);
		const from = toInstant(aim.day, minutes, timeZone);
		return timedEntry(event, resourceId, from, from + length, timeZone);
	}
	if (aim.mode === 'allday' && !entry.bar) return allDayEntry(event, resourceId, aim.day, aim.day);
	if (entry.allDay) {
		return allDayEntry(event, resourceId, entry.startDay + days, entry.endDay + days);
	}

	let minutes = entry.startMinutes;
	if (aim.mode === 'time' && !entry.bar) {
		const distance = aim.minutes - grab.minutes;
		if (Math.abs(distance) >= snap / 2) minutes = Math.round((minutes + distance) / snap) * snap;
		if (entry.startDay === entry.endDay) {
			minutes = clamp(minutes, dayStart, Math.max(dayStart, dayEnd - length / MINUTE_MS));
		}
	}
	const from =
		days === 0 && minutes === entry.startMinutes
			? entry.from
			: toInstant(entry.startDay + days, minutes, timeZone);
	return timedEntry(event, resourceId, from, from + length, timeZone);
}

/**
 * The entry after its start or its end goes to a place. It keeps one step of length. With `grab`, the
 * place where the pointer took the edge, the edge moves by the distance of the pointer: a finger holds
 * the handle some pixels inside the edge, and the edge must not jump to the finger.
 */
export function resizeEntry<T>(
	entry: Entry<T>,
	edge: 'start' | 'end',
	aim: Aim,
	options: PlaceOptions,
	grab?: Aim
): Entry<T> {
	const { timeZone, snap, dayStart, dayEnd } = options;
	const { event, resourceId, startDay, endDay } = entry;
	if (entry.allDay) {
		return edge === 'start'
			? allDayEntry(event, resourceId, Math.min(aim.day, endDay), endDay)
			: allDayEntry(event, resourceId, startDay, Math.max(aim.day, startDay));
	}
	const own =
		edge === 'start'
			? { day: startDay, minutes: entry.startMinutes }
			: { day: endDay, minutes: entry.endMinutes };
	const target =
		grab && !entry.bar
			? { day: own.day + aim.day - grab.day, minutes: own.minutes + aim.minutes - grab.minutes }
			: aim;
	const minutes = entry.bar
		? own.minutes
		: clamp(Math.round(target.minutes / snap) * snap, dayStart, dayEnd);
	// An edge that stays at its time on the wall keeps its instant: in the hour that comes back, the
	// wall alone gives the first of the two.
	const instant =
		target.day === own.day && minutes === own.minutes
			? edge === 'start'
				? entry.from
				: entry.to
			: toInstant(target.day, minutes, timeZone);
	const step = snap * MINUTE_MS;
	return edge === 'start'
		? timedEntry(event, resourceId, Math.min(instant, entry.to - step), entry.to, timeZone)
		: timedEntry(event, resourceId, entry.from, Math.max(instant, entry.from + step), timeZone);
}

/** The empty time between two places: full slots of one day, or full days. */
export function selectEntry(from: Aim, to: Aim, options: PlaceOptions): Entry<never> {
	const { timeZone, slot, dayStart, dayEnd } = options;
	const { day, resourceId } = from;
	if (from.mode !== 'time') {
		return allDayEntry<never>(null, resourceId, Math.min(day, to.day), Math.max(day, to.day));
	}
	const slotOf = (minutes: number) =>
		clamp(Math.floor((minutes - dayStart) / slot), 0, Math.ceil((dayEnd - dayStart) / slot) - 1);
	const [first, last] = [slotOf(from.minutes), slotOf(to.minutes)].sort((a, b) => a - b);
	const start = toInstant(day, dayStart + first * slot, timeZone);
	const end = toInstant(day, Math.min(dayStart + (last + 1) * slot, dayEnd), timeZone);
	return timedEntry<never>(
		null,
		resourceId,
		start,
		// The slot can be in the hour that a clock change takes out.
		Math.max(end, start + slot * MINUTE_MS),
		timeZone
	);
}
