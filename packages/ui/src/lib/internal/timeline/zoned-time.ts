/**
 * Dates and times of a named time zone, for the components with a time axis.
 *
 * Two kinds of numbers go around:
 *
 * - An *instant* is a count of milliseconds since the epoch.
 * - A *day* is a count of days since 1970-01-01, with no time zone: a square of a wall calendar.
 *   A place in a day is a day and the minutes that a clock on the wall shows, 0 to 1440.
 *
 * Only `offsetAt` asks the runtime about a time zone. The rest is arithmetic, thus no local time
 * of the machine gets into a result.
 */

import { createUtcDate, formatDateOnlyValue, isValidDateOnlyValue } from '../../utils/date-only.js';

export const MINUTE_MS = 60_000;
export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;
export const DAY_MINUTES = 1440;

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}([.,]\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * The instant of an ISO 8601 date and time. It must name its zone, with `Z` or with an offset:
 * without one, the same text is a different instant on each machine that reads it.
 */
export function parseInstant(value: string, name: string): number {
	const instant = INSTANT.test(value) ? Date.parse(value.replace(',', '.')) : NaN;
	if (Number.isNaN(instant)) {
		throw new Error(
			`${name} is "${value}". Give a date (2026-03-09), or a date and a time with its zone ` +
				'(2026-03-09T14:30:00Z or 2026-03-09T09:30:00-05:00).'
		);
	}
	return instant;
}

/** The day of a `YYYY-MM-DD` date, or `null` when the text is not one. */
export function parseDay(value: string): number | null {
	return isValidDateOnlyValue(value) ? Date.parse(value) / DAY_MS : null;
}

export function formatDay(day: number): string {
	return formatDateOnlyValue(new Date(day * DAY_MS));
}

/** 0 (Sunday) to 6. */
export function weekdayOf(day: number): number {
	// Day 0 was a Thursday.
	return (((day + 4) % 7) + 7) % 7;
}

/** The first day of the month that is `months` after the month of `day`. */
export function monthStart(day: number, months = 0): number {
	const date = new Date(day * DAY_MS);
	return createUtcDate(date.getUTCFullYear(), date.getUTCMonth() + months, 1).getTime() / DAY_MS;
}

/** The same day of a different month, or the last day of a shorter one. */
export function addMonthsToDay(day: number, months: number): number {
	const start = monthStart(day, months);
	return Math.min(start + day - monthStart(day), monthStart(start, 1) - 1);
}

type Zone = {
	format: Intl.DateTimeFormat;
	/** The offset of each day (UTC) with one offset only, or `null` for a day that changes it. */
	days: Map<number, number | null>;
};

const zones = new Map<string, Zone>();

function readOffset(zone: Zone, instant: number): number {
	// "3/8/2026, GMT-05:00". Zero is "GMT".
	const match = /GMT([+-])(\d+):(\d+)(?::(\d+))?$/.exec(zone.format.format(instant));
	if (!match) return 0;
	const [, sign, hours, minutes, seconds = 0] = match;
	return (sign === '-' ? -1 : 1) * (+hours * 3600 + +minutes * 60 + +seconds) * 1000;
}

/** What to add to an instant for the time on the wall, in milliseconds. */
export function offsetAt(instant: number, timeZone: string): number {
	let zone = zones.get(timeZone);
	if (!zone) {
		zone = {
			format: new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }),
			days: new Map()
		};
		zones.set(timeZone, zone);
	}
	const day = Math.floor(instant / DAY_MS);
	let offset = zone.days.get(day);
	if (offset === undefined) {
		const start = readOffset(zone, day * DAY_MS);
		offset = start === readOffset(zone, (day + 1) * DAY_MS) ? start : null;
		if (zone.days.size > 4000) zone.days.clear();
		zone.days.set(day, offset);
	}
	return offset ?? readOffset(zone, instant);
}

export type WallTime = { day: number; minutes: number };

/** The day and the time of a clock on the wall, at an instant. */
export function toWall(instant: number, timeZone: string): WallTime {
	const local = instant + offsetAt(instant, timeZone);
	const day = Math.floor(local / DAY_MS);
	return { day, minutes: (local - day * DAY_MS) / MINUTE_MS };
}

/**
 * The instant of a time on the wall. A time that comes two times (the clock goes back) is the
 * first of them. A time that does not exist (the clock goes forward) moves on by the length of
 * the gap: 02:30 becomes 03:30.
 */
export function toInstant(day: number, minutes: number, timeZone: string): number {
	const local = day * DAY_MS + minutes * MINUTE_MS;
	const before = offsetAt(local - DAY_MS, timeZone);
	const after = offsetAt(local + DAY_MS, timeZone);
	if (before === after) return local - before;
	for (const offset of [before, after]) {
		if (offsetAt(local - offset, timeZone) === offset) return local - offset;
	}
	return local - before;
}

/** An instant as ISO 8601 with the offset of the zone: `2026-03-09T09:30:00-05:00`. */
export function formatInstant(instant: number, timeZone: string): string {
	const offset = offsetAt(instant, timeZone);
	const text = new Date(instant + offset).toISOString().slice(0, 19);
	const minutes = Math.round(Math.abs(offset) / MINUTE_MS);
	const pad = (value: number) => String(value).padStart(2, '0');
	return `${text}${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

export type ClockChange = {
	/** `gap`: the times do not exist. `repeat`: the times come two times. */
	kind: 'gap' | 'repeat';
	/** The first and the last minute on the wall, in the day. */
	start: number;
	end: number;
};

/** The time that a clock change takes out of a day (23 hours), or puts in it again (25 hours). */
export function clockChangeOf(day: number, timeZone: string): ClockChange | null {
	let from = toInstant(day, 0, timeZone);
	let to = toInstant(day + 1, 0, timeZone);
	const before = offsetAt(from, timeZone);
	const shift = offsetAt(to, timeZone) - before;
	// A clock that changes at midnight changes at the end of the day before for this search.
	if (shift === 0) return null;
	while (to - from > 1000) {
		const middle = Math.floor((from + to) / 2000) * 1000;
		if (offsetAt(middle, timeZone) === before) from = middle;
		else to = middle;
	}
	const wall = (to + before - day * DAY_MS) / MINUTE_MS;
	const moved = wall + shift / MINUTE_MS;
	const [start, end] = [Math.max(0, Math.min(wall, moved)), Math.max(wall, moved)];
	if (start >= DAY_MINUTES || end <= start) return null;
	return { kind: shift > 0 ? 'gap' : 'repeat', start, end: Math.min(end, DAY_MINUTES) };
}

let systemZone: string | undefined;

/** The time zone of the machine. */
export function getSystemTimeZone(): string {
	return (systemZone ??= new Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/** The minutes of a `HH:mm` time, where `24:00` is the end of the day. */
export function parseClock(value: string): number {
	const match = /^(\d{2}):(\d{2})$/.exec(value);
	const minutes = match ? +match[1] * 60 + +match[2] : NaN;
	if (!(minutes <= DAY_MINUTES) || +match![2] > 59) {
		throw new Error(`"${value}" is not a time. Give 24 hours, such as "09:30".`);
	}
	return minutes;
}
