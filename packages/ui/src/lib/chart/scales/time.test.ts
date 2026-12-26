import { describe, expect, it } from 'vitest';
import { scaleTime, timeTicks } from './time.js';

const date = (...parts: number[]) =>
	+new Date(parts[0], parts[1] ?? 0, parts[2] ?? 1, parts[3] ?? 0, parts[4] ?? 0);
const iso = (values: number[]) =>
	values.map((v) => {
		const d = new Date(v);
		return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
	});

describe('timeTicks', () => {
	it('puts ticks on the first day of a year', () => {
		expect(iso(timeTicks(date(2014, 3), date(2019, 6), 5))).toEqual([
			'2015-1-1 0:00',
			'2016-1-1 0:00',
			'2017-1-1 0:00',
			'2018-1-1 0:00',
			'2019-1-1 0:00'
		]);
	});

	it('puts ticks on round years for a long span', () => {
		expect(iso(timeTicks(date(1990), date(2030), 4))).toEqual([
			'1990-1-1 0:00',
			'2000-1-1 0:00',
			'2010-1-1 0:00',
			'2020-1-1 0:00',
			'2030-1-1 0:00'
		]);
	});

	it('puts ticks on the first day of a month and of a quarter', () => {
		expect(iso(timeTicks(date(2025, 0, 15), date(2025, 4, 2), 4))).toEqual([
			'2025-2-1 0:00',
			'2025-3-1 0:00',
			'2025-4-1 0:00',
			'2025-5-1 0:00'
		]);
		expect(iso(timeTicks(date(2025, 0), date(2025, 11, 31), 4))).toEqual([
			'2025-1-1 0:00',
			'2025-4-1 0:00',
			'2025-7-1 0:00',
			'2025-10-1 0:00'
		]);
	});

	it('puts ticks on Sundays for weeks, and on round hours', () => {
		const weeks = timeTicks(date(2025, 0, 1), date(2025, 1, 15), 6);
		expect(weeks.every((v) => new Date(v).getDay() === 0)).toBe(true);
		expect(iso(timeTicks(date(2025, 0, 1, 0), date(2025, 0, 1, 12), 4))).toEqual([
			'2025-1-1 0:00',
			'2025-1-1 3:00',
			'2025-1-1 6:00',
			'2025-1-1 9:00',
			'2025-1-1 12:00'
		]);
	});
});

describe('scaleTime', () => {
	const scale = scaleTime([date(2015), date(2025)], [0, 100]);

	it('maps dates in proportion', () => {
		expect(scale(date(2015))).toBe(0);
		expect(scale(date(2025))).toBe(100);
	});

	/** The labels of the ticks between two dates, with ` / ` between the lines of a label. */
	const labels = (from: number, to: number, count: number) => {
		const scale = scaleTime([from, to], [0, 100]);
		return scale
			.ticks(count)
			.map(scale.tickFormat(count, 'en-US'))
			.map((label) => label.replace('\n', ' / ').replace(/\u202f/g, ' '));
	};

	it('writes the same calendar field at each tick', () => {
		expect(labels(date(2023), date(2025), 2)).toEqual(['2023', '2024', '2025']);
		expect(labels(date(2025, 5, 1), date(2025, 5, 7), 3)).toEqual([
			'Jun 1',
			'Jun 3',
			'Jun 5',
			'Jun 7'
		]);
		// Weeks: a Sunday can be the first day of a month.
		expect(labels(date(2025, 5, 1), date(2025, 5, 16), 2)).toEqual(['Jun 1', 'Jun 8', 'Jun 15']);
	});

	it('adds the year on a second line where it starts, and shows a day at midnight', () => {
		expect(labels(date(2024, 9), date(2025, 6), 4)).toEqual(['Oct', 'Jan / 2025', 'Apr', 'Jul']);
		expect(labels(date(2024, 11, 31), date(2025, 0, 2), 2)).toEqual([
			'Dec 31',
			'Jan 1 / 2025',
			'Jan 2'
		]);
		expect(labels(date(2025, 0, 1, 18), date(2025, 0, 2, 6), 2)).toEqual([
			'6:00 PM',
			'Jan 2',
			'6:00 AM'
		]);
		expect(labels(date(2025, 0, 5), date(2025, 0, 5, 0, 1), 2)).toEqual([
			'Jan 5',
			'12:00:30 AM',
			'12:01:00 AM'
		]);
	});

	it('writes a value as precise as the data', () => {
		expect(scale.valueFormat([date(2015), date(2016)], 'en-US')(date(2015))).toBe('2015');
		expect(scale.valueFormat([date(2015, 1)], 'en-US')(date(2015, 1))).toBe('February 2015');
		expect(scale.valueFormat([date(2015, 1, 3)], 'en-US')(date(2015, 1, 3))).toBe('Feb 3, 2015');
	});

	it('extends the domain to calendar boundaries', () => {
		const [start, stop] = scaleTime([date(2015, 3), date(2019, 7)], [0, 1]).nice(5);
		expect(iso([start, stop])).toEqual(['2015-1-1 0:00', '2020-1-1 0:00']);
	});
});
