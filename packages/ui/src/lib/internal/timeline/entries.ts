import {
	DAY_MINUTES,
	DAY_MS,
	formatDay,
	formatInstant,
	parseDay,
	parseInstant,
	toInstant,
	toWall
} from './zoned-time.js';

/** The dates of the bars, as numbers, for every component with a time axis. */

export type EntryKey = string | number;

/**
 * An event with its dates as numbers. An event with a time has its instants in `from` and `to`. An
 * event of full days has only days: it is not at an instant, and it does not move with a time zone.
 */
export type Entry<T> = {
	event: T | null;
	resourceId: EntryKey | undefined;
	allDay: boolean;
	from: number;
	to: number;
	/** The first and the last day. */
	startDay: number;
	endDay: number;
	/** The time on the wall in `startDay` and in `endDay`, 0 to 1440. */
	startMinutes: number;
	endMinutes: number;
	/** The event goes across the days: it takes full days, or 24 hours or more. */
	bar: boolean;
};

type Dated = { start: string; end?: string; resourceId?: EntryKey };

type Parsed<T> = { event: T; allDay: boolean; start: number; end: number };

const parsed = new WeakMap<Dated, Parsed<Dated> & { from: string; until: string }>();

/**
 * Reads the dates of an event: instants, or days for a date without a time. It remembers them for
 * the object, thus a change of one event does not read the dates of the others again.
 */
export function parseEvent<T extends Dated>(event: T, name: (event: T) => string): Parsed<T> {
	const { start, end = start } = event;
	const known = parsed.get(event);
	if (known && known.from === start && known.until === end)
		return known as Parsed<Dated> as Parsed<T>;
	const result = readEvent(event, start, end, name);
	parsed.set(event, { ...result, from: start, until: end });
	return result;
}

function readEvent<T extends Dated>(
	event: T,
	start: string,
	end: string,
	name: (event: T) => string
): Parsed<T> {
	const startDay = parseDay(start);
	const endDay = parseDay(end);
	const allDay = startDay !== null && endDay !== null;
	const from = allDay ? startDay : parseInstant(start, `The start of ${name(event)}`);
	const to = allDay ? endDay : parseInstant(end, `The end of ${name(event)}`);
	return { event, allDay, start: from, end: Math.max(from, to) };
}

/** The entry of an event with a time, from its instants. */
export function timedEntry<T>(
	event: T | null,
	resourceId: EntryKey | undefined,
	from: number,
	to: number,
	timeZone: string
): Entry<T> {
	const start = toWall(from, timeZone);
	const end = toWall(to, timeZone);
	// Midnight is the end of the day before, not a part of the next day.
	if (end.minutes === 0 && to > from) {
		end.day--;
		end.minutes = DAY_MINUTES;
	}
	return {
		event,
		resourceId,
		allDay: false,
		from,
		to,
		startDay: start.day,
		endDay: end.day,
		startMinutes: start.minutes,
		endMinutes: end.minutes,
		bar: to - from >= DAY_MS
	};
}

export function allDayEntry<T>(
	event: T | null,
	resourceId: EntryKey | undefined,
	startDay: number,
	endDay: number
): Entry<T> {
	return {
		event,
		resourceId,
		allDay: true,
		from: 0,
		to: 0,
		startDay,
		endDay,
		startMinutes: 0,
		endMinutes: DAY_MINUTES,
		bar: true
	};
}

/** The entries of the events between two days. Only these get the work of a time zone. */
export function entriesBetween<T extends Dated>(
	events: readonly T[],
	firstDay: number,
	lastDay: number,
	timeZone: string,
	name: (event: T) => string
): Entry<T>[] {
	const from = toInstant(firstDay, 0, timeZone);
	const to = toInstant(lastDay + 1, 0, timeZone);
	const entries: Entry<T>[] = [];
	for (const item of events) {
		const { event, allDay, start, end } = parseEvent(item, name);
		if (allDay) {
			if (start <= lastDay && end >= firstDay) {
				entries.push(allDayEntry(event, event.resourceId, start, end));
			}
		} else if (start < to && (end > from || (start === end && start === from))) {
			entries.push(timedEntry(event, event.resourceId, start, end, timeZone));
		}
	}
	return entries;
}

export type Placement = {
	start: string;
	end: string;
	allDay: boolean;
	resourceId?: EntryKey;
};

/** The dates of an entry, as the consumer gets them. */
export function placementOf(entry: Entry<unknown>, timeZone: string): Placement {
	const { allDay, resourceId } = entry;
	return {
		start: allDay ? formatDay(entry.startDay) : formatInstant(entry.from, timeZone),
		end: allDay ? formatDay(entry.endDay) : formatInstant(entry.to, timeZone),
		allDay,
		...(resourceId === undefined ? null : { resourceId })
	};
}

export function isSamePlace(a: Entry<unknown>, b: Entry<unknown>): boolean {
	return (
		a.allDay === b.allDay &&
		a.from === b.from &&
		a.to === b.to &&
		a.startDay === b.startDay &&
		a.endDay === b.endDay &&
		a.resourceId === b.resourceId
	);
}
