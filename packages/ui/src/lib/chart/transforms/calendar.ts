import { read, type Channel } from '../internal/channel.js';

/** The settings of `calendarDays`. */
export type CalendarOptions<T> = {
	/** The channel of the date of a row. The day is the day of the date in the time zone of the page. */
	date: Channel<T, Date>;
	/** The channel of the value of a row. Two rows of one day are added. */
	value: Channel<T, number>;
	/** The first day of a week, from 0 for Sunday. The default is 1: Monday. */
	weekStart?: number;
	/** The locale of the names of the days. The default is the locale of the page. */
	locale?: string;
	/** The value of a day without a row, between the first and the last day. The default is `null`. */
	fill?: number | null;
};

/** A day of a calendar: one cell of a calendar heatmap. */
export type CalendarDay = {
	/** The day, at midnight in the time zone of the page. */
	date: Date;
	/** The first day of the week as text, for example `2026-01-05`. It is the category of the column. */
	week: string;
	/** The short name of the day of the week. It is the category of the row. */
	weekday: string;
	/** The sum of the values of the day, or `null` for a day without a value. */
	value: number | null;
};

const DAY = 864e5;

/** The number of a calendar day. It counts days, thus a day with 23 or 25 hours is one day. */
const dayOf = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;

/** The first three parts of the ISO text of a day. */
const text = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

/**
 * The days of a calendar heatmap, from the first to the last week of the rows. All of the weeks
 * have seven days, in order, thus the scales show the days and the weeks in order. A day before the
 * first row or after the last row has no value.
 */
export function calendarDays<T>(rows: readonly T[], options: CalendarOptions<T>): CalendarDay[] {
	const { date, value, weekStart = 1, locale, fill = null } = options;
	const sums = new Map<number, number>();
	let [first, last] = [Infinity, -Infinity];
	rows.forEach((row, index) => {
		const [when, v] = [read(date, row, index), read(value, row, index)];
		if (!(when instanceof Date) || Number.isNaN(+when)) return;
		const day = dayOf(when);
		first = Math.min(first, day);
		last = Math.max(last, day);
		if (typeof v === 'number' && Number.isFinite(v)) sums.set(day, (sums.get(day) ?? 0) + v);
	});
	if (first > last) return [];
	// The day 0 is a Thursday.
	const offset = (day: number) => (((day + 4 - weekStart) % 7) + 7) % 7;
	const format = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
	const out: CalendarDay[] = [];
	for (let day = first - offset(first); day <= last + 6 - offset(last); day++) {
		const utc = new Date(day * DAY);
		out.push({
			date: new Date(utc.getUTCFullYear(), utc.getUTCMonth(), utc.getUTCDate()),
			week: text(day - offset(day)),
			weekday: format.format(utc),
			value: sums.get(day) ?? (day >= first && day <= last ? fill : null)
		});
	}
	return out;
}
