import { describe, expect, it } from 'vitest';
import { entriesBetween, placementOf } from '../../internal/timeline/entries.js';
import { formatDay, parseDay } from '../../internal/timeline/zoned-time.js';
import type { SchedulerEvent, SchedulerRange } from '../types.js';
import {
	barsOf,
	blocksOf,
	isBlockedBy,
	moveEntry,
	resizeEntry,
	selectEntry,
	takeDays,
	weekStart,
	type Aim
} from './model.js';

const day = (value: string) => parseDay(value)!;

function read(events: Omit<SchedulerEvent, 'id'>[], timeZone = 'UTC', from = '2026-01-01') {
	return entriesBetween(
		events.map((event, id) => ({ id, ...event })),
		day(from),
		day('2026-12-31'),
		timeZone,
		(event) => `the event ${event.id}`
	);
}

const one = (start: string, end: string, timeZone?: string) => read([{ start, end }], timeZone)[0];

const options = (timeZone = 'UTC') => ({
	timeZone,
	snap: 15,
	slot: 30,
	dayStart: 0,
	dayEnd: 1440
});

const aim = (date: string, minutes = 0, mode: Aim['mode'] = 'time', resourceId?: string): Aim => ({
	mode,
	day: day(date),
	minutes,
	resourceId
});

describe('entriesBetween', () => {
	it('reads the event in the zone of the screen', () => {
		const entry = one('2026-03-10T02:00:00Z', '2026-03-10T03:00:00Z', 'America/Bogota');
		expect(formatDay(entry.startDay)).toBe('2026-03-09');
		expect(entry.startMinutes).toBe(21 * 60);
	});

	it('does not move an event of full days with the zone', () => {
		for (const zone of ['America/Bogota', 'Pacific/Kiritimati', 'UTC']) {
			const entry = one('2026-03-09', '2026-03-10', zone);
			expect([formatDay(entry.startDay), formatDay(entry.endDay)]).toEqual([
				'2026-03-09',
				'2026-03-10'
			]);
		}
	});

	it('refuses a time without a zone, and names the event', () => {
		expect(() => one('2026-03-09T09:00:00', '2026-03-09T10:00:00Z')).toThrow(
			/The start of the event 0 is "2026-03-09T09:00:00"/
		);
	});

	it('takes only the events between the days', () => {
		const events = [
			{ start: '2025-12-31T22:00:00Z', end: '2026-01-01T00:00:00Z' },
			{ start: '2025-12-31T22:00:00Z', end: '2026-01-01T00:30:00Z' },
			{ start: '2025-12-30', end: '2025-12-31' },
			{ start: '2025-12-30', end: '2026-01-01' }
		];
		expect(read(events).map((entry) => entry.event!.id)).toEqual([1, 3]);
	});

	it('ends an event of midnight on the day before', () => {
		const entry = one('2026-03-09T22:00:00Z', '2026-03-10T00:00:00Z');
		expect([entry.startDay, entry.endMinutes]).toEqual([entry.endDay, 1440]);
	});

	it('reads the new dates of an object that changed', () => {
		const event = { id: 1, start: '2026-03-09', end: '2026-03-09' };
		const days = () =>
			entriesBetween([event], day('2026-01-01'), day('2026-12-31'), 'UTC', () => '')[0].startDay;
		expect(formatDay(days())).toBe('2026-03-09');
		event.start = event.end = '2026-03-12';
		expect(formatDay(days())).toBe('2026-03-12');
	});
});

