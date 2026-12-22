import { describe, expect, it } from 'vitest';
import { calendarDays } from './calendar.js';

type Row = { day: Date; n: number | null };
const options = { date: 'day', value: 'n', locale: 'en-US' } as const;
const row = (y: number, m: number, d: number, n: number | null = 1, h = 0): Row => ({
	day: new Date(y, m - 1, d, h),
	n
});

describe('calendarDays', () => {
	it('gives full weeks in order, and no value to the days out of the rows', () => {
		// 2026-01-07 is a Wednesday, and 2026-01-12 is a Monday.
		const days = calendarDays([row(2026, 1, 7, 3), row(2026, 1, 12, 5)], options);
		expect(days).toHaveLength(14);
		expect(days.slice(0, 7).map((d) => d.weekday)).toEqual([
			'Mon',
			'Tue',
			'Wed',
			'Thu',
			'Fri',
			'Sat',
			'Sun'
		]);
		expect([...new Set(days.map((d) => d.week))]).toEqual(['2026-01-05', '2026-01-12']);
		expect(days.map((d) => d.value)).toEqual([
			null,
			null,
			3,
			...Array(4).fill(null),
			5,
			...Array(6).fill(null)
		]);
	});

	it('starts the week on the day from the consumer', () => {
		const days = calendarDays([row(2026, 1, 7)], { ...options, weekStart: 0 });
		expect(days[0]).toMatchObject({ weekday: 'Sun', week: '2026-01-04' });
		expect(calendarDays([row(2026, 1, 4)], { ...options, weekStart: 0 })[0].week).toBe(
			'2026-01-04'
		);
	});

	it('adds the values of one day, and fills only the days between the rows', () => {
		const rows = [row(2026, 1, 5, 2, 1), row(2026, 1, 5, 3, 23), row(2026, 1, 8, 1)];
		const days = calendarDays(rows, { ...options, fill: 0 });
		expect(days.map((d) => d.value)).toEqual([5, 0, 0, 1, null, null, null]);
	});

	it('has each day one time over a full year, also when a day has 23 or 25 hours', () => {
		const rows = Array.from({ length: 366 }, (_, i) => row(2028, 1, 1 + i));
		const days = calendarDays(rows, options);
		expect(days.filter((d) => d.value === 1)).toHaveLength(366);
		expect(days.length % 7).toBe(0);
		const keys = days.map(
			(d) => `${d.date.getFullYear()}-${d.date.getMonth()}-${d.date.getDate()}`
		);
		expect(new Set(keys).size).toBe(days.length);
		// Each date is in the row of its weekday.
		const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
		expect(days.every((d) => names[d.date.getDay()] === d.weekday)).toBe(true);
	});

	it('works with dates before 1970, invalid dates and no rows', () => {
		expect(calendarDays([row(1969, 12, 31)], options)[0].week).toBe('1969-12-29');
		expect(calendarDays([{ day: new Date(NaN), n: 1 }], options)).toEqual([]);
		expect(calendarDays<Row>([], options)).toEqual([]);
		expect(calendarDays([row(2026, 1, 5, null)], options).every((d) => d.value === null)).toBe(
			true
		);
	});
});
