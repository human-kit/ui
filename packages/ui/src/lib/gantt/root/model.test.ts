import { describe, expect, it } from 'vitest';
import { placementOf } from '../../internal/timeline/entries.js';
import { HOUR_MS, parseDay } from '../../internal/timeline/zoned-time.js';
import type { GanttRow, GanttTask } from '../types.js';
import {
	barOf,
	buildRows,
	floorTo,
	isBroken,
	lanesOf,
	linkPath,
	resizeEntry,
	rowAtLine,
	shiftEntry,
	ticksBetween,
	unitDay
} from './model.js';

const NEW_YORK = { timeZone: 'America/New_York', firstWeekday: 1 };
const UTC = { timeZone: 'UTC', firstWeekday: 1 };
const at = (text: string) => Date.parse(text);
const day = (text: string) => parseDay(text)!;

const task = (id: number | string, start: string, end = start, more: Partial<GanttTask> = {}) => ({
	id,
	title: `Task ${id}`,
	start,
	end,
	...more
});

function build(
	tasks: GanttTask[],
	more: { rows?: GanttRow[]; expanded?: (string | number)[] } = {}
) {
	return buildRows({
		tasks,
		rows: more.rows,
		expanded: more.expanded && new Set(more.expanded),
		barOf: (item) => barOf(item, 'UTC'),
		milestoneLength: HOUR_MS,
		timeZone: 'UTC'
	});
}

describe('units', () => {
	it.each([
		['week', '2026-03-11', '2026-03-09'],
		['month', '2026-03-11', '2026-03-01'],
		['quarter', '2026-03-11', '2026-01-01'],
		['quarter', '2026-12-31', '2026-10-01'],
		['year', '2026-03-11', '2026-01-01']
	] as const)('finds the start of a %s', (unit, date, start) => {
		expect(unitDay(day(date), unit, 1)).toBe(day(start));
	});

	it('goes to the next unit over the end of a year', () => {
		expect(unitDay(day('2026-11-05'), 'quarter', 1, 1)).toBe(day('2027-01-01'));
		expect(unitDay(day('2026-12-30'), 'week', 0, 1)).toBe(day('2027-01-03'));
	});

	it('has 23 hours and 25 hours in the days of a clock change', () => {
		const hours = (from: string, to: string) =>
			ticksBetween(at(from), at(to), 'hour', NEW_YORK).length;
		expect(hours('2026-03-08T05:00:00Z', '2026-03-09T04:00:00Z')).toBe(23);
		expect(hours('2026-11-01T04:00:00Z', '2026-11-02T05:00:00Z')).toBe(25);
	});

	it('starts each day at midnight on the wall, also after a clock change', () => {
		const ticks = ticksBetween(
			at('2026-03-07T12:00:00Z'),
			at('2026-03-10T00:00:00Z'),
			'day',
			NEW_YORK
		);
		expect(ticks.map(({ start }) => new Date(start).toISOString())).toEqual([
			'2026-03-07T05:00:00.000Z',
			'2026-03-08T05:00:00.000Z',
			'2026-03-09T04:00:00.000Z'
		]);
	});

	it('starts the hours of a zone with half an hour on the hour of the wall', () => {
		const start = floorTo(at('2026-03-09T10:15:00Z'), 'hour', {
			timeZone: 'Asia/Kolkata',
			firstWeekday: 1
		});
		// 15:45 in Kolkata.
		expect(new Date(start).toISOString()).toBe('2026-03-09T09:30:00.000Z');
	});
});

describe('buildRows', () => {
	const tasks = [
		{ id: 'a', title: 'Group' },
		task(1, '2026-03-02', '2026-03-03', { parentId: 'a', progress: 100 }),
		task(2, '2026-03-05', '2026-03-10', { parentId: 'a', progress: 0 }),
		task(3, '2026-03-20')
	];

	it('gives each task a row, and a group the dates and the progress of its tasks', () => {
		const { rows } = build(tasks);
		expect(rows.map(({ id, level }) => [id, level])).toEqual([
			['a', 1],
			[1, 2],
			[2, 2],
			[3, 1]
		]);
		const [bar] = rows[0].bars;
		expect(bar.summary).toBe(true);
		expect(placementOf(bar.entry, 'UTC')).toMatchObject({ start: '2026-03-02', end: '2026-03-10' });
		// Two days of eight.
		expect(bar.progress).toBe(25);
	});

	it('leaves the rows of a closed group out, but not from its summary', () => {
		const { rows, rowOfTask } = build(tasks, { expanded: [] });
		expect(rows.map(({ id }) => id)).toEqual(['a', 3]);
		expect(rows[0].bars[0].progress).toBe(25);
		// The lines of its tasks go to the group.
		expect(rowOfTask.get(2)).toBe(0);
	});

	it('gives the group of a group the dates of all of the tasks', () => {
		const { rows } = build([
			{ id: 'top' },
			{ id: 'inner', parentId: 'top' },
			task(1, '2026-03-02', '2026-03-04', { parentId: 'inner' }),
			task(2, '2026-04-02', '2026-04-04', { parentId: 'top' })
		]);
		expect(placementOf(rows[0].bars[0].entry, 'UTC')).toMatchObject({
			start: '2026-03-02',
			end: '2026-04-04'
		});
	});

	it('keeps the dates that you gave to a group', () => {
		const { rows } = build([
			task('a', '2026-01-01', '2026-01-31'),
			task(1, '2026-03-02', '2026-03-04', { parentId: 'a' })
		]);
		expect(rows[0].bars[0]).toMatchObject({ summary: false });
	});

	it('keeps a task with a parent that is not there, and tasks in a circle', () => {
		const { rows } = build([
			task(1, '2026-03-02', '2026-03-02', { parentId: 'gone' }),
			task(2, '2026-03-02', '2026-03-02', { parentId: 3 }),
			task(3, '2026-03-02', '2026-03-02', { parentId: 2 })
		]);
		expect(rows.map(({ id }) => id)).toEqual([1, 2, 3]);
	});

	it('gives a row without dates no bar', () => {
		expect(build([{ id: 1, title: 'Later' }]).rows[0].bars).toEqual([]);
	});

	it('puts many tasks in one row, and gives the row more lines when they overlap', () => {
		const rows = [{ id: 'r1' }, { id: 'r2' }];
		const result = build(
			[
				task(1, '2026-03-02', '2026-03-05', { rowId: 'r1' }),
				task(2, '2026-03-04', '2026-03-06', { rowId: 'r1' }),
				task(3, '2026-03-06', '2026-03-07', { rowId: 'r1' }),
				task(4, '2026-03-02', '2026-03-02', { rowId: 'r2' }),
				task(5, '2026-03-02', '2026-03-02', { rowId: 'gone' })
			],
			{ rows }
		);
		expect(result.rows[0].lanes).toEqual([0, 1, 0]);
		expect(result.rows.map(({ top, lines }) => [top, lines])).toEqual([
			[0, 2],
			[2, 1]
		]);
		expect(result.lines).toBe(3);
		expect([0, 1, 2, 9].map((line) => rowAtLine(result.rows, line))).toEqual([0, 0, 1, 1]);
	});

	it('names the task of a time without a zone', () => {
		expect(() => build([task(1, '2026-03-02T10:00:00')])).toThrow('The start of the task "Task 1"');
	});
});