describe('blocksOf', () => {
	it('splits an event that goes over midnight', () => {
		const entries = [one('2026-03-09T22:00:00Z', '2026-03-10T02:00:00Z')];
		expect(blocksOf(entries, day('2026-03-09'), 0, 1440)[0]).toMatchObject({
			start: 1320,
			end: 1440,
			continuesBefore: false,
			continuesAfter: true
		});
		expect(blocksOf(entries, day('2026-03-10'), 0, 1440)[0]).toMatchObject({
			start: 0,
			end: 120,
			continuesBefore: true,
			continuesAfter: false
		});
	});

	it('cuts an event at the first and the last hour', () => {
		const entries = [one('2026-03-09T06:00:00Z', '2026-03-09T09:00:00Z')];
		expect(blocksOf(entries, day('2026-03-09'), 480, 1080)[0]).toMatchObject({
			start: 480,
			end: 540,
			continuesBefore: true
		});
		expect(blocksOf(entries, day('2026-03-09'), 600, 1080)).toEqual([]);
	});

	it('shows an event that ends before its start on the wall, in the hour that comes back', () => {
		// 01:50 to 01:10, 20 minutes later on the clock of New York.
		const entries = [one('2026-11-01T05:50:00Z', '2026-11-01T06:10:00Z', 'America/New_York')];
		const [block] = blocksOf(entries, day('2026-11-01'), 0, 1440);
		expect(block.end - block.start).toBe(20);
	});

	it('leaves the events of 24 hours to the row at the top', () => {
		const entries = [one('2026-03-09T08:00:00Z', '2026-03-10T08:00:00Z')];
		expect(entries[0].bar).toBe(true);
		expect(blocksOf(entries, day('2026-03-09'), 0, 1440)).toEqual([]);
	});
});

describe('barsOf', () => {
	const week = Array.from({ length: 7 }, (_, index) => day('2026-03-09') + index);

	it('gives each bar a lane, and says where it goes on', () => {
		const bars = barsOf(
			read([
				{ start: '2026-03-10', end: '2026-03-10' },
				{ start: '2026-03-01', end: '2026-03-11' },
				{ start: '2026-03-14', end: '2026-03-20' }
			]),
			week
		);
		expect(bars.map((bar) => [bar.entry.event!.id, bar.start, bar.end, bar.lane])).toEqual([
			[1, 0, 3, 0],
			[0, 1, 2, 1],
			[2, 5, 7, 0]
		]);
		expect(bars[0]).toMatchObject({ continuesBefore: true, continuesAfter: false });
		expect(bars[2]).toMatchObject({ continuesBefore: false, continuesAfter: true });
	});

	it('goes over a hidden weekend', () => {
		const days = [day('2026-03-12'), day('2026-03-13'), day('2026-03-16')];
		const [bar] = barsOf(read([{ start: '2026-03-13', end: '2026-03-16' }]), days);
		expect([bar.start, bar.end]).toEqual([1, 3]);
		expect(barsOf(read([{ start: '2026-03-14', end: '2026-03-15' }]), days)).toEqual([]);
	});
});

