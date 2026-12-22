import { describe, expect, it } from 'vitest';
import {
	addMonthsToDay,
	clockChangeOf,
	formatDay,
	formatInstant,
	monthStart,
	offsetAt,
	parseClock,
	parseDay,
	parseInstant,
	toInstant,
	toWall,
	weekdayOf
} from './zoned-time.js';

const NEW_YORK = 'America/New_York';
const day = (value: string) => parseDay(value)!;
const at = (value: string) => Date.parse(value);

describe('parseInstant', () => {
	it('reads a time with Z or with an offset', () => {
		expect(parseInstant('2026-03-09T14:30:00Z', 'x')).toBe(at('2026-03-09T14:30:00Z'));
		expect(parseInstant('2026-03-09T09:30-05:00', 'x')).toBe(at('2026-03-09T14:30:00Z'));
		expect(parseInstant('2026-03-09T09:30:00.000-0500', 'x')).toBe(at('2026-03-09T14:30:00Z'));
	});

	it.each(['2026-03-09T14:30:00', '2026-03-09 14:30:00', '2026-03-09', 'today', ''])(
		'refuses %j, which names no zone',
		(value) => {
			expect(() => parseInstant(value, 'The start')).toThrow(/The start is .* with its zone/);
		}
	);
});

describe('days', () => {
	it('counts days without a time zone', () => {
		expect(day('1970-01-01')).toBe(0);
		expect(formatDay(day('2024-02-29') + 1)).toBe('2024-03-01');
		expect(parseDay('2026-02-30')).toBeNull();
		expect(weekdayOf(day('2026-03-09'))).toBe(1);
		expect(weekdayOf(day('1969-12-28'))).toBe(0);
	});

	it('moves by months, and stays in a shorter month', () => {
		expect(formatDay(addMonthsToDay(day('2026-01-31'), 1))).toBe('2026-02-28');
		expect(formatDay(addMonthsToDay(day('2026-01-15'), -1))).toBe('2025-12-15');
		expect(formatDay(monthStart(day('2026-01-15'), 12))).toBe('2027-01-01');
	});
});

describe('time zones', () => {
	it('gives the offset on each side of a clock change', () => {
		expect(offsetAt(at('2026-03-08T06:59:59Z'), NEW_YORK)).toBe(-5 * 3_600_000);
		expect(offsetAt(at('2026-03-08T07:00:00Z'), NEW_YORK)).toBe(-4 * 3_600_000);
		expect(offsetAt(at('2026-03-08T07:00:00Z'), 'Asia/Kolkata')).toBe(5.5 * 3_600_000);
		expect(offsetAt(at('2026-03-08T07:00:00Z'), 'UTC')).toBe(0);
	});

	it('goes from an instant to the wall and back', () => {
		for (const zone of [NEW_YORK, 'Asia/Kathmandu', 'Pacific/Apia', 'America/Bogota', 'UTC']) {
			for (let hour = 0; hour < 24 * 400; hour += 7) {
				const instant = at('2026-01-01T00:00:00Z') + hour * 3_600_000;
				const wall = toWall(instant, zone);
				const back = toInstant(wall.day, wall.minutes, zone);
				// The hour that comes two times gives its first one.
				expect([0, 3_600_000]).toContain(instant - back);
				expect(toWall(back, zone)).toEqual(wall);
			}
		}
	});

	it('moves a time that does not exist past the gap', () => {
		expect(formatInstant(toInstant(day('2026-03-08'), 150, NEW_YORK), NEW_YORK)).toBe(
			'2026-03-08T03:30:00-04:00'
		);
	});

	it('takes the first of a time that comes two times', () => {
		expect(formatInstant(toInstant(day('2026-11-01'), 90, NEW_YORK), NEW_YORK)).toBe(
			'2026-11-01T01:30:00-04:00'
		);
	});

	it('knows a day of 23 hours and a day of 25 hours', () => {
		const hours = (value: string) =>
			(toInstant(day(value) + 1, 0, NEW_YORK) - toInstant(day(value), 0, NEW_YORK)) / 3_600_000;
		expect(hours('2026-03-08')).toBe(23);
		expect(hours('2026-11-01')).toBe(25);
		expect(hours('2026-06-01')).toBe(24);
	});

	it('finds the clock change of a day', () => {
		expect(clockChangeOf(day('2026-03-08'), NEW_YORK)).toEqual({
			kind: 'gap',
			start: 120,
			end: 180
		});
		expect(clockChangeOf(day('2026-11-01'), NEW_YORK)).toEqual({
			kind: 'repeat',
			start: 60,
			end: 120
		});
		expect(clockChangeOf(day('2026-06-01'), NEW_YORK)).toBeNull();
		expect(clockChangeOf(day('2026-10-04'), 'Australia/Lord_Howe')).toEqual({
			kind: 'gap',
			start: 120,
			end: 150
		});
	});

	it('writes the offset of the zone', () => {
		expect(formatInstant(at('2026-03-09T14:30:00Z'), 'America/Bogota')).toBe(
			'2026-03-09T09:30:00-05:00'
		);
		expect(formatInstant(at('2026-03-09T14:30:00Z'), 'UTC')).toBe('2026-03-09T14:30:00+00:00');
	});
});

describe('parseClock', () => {
	it('reads 24 hours', () => {
		expect(parseClock('00:00')).toBe(0);
		expect(parseClock('09:30')).toBe(570);
		expect(parseClock('24:00')).toBe(1440);
	});

	it.each(['9:30', '24:30', '10:60', 'noon'])('refuses %j', (value) => {
		expect(() => parseClock(value)).toThrow(/is not a time/);
	});
});