describe('lanesOf', () => {
	it('gives room to two milestones at the same time', () => {
		const milestones = [1, 2].map((id) =>
			barOf(task(id, '2026-03-02T10:00:00Z', undefined, { milestone: true }), 'UTC')
		);
		expect(lanesOf(milestones, HOUR_MS)).toEqual([0, 1]);
	});
});

describe('changes', () => {
	const entry = (item: GanttTask, timeZone: string) => barOf(item, timeZone).entry;

	it('moves full days, and keeps their number', () => {
		const moved = shiftEntry(entry(task(1, '2026-02-26', '2026-03-02'), 'UTC'), { days: 3 }, 'UTC');
		expect(placementOf(moved, 'UTC')).toEqual({
			start: '2026-03-01',
			end: '2026-03-05',
			allDay: true
		});
	});

	it('keeps the time on the wall and the length over a clock change', () => {
		const zone = 'America/New_York';
		const before = entry(task(1, '2026-03-07T14:00:00Z', '2026-03-07T16:00:00Z'), zone);
		expect(placementOf(shiftEntry(before, { days: 1 }, zone), zone)).toMatchObject({
			start: '2026-03-08T09:00:00-04:00',
			end: '2026-03-08T11:00:00-04:00'
		});
	});

	it('stays in a shorter month', () => {
		const moved = shiftEntry(entry(task(1, '2026-01-31'), 'UTC'), { months: 1 }, 'UTC');
		expect(placementOf(moved, 'UTC').start).toBe('2026-02-28');
	});

	it('does not let a side go past the other', () => {
		const days = entry(task(1, '2026-03-02', '2026-03-04'), 'UTC');
		expect(placementOf(resizeEntry(days, 'end', { days: -9 }, 15, 'UTC'), 'UTC').end).toBe(
			'2026-03-02'
		);
		const time = entry(task(1, '2026-03-02T10:00:00Z', '2026-03-02T11:00:00Z'), 'UTC');
		const small = resizeEntry(time, 'start', { minutes: 600 }, 15, 'UTC');
		expect(placementOf(small, 'UTC').start).toBe('2026-03-02T10:45:00+00:00');
	});
});

describe('dependencies', () => {
	const box = (left: number, right: number, y: number) => ({ left, right, y });

	it('goes down to a bar that is later', () => {
		expect(linkPath(box(0, 100, 20), box(150, 200, 60), 'finish-start', 20)).toBe(
			'M100 20H110V60H150m-5 -5l5 5l-5 5'
		);
	});

	it('goes around a bar that starts too early', () => {
		expect(linkPath(box(0, 100, 20), box(50, 80, 60), 'finish-start', 20)).toBe(
			'M100 20H110V40H40V60H50m-5 -5l5 5l-5 5'
		);
	});

	it('goes outside of two starts and of two ends', () => {
		expect(linkPath(box(30, 100, 20), box(50, 80, 60), 'start-start', 20)).toContain('H20V60H50');
		expect(linkPath(box(30, 100, 20), box(50, 80, 60), 'finish-finish', 20)).toContain(
			'H110V60H80'
		);
	});

	it('is broken when the second task goes before the first', () => {
		const first = barOf(task(1, '2026-03-02', '2026-03-04'), 'UTC');
		const next = barOf(task(2, '2026-03-05'), 'UTC');
		const early = barOf(task(3, '2026-03-04'), 'UTC');
		expect(isBroken(first, next, 'finish-start')).toBe(false);
		expect(isBroken(first, early, 'finish-start')).toBe(true);
		expect(isBroken(first, early, 'start-start')).toBe(false);
	});
});