describe('moveEntry', () => {
	it('keeps the exact length over a clock change', () => {
		const zone = 'America/New_York';
		// 90 minutes at 01:00 on the day before the clock goes forward.
		const entry = one('2026-03-07T01:00:00-05:00', '2026-03-07T02:30:00-05:00', zone);
		const next = moveEntry(entry, aim('2026-03-07', 60), aim('2026-03-08', 60), options(zone));
		expect(placementOf(next, zone)).toEqual({
			start: '2026-03-08T01:00:00-05:00',
			end: '2026-03-08T03:30:00-04:00',
			allDay: false
		});
		expect(next.to - next.from).toBe(entry.to - entry.from);
	});

	it('keeps the time on the wall when only the day changes', () => {
		const zone = 'America/New_York';
		const entry = one('2026-03-07T09:10:00-05:00', '2026-03-07T10:00:00-05:00', zone);
		const next = moveEntry(entry, aim('2026-03-07', 560), aim('2026-03-09', 563), options(zone));
		expect(placementOf(next, zone).start).toBe('2026-03-09T09:10:00-04:00');
	});

	it('goes to the lines of the grid when the time changes', () => {
		const entry = one('2026-03-09T09:10:00Z', '2026-03-09T10:00:00Z');
		const next = moveEntry(entry, aim('2026-03-09', 560), aim('2026-03-09', 590), options());
		expect(placementOf(next, 'UTC').start).toBe('2026-03-09T09:45:00+00:00');
	});

	it('does not touch the second of two equal times when nothing moves', () => {
		const zone = 'America/New_York';
		const entry = one('2026-11-01T01:30:00-05:00', '2026-11-01T02:00:00-05:00', zone);
		const next = moveEntry(entry, aim('2026-11-01', 95), aim('2026-11-01', 97), options(zone));
		expect(next.from).toBe(entry.from);
	});

	it('stays in the hours of the grid', () => {
		const entry = one('2026-03-09T09:00:00Z', '2026-03-09T10:00:00Z');
		const small = { ...options(), dayStart: 480, dayEnd: 1080 };
		const up = moveEntry(entry, aim('2026-03-09', 540), aim('2026-03-09', 0), small);
		const down = moveEntry(entry, aim('2026-03-09', 540), aim('2026-03-09', 1080), small);
		expect([up.startMinutes, down.endMinutes]).toEqual([480, 1080]);
	});

	it('takes the time out of an event, and gives one to an event of a full day', () => {
		const timed = one('2026-03-09T09:00:00Z', '2026-03-09T10:00:00Z');
		const full = moveEntry(
			timed,
			aim('2026-03-09', 540),
			aim('2026-03-10', 0, 'allday'),
			options()
		);
		expect(placementOf(full, 'UTC')).toEqual({
			start: '2026-03-10',
			end: '2026-03-10',
			allDay: true
		});
		const back = moveEntry(full, aim('2026-03-10', 0, 'allday'), aim('2026-03-11', 607), options());
		expect(placementOf(back, 'UTC')).toEqual({
			start: '2026-03-11T10:00:00+00:00',
			end: '2026-03-11T11:00:00+00:00',
			allDay: false
		});
	});

	it('keeps the time of an event in a month', () => {
		const entry = one('2026-03-09T09:00:00Z', '2026-03-09T10:00:00Z');
		const next = moveEntry(
			entry,
			aim('2026-03-09', 0, 'date'),
			aim('2026-03-20', 0, 'date'),
			options()
		);
		expect(placementOf(next, 'UTC').start).toBe('2026-03-20T09:00:00+00:00');
	});

	it('changes the resource, but not of an event for each resource', () => {
		const [own, shared] = read([
			{ start: '2026-03-09', end: '2026-03-09', resourceId: 'a' },
			{ start: '2026-03-09', end: '2026-03-09' }
		]);
		const from = aim('2026-03-09', 0, 'allday', 'a');
		const to = aim('2026-03-09', 0, 'allday', 'b');
		expect(moveEntry(own, from, to, options()).resourceId).toBe('b');
		expect(moveEntry(shared, from, to, options()).resourceId).toBeUndefined();
	});
});

describe('resizeEntry', () => {
	const entry = one('2026-03-09T09:00:00Z', '2026-03-09T10:00:00Z');

	it('moves one edge, and keeps one step of length', () => {
		const long = resizeEntry(entry, 'end', aim('2026-03-09', 698), options());
		expect(long.endMinutes).toBe(705);
		const short = resizeEntry(entry, 'end', aim('2026-03-09', 0), options());
		expect(short.endMinutes).toBe(555);
		const late = resizeEntry(entry, 'start', aim('2026-03-09', 1200), options());
		expect(late.startMinutes).toBe(585);
	});

	it('moves an edge by the distance of the pointer, from the place where it took the edge', () => {
		// A finger holds the handle 10 minutes (more than half a step) inside the edge.
		const grab = aim('2026-03-09', 590);
		const still = resizeEntry(entry, 'end', aim('2026-03-09', 590), options(), grab);
		expect(still.endMinutes).toBe(600);
		const one = resizeEntry(entry, 'end', aim('2026-03-09', 590 + 30), options(), grab);
		expect(one.endMinutes).toBe(630);
		const back = resizeEntry(
			entry,
			'start',
			aim('2026-03-09', 548 - 30),
			options(),
			aim('2026-03-09', 548)
		);
		expect(back.startMinutes).toBe(510);
		const nothing = resizeEntry(
			entry,
			'start',
			aim('2026-03-09', 543),
			options(),
			aim('2026-03-09', 548)
		);
		expect(nothing.startMinutes).toBe(540);
	});

	it('keeps an edge in the hour that comes back, when its time on the wall does not change', () => {
		const zone = 'America/New_York';
		// From 00:30 to the second 01:30, and from the second 01:30 to 02:30.
		for (const [start, end, edge] of [
			['2026-11-01T04:30:00Z', '2026-11-01T06:30:00Z', 'end'],
			['2026-11-01T06:30:00Z', '2026-11-01T07:30:00Z', 'start']
		] as const) {
			const entry = one(start, end, zone);
			const grab = aim('2026-11-01', 95);
			const same = resizeEntry(entry, edge, aim('2026-11-01', 97), options(zone), grab);
			expect([same.from, same.to]).toEqual([entry.from, entry.to]);
		}
	});

	it('moves the last day of an event of full days', () => {
		const days = one('2026-03-09', '2026-03-10');
		const next = resizeEntry(days, 'end', aim('2026-03-12', 0, 'allday'), options());
		expect(placementOf(next, 'UTC')).toMatchObject({ start: '2026-03-09', end: '2026-03-12' });
		const least = resizeEntry(days, 'end', aim('2026-03-01', 0, 'allday'), options());
		expect(placementOf(least, 'UTC').end).toBe('2026-03-09');
	});
});

describe('selectEntry', () => {
	it('selects full slots, in the two directions', () => {
		const down = selectEntry(aim('2026-03-09', 545), aim('2026-03-09', 601), options());
		const up = selectEntry(aim('2026-03-09', 601), aim('2026-03-09', 545), options());
		expect([down.startMinutes, down.endMinutes]).toEqual([540, 630]);
		expect([up.startMinutes, up.endMinutes]).toEqual([540, 630]);
	});

	it('gives a real time in the hour that a clock change takes out', () => {
		const zone = 'America/New_York';
		const entry = selectEntry(aim('2026-03-08', 130), aim('2026-03-08', 130), options(zone));
		expect(placementOf(entry, zone)).toMatchObject({
			start: '2026-03-08T03:00:00-04:00',
			end: '2026-03-08T03:30:00-04:00'
		});
	});

	it('selects days', () => {
		const entry = selectEntry(
			aim('2026-03-12', 0, 'date'),
			aim('2026-03-09', 0, 'date'),
			options()
		);
		expect(placementOf(entry, 'UTC')).toMatchObject({ start: '2026-03-09', end: '2026-03-12' });
	});
});

describe('isBlockedBy', () => {
	const range = (value: Partial<SchedulerRange>) =>
		entriesBetween(
			[{ start: '2026-03-09T12:00:00Z', end: '2026-03-09T13:00:00Z', ...value }],
			day('2026-01-01'),
			day('2026-12-31'),
			'UTC',
			() => ''
		)[0];
	const entry = one('2026-03-09T12:30:00Z', '2026-03-09T14:00:00Z');

	it('stops an event that overlaps, and not one that touches', () => {
		expect(isBlockedBy(entry, range({}))).toBe(true);
		expect(isBlockedBy(entry, range({ blocked: false }))).toBe(false);
		const after = one('2026-03-09T13:00:00Z', '2026-03-09T14:00:00Z');
		expect(isBlockedBy(after, range({}))).toBe(false);
	});

	it('stops only its own resource', () => {
		const own = { ...entry, resourceId: 'a' };
		expect(isBlockedBy(own, range({ resourceId: 'a' }))).toBe(true);
		expect(isBlockedBy(own, range({ resourceId: 'b' }))).toBe(false);
	});

	it('stops each event of a full day', () => {
		const day = range({ start: '2026-03-09', end: '2026-03-09' });
		expect(isBlockedBy(entry, day)).toBe(true);
		expect(isBlockedBy(one('2026-03-09', '2026-03-09'), day)).toBe(true);
		expect(isBlockedBy(one('2026-03-09', '2026-03-09'), range({}))).toBe(false);
	});
});

describe('days', () => {
	it('finds the first day of a week', () => {
		expect(formatDay(weekStart(day('2026-03-11'), 1))).toBe('2026-03-09');
		expect(formatDay(weekStart(day('2026-03-11'), 0))).toBe('2026-03-08');
		expect(formatDay(weekStart(day('2026-03-08'), 1))).toBe('2026-03-02');
	});

	it('skips the hidden days, and does not hang without days', () => {
		const weekend = new Set([0, 6]);
		expect(takeDays(day('2026-03-13'), 2, weekend).map(formatDay)).toEqual([
			'2026-03-13',
			'2026-03-16'
		]);
		expect(takeDays(day('2026-03-09'), 1, weekend, -1).map(formatDay)).toEqual(['2026-03-09']);
		expect(takeDays(0, 3, new Set([0, 1, 2, 3, 4, 5, 6]))).toEqual([]);
	});
});
