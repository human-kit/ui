import { flushSync, tick } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { createTouchMove } from '../../test-utils/touch.js';
import type { SchedulerChange, SchedulerEvent } from '../types.js';
import SchedulerTest from './scheduler-test.svelte';

type Harness = {
	read: () => { events: SchedulerEvent[]; date: string; view: string };
	setEvents: (events: SchedulerEvent[]) => void;
	setView: (view: 'week' | 'month') => void;
};

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const EVENT = '[data-scheduler-event]:not([data-preview])';
const eventsOf = (id: string | number) =>
	Array.from(document.querySelectorAll<HTMLElement>(`${EVENT}[data-event-id="${id}"]`));
const eventOf = (id: string | number) => eventsOf(id)[0];
const preview = () => document.querySelector<HTMLElement>('[data-scheduler-event][data-preview]');
const column = (date: string, resource = 0) =>
	document.querySelectorAll<HTMLElement>(`[data-scheduler-column][data-date="${date}"]`)[resource];
const day = (date: string) =>
	document.querySelector<HTMLElement>(`[data-scheduler-day="${date}"]`)!;
const announced = () => document.querySelector('[data-live-announcer]')?.textContent ?? '';
const press = (keys: string) => userEvent.keyboard(keys);
/** The mouse comes over an event: it has its edges then, and not before. */
function hover(node: HTMLElement) {
	const { left, top, width, height } = node.getBoundingClientRect();
	fire(node, 'pointerover', { x: left + width / 2, y: top + height / 2 });
	flushSync();
}

const meeting = {
	id: 1,
	title: 'Meeting',
	start: '2026-03-09T09:00:00Z',
	end: '2026-03-09T10:00:00Z'
};
const trip = { id: 2, title: 'Trip', start: '2026-03-10', end: '2026-03-12' };

/** The point of a time in a column. */
function at(date: string, minutes: number, resource = 0) {
	const rect = column(date, resource).getBoundingClientRect();
	return { x: rect.left + rect.width / 2, y: rect.top + (rect.height * minutes) / 1440 };
}

function fire(
	target: EventTarget,
	type: string,
	point: { x: number; y: number },
	init: PointerEventInit = {}
) {
	target.dispatchEvent(
		new PointerEvent(type, {
			bubbles: true,
			cancelable: true,
			clientX: point.x,
			clientY: point.y,
			pointerId: 1,
			pointerType: 'mouse',
			button: 0,
			buttons: type === 'pointerup' ? 0 : 1,
			...init
		})
	);
	flushSync();
}

function drag(source: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }) {
	fire(source, 'pointerdown', from);
	fire(window, 'pointermove', { x: from.x + 10, y: from.y });
	fire(window, 'pointermove', to);
	return {
		drop: async () => {
			fire(window, 'pointerup', to);
			await tick();
		}
	};
}

async function show(props: Record<string, unknown> = {}) {
	// The grid is as tall as its day: a point of a time is on the grid, and not far outside of it.
	const grid = { style: 'height:2400px', ...(props.grid as object) };
	const result = await render(SchedulerTest, {
		props: { firstDayOfWeek: 'mon', ...props, grid }
	} as never);
	return { ...result, harness: result.component as unknown as Harness };
}

beforeEach(() => {
	document.querySelector('[data-live-announcer]')?.remove();
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe('Scheduler views', () => {
	it('shows the seven days of the week, and the events in their columns', async () => {
		await show({ events: [meeting, trip] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const headers = document.querySelectorAll('[data-scheduler-column-header]');
		expect(Array.from(headers, (node) => node.textContent?.trim())).toEqual([
			'9 Mon',
			'10 Tue',
			'11 Wed',
			'12 Thu',
			'13 Fri',
			'14 Sat',
			'15 Sun'
		]);
		expect(column('2026-03-09').contains(eventOf(1))).toBe(true);
		const rect = eventOf(1).getBoundingClientRect();
		expect(rect.top).toBeCloseTo(at('2026-03-09', 540).y, 0);
		// The gap of 1px keeps it apart from an event that starts when this one ends.
		expect(rect.bottom).toBeCloseTo(at('2026-03-09', 600).y - 1, 0);
		expect(eventOf(1).getAttribute('aria-label')).toMatch(
			/^Meeting, Monday, March 9, 9:00\s–\s10:00\sAM$/
		);
		expect(eventOf(2).getAttribute('aria-label')).toMatch(/^Trip, Mar 10\s–\s12$/);
		expect(get('heading').textContent?.trim()).toMatch(/^Mar 9\s–\s15, 2026$/);
	});

	it('puts a bar of three days over three columns', async () => {
		await show({ events: [trip] });
		await expect.poll(() => eventOf(2)).toBeTruthy();
		const rect = eventOf(2).getBoundingClientRect();
		expect(rect.left).toBeCloseTo(column('2026-03-10').getBoundingClientRect().left, 0);
		expect(rect.right).toBeCloseTo(column('2026-03-12').getBoundingClientRect().right, 0);
	});

	it('shows a number of days from the date, without the hidden ones', async () => {
		await show({ days: 3, date: '2026-03-13', hiddenWeekdays: ['sat', 'sun'] });
		const dates = () =>
			Array.from(
				document.querySelectorAll<HTMLElement>('[data-scheduler-column]'),
				(node) => node.dataset.date
			);
		expect(dates()).toEqual(['2026-03-13', '2026-03-16', '2026-03-17']);
		get('next').click();
		await expect.poll(dates).toEqual(['2026-03-18', '2026-03-19', '2026-03-20']);
		get('previous').click();
		await expect.poll(dates).toEqual(['2026-03-13', '2026-03-16', '2026-03-17']);
	});

	it('shows only the hours between dayStart and dayEnd', async () => {
		await show({ events: [meeting], dayStart: '08:00', dayEnd: '12:00', slotMinutes: 60 });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		expect(document.querySelectorAll('[data-scheduler-slot]')).toHaveLength(4);
		const { top, height } = column('2026-03-09').getBoundingClientRect();
		expect(eventOf(1).getBoundingClientRect().top).toBeCloseTo(top + height / 4, 0);
	});

	it('shows the month with its weeks, and a button for the events with no room', async () => {
		const many = Array.from({ length: 6 }, (_, id) => ({
			id,
			title: `Event ${id}`,
			start: '2026-03-10',
			end: '2026-03-10'
		}));
		const { harness } = await show({ view: 'month', events: many });
		await expect.poll(() => day('2026-03-10').querySelectorAll(EVENT).length).toBe(3);
		expect(document.querySelectorAll('[data-scheduler-week]')).toHaveLength(6);
		expect(day('2026-02-23').getAttribute('data-outside-month')).toBe('true');
		expect(day('2026-03-10').getAttribute('aria-label')).toBe('Tuesday, March 10, events: 6');
		const more = day('2026-03-10').querySelector<HTMLElement>('[data-scheduler-more]')!;
		expect(more.textContent?.trim()).toBe('+3 more');
		more.click();
		expect(harness.read()).toMatchObject({ view: 'day', date: '2026-03-10' });
	});

	it('gives the events of the day to onMorePress', async () => {
		const onMorePress = vi.fn();
		const many = Array.from({ length: 5 }, (_, id) => ({
			id,
			start: '2026-03-10',
			end: '2026-03-10'
		}));
		await show({ view: 'month', events: many, onMorePress, month: { maxEvents: 1 } });
		await expect.poll(() => document.querySelector('[data-scheduler-more]')).toBeTruthy();
		const more = document.querySelector<HTMLElement>('[data-scheduler-more]')!;
		more.click();
		expect(onMorePress).toHaveBeenCalledWith('2026-03-10', many, more);
	});

	it('continues a bar on the next week of a month', async () => {
		await show({ view: 'month', events: [{ id: 1, start: '2026-03-13', end: '2026-03-17' }] });
		await expect.poll(() => eventsOf(1).length).toBe(2);
		expect(eventsOf(1)[0].dataset.continuesAfter).toBe('true');
		expect(eventsOf(1)[1].dataset.continuesBefore).toBe('true');
		expect(day('2026-03-16').contains(eventsOf(1)[1])).toBe(true);
	});

	it('lists the days with an event in the agenda', async () => {
		await show({ view: 'agenda', events: [meeting, trip] });
		await expect
			.poll(() => document.querySelectorAll('[data-scheduler-agenda-day]').length)
			.toBe(2);
		// The meeting is before the date.
		expect(eventOf(1)).toBeUndefined();
		expect(eventsOf(2)).toHaveLength(2);
	});

	it('says that the agenda is empty', async () => {
		await show({ view: 'agenda', locale: 'es' });
		await expect.poll(() => get('agenda').textContent?.trim()).toBe('Sin eventos');
	});

	it('goes to the next and the previous page, and to today', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-05-20T10:00:00Z') });
		const onDateChange = vi.fn();
		const { harness } = await show({ onDateChange });
		get('next').click();
		expect(harness.read().date).toBe('2026-03-18');
		get('previous').click();
		get('previous').click();
		expect(harness.read().date).toBe('2026-03-04');
		get('today').click();
		expect(harness.read().date).toBe('2026-05-20');
		expect(onDateChange).toHaveBeenLastCalledWith('2026-05-20');
		await tick();
		expect(column('2026-05-20').dataset.today).toBe('true');
		const line = document.querySelector('[data-scheduler-now]')!.getBoundingClientRect();
		expect(line.top).toBeCloseTo(at('2026-05-20', 600).y, 0);
	});

	it('tells the dates on the screen, one time for each change', async () => {
		const onRangeChange = vi.fn();
		await show({ onRangeChange });
		await tick();
		get('next').click();
		await tick();
		expect(onRangeChange.mock.calls).toEqual([
			[{ start: '2026-03-09', end: '2026-03-15', view: 'week' }],
			[{ start: '2026-03-16', end: '2026-03-22', view: 'week' }]
		]);
	});

	it('gives each resource its own columns, and an event without one to each', async () => {
		await show({
			view: 'day',
			date: '2026-03-09',
			resources: [
				{ id: 'a', title: 'Room A' },
				{ id: 'b', title: 'Room B' }
			],
			events: [
				{ ...meeting, resourceId: 'b' },
				{ ...meeting, id: 3 }
			]
		});
		await expect.poll(() => eventsOf(3).length).toBe(2);
		expect(eventsOf(1)).toHaveLength(1);
		expect(column('2026-03-09', 1).contains(eventOf(1))).toBe(true);
		expect(eventOf(1).getAttribute('aria-label')).toContain('Room B');
		expect(column('2026-03-09', 1).getAttribute('aria-label')).toBe('Monday, March 9, Room B');
	});

	it('refuses a time without a zone', async () => {
		await expect(
			show({ events: [{ id: 9, title: 'Bad', start: '2026-03-09T09:00:00', end: '2026-03-09' }] })
		).rejects.toThrow(/the event "Bad"/);
	});

	it('shows the clock change of a day', async () => {
		await show({ timeZone: 'America/New_York', date: '2026-03-08' });
		await expect.poll(() => document.querySelector('[data-scheduler-clock-change]')).toBeTruthy();
		const change = document.querySelector<HTMLElement>('[data-scheduler-clock-change]')!;
		expect(change.dataset.schedulerClockChange).toBe('gap');
		expect(column('2026-03-08').contains(change)).toBe(true);
	});

	it('mounts only the events on the screen', async () => {
		const events = Array.from({ length: 5000 }, (_, id) => {
			const start = Date.parse('2020-01-01T00:00:00Z') + id * 12 * 3_600_000;
			return {
				id,
				start: new Date(start).toISOString(),
				end: new Date(start + 3_600_000).toISOString()
			};
		});
		await show({ events, date: '2021-03-10' });
		await expect.poll(() => document.querySelectorAll(EVENT).length).toBe(14);
	});
});

describe('Scheduler: a grid that scrolls sideways', () => {
	// Five columns of 200px in a box of 420px: the grid scrolls, and the axis stays at the start.
	const grid = { style: 'height:600px;width:420px;--scheduler-column-width:200px' };
	const startOf = (date: string) => {
		const box = get('time-grid').getBoundingClientRect();
		const axis = get('time-grid').querySelector<HTMLElement>('[data-scheduler-axis]')!;
		return column(date).getBoundingClientRect().left - box.left - axis.offsetWidth;
	};

	it('shows the date of the root at the start, and again when the page changes', async () => {
		await show({ date: '2026-03-11', view: 'week', grid });
		await expect.poll(() => Math.abs(startOf('2026-03-11'))).toBeLessThan(1);
		expect(get('time-grid').scrollLeft).toBeGreaterThan(0);
		await userEvent.click(get('next'));
		await expect.poll(() => Math.abs(startOf('2026-03-18'))).toBeLessThan(1);
	});

	it('keeps the corner and the label of the all-day row at the start', async () => {
		await show({ date: '2026-03-11', view: 'week', events: [trip], grid });
		await expect.poll(() => get('time-grid').scrollLeft).toBeGreaterThan(0);
		const left = get('time-grid').getBoundingClientRect().left;
		for (const selector of ['[data-scheduler-corner]', '[data-scheduler-all-day-label]']) {
			const part = get('time-grid').querySelector(selector)!;
			expect(Math.abs(part.getBoundingClientRect().left - left)).toBeLessThan(1);
		}
	});

	it('leaves the place of a user who scrolled', async () => {
		await show({ date: '2026-03-11', view: 'week', grid });
		await expect.poll(() => Math.abs(startOf('2026-03-11'))).toBeLessThan(1);
		get('time-grid').dispatchEvent(new WheelEvent('wheel', { deltaX: 50 }));
		get('time-grid').scrollLeft = 0;
		await new Promise((resolve) => setTimeout(resolve, 150));
		expect(get('time-grid').scrollLeft).toBe(0);
	});
});

describe('Scheduler: the keys in a grid that scrolls sideways', () => {
	// Columns of 200px in a box of 420px: less than two days are in sight.
	const grid = { style: 'height:2400px;width:420px;--scheduler-column-width:200px' };
	const friday = { ...meeting, id: 3, start: '2026-03-20T09:00:00Z', end: '2026-03-20T10:00:00Z' };

	/** The pixels of an element that are out of the box, or under the hours. */
	const outOfSight = (element: Element | null) => {
		if (!element) return Infinity;
		const box = get('time-grid').getBoundingClientRect();
		const axis = get('time-grid').querySelector<HTMLElement>('[data-scheduler-axis]')!;
		const { left, right } = element.getBoundingClientRect();
		return Math.round(
			Math.max(box.left + axis.offsetWidth - left, 0) + Math.max(right - box.right, 0)
		);
	};
	/** The grid scrolls at the next frames, thus look when it is at rest. */
	const settle = () => new Promise((resolve) => setTimeout(resolve, 150));

	it('keeps the event that a key drag takes to a different page in sight', async () => {
		await show({ events: [meeting], grid });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await settle();
		eventOf(1).focus();
		await press(' {ArrowRight}{ArrowRight}{ArrowRight}{PageDown}');
		await settle();
		expect(column('2026-03-19').contains(preview())).toBe(true);
		expect(outOfSight(preview())).toBe(0);
		await press('{Enter}');
		await settle();
		expect(document.activeElement).toBe(eventOf(1));
		expect(outOfSight(document.activeElement)).toBe(0);
	});

	it('shows the event that a refused key drop takes back', async () => {
		await show({ events: [meeting], date: '2026-03-09', grid, canChange: () => false });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await settle();
		eventOf(1).focus();
		await press(' {ArrowRight}{ArrowRight}{ArrowRight}');
		await settle();
		await press('{Enter}');
		await settle();
		expect(document.activeElement).toBe(eventOf(1));
		expect(outOfSight(document.activeElement)).toBe(0);
	});

	it('shows the event that has the focus after PageDown', async () => {
		await show({ events: [meeting, friday], grid });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await settle();
		eventOf(1).focus();
		await press('{PageDown}');
		await settle();
		expect(document.activeElement).toBe(eventOf(3));
		expect(outOfSight(document.activeElement)).toBe(0);
	});

	it('does not scroll the hours when the focus goes to the all-day row', async () => {
		const bar = { id: 2, title: 'Trip', start: '2026-03-09', end: '2026-03-09' };
		const noon = { ...meeting, start: '2026-03-10T12:00:00Z', end: '2026-03-10T13:00:00Z' };
		await show({ events: [bar, noon], date: '2026-03-09', grid: { style: 'height:400px' } });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await settle();
		get('time-grid').scrollTop = 500;
		eventOf(1).focus();
		await press('{ArrowLeft}');
		await settle();
		expect(document.activeElement).toBe(eventOf(2));
		// Firefox rounds a scroll to device pixels.
		expect(get('time-grid').scrollTop).toBeCloseTo(500, 0);
	});

	it('takes an event that gets the focus of the keyboard out from under the header', async () => {
		const later = { ...meeting, id: 3, start: '2026-03-09T15:00:00Z', end: '2026-03-09T16:00:00Z' };
		await show({ events: [meeting, later], date: '2026-03-09', grid: { style: 'height:400px' } });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await settle();
		eventOf(3).focus();
		// The first event is now behind the header.
		get('time-grid').scrollTop =
			at('2026-03-09', 570).y - column('2026-03-09').getBoundingClientRect().top;
		await press('{ArrowUp}');
		await settle();
		expect(document.activeElement).toBe(eventOf(1));
		const header = get('time-grid').querySelector('[data-scheduler-header]')!;
		expect(eventOf(1).getBoundingClientRect().top).toBeGreaterThanOrEqual(
			header.getBoundingClientRect().bottom - 0.5
		);
	});

	it('shows the empty time of the keyboard on the next page', async () => {
		await show({ onCreate: () => {}, date: '2026-03-13', grid });
		await tick();
		await settle();
		const cursor = () => document.querySelector<HTMLElement>('[data-scheduler-cursor]')!;
		cursor().focus();
		// Past the last day: the first day of the next week, which is not the date of the root.
		await press(
			'{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}'
		);
		await settle();
		expect(cursor().getAttribute('aria-label')).toContain('March 16');
		expect(outOfSight(cursor())).toBe(0);
	});
});

describe('Scheduler: a drag in a grid that has scroll snap', () => {
	// Columns of 200px in a box of 360px. The browser holds such a grid at the start of a day.
	const base =
		'height:2400px;width:360px;margin-right:auto;--scheduler-column-width:200px;scroll-padding-inline-start:4rem';
	const grid = { style: `${base};scroll-snap-type:x mandatory` };
	const classes = { column: 'snapping' };
	const week = { date: '2026-03-09', grid, classes };
	const box = () => get('time-grid');
	const end = () => box().scrollWidth - box().clientWidth;
	const scrolled = () => Math.abs(box().scrollLeft);
	const snap = () => box().style.scrollSnapType;
	const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
	let style: HTMLStyleElement;

	beforeEach(() => {
		style = document.head.appendChild(document.createElement('style'));
		style.textContent = '.snapping{scroll-snap-align:start}';
	});
	afterEach(() => style.remove());

	/** A point of the grid, from its left, or from its right in a right-to-left grid. */
	const inGrid = (x: number, y: number, dir = 'ltr') => {
		const rect = box().getBoundingClientRect();
		return { x: dir === 'rtl' ? rect.right - x : rect.left + x, y };
	};
	/** A move more toward the edge, as a real pointer makes many. */
	const push = (y: number, dir = 'ltr') => fire(window, 'pointermove', inGrid(359, y, dir));

	it.each(['ltr', 'rtl'])(
		'scrolls to the last day while a move stays at the edge (%s)',
		async (dir) => {
			const onEventChange = vi.fn();
			await show({ ...week, dir, events: [meeting], onEventChange });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			const from = at('2026-03-09', 550);
			const to = inGrid(354, from.y, dir);
			const { drop } = drag(eventOf(1), from, to);
			push(from.y, dir);
			await expect.poll(scrolled, { timeout: 8000 }).toBe(end());
			expect(column('2026-03-15').contains(preview())).toBe(true);
			await drop();
			expect(onEventChange.mock.lastCall![0]).toMatchObject({ start: '2026-03-15T09:00:00+00:00' });
			expect(snap()).toBe('x mandatory');
			expect(scrolled()).toBe(end());
		}
	);

	it('scrolls while a new selection of full days stays at the edge', async () => {
		await show({ ...week, onCreate: vi.fn() });
		await tick();
		const cell = document.querySelector<HTMLElement>('[data-scheduler-all-day="2026-03-09"]')!;
		const { left, top, height } = cell.getBoundingClientRect();
		const from = { x: left + 100, y: top + height / 2 };
		drag(cell, from, inGrid(354, from.y));
		push(from.y);
		await expect.poll(scrolled, { timeout: 8000 }).toBe(end());
		fire(window, 'pointercancel', from);
	});

	it('scrolls while a resize stays at the edge, to the day under the pointer', async () => {
		const bar = { id: 2, title: 'Trip', start: '2026-03-09', end: '2026-03-09' };
		const { harness } = await show({ ...week, events: [bar] });
		await expect.poll(() => eventOf(2)).toBeTruthy();
		hover(eventOf(2));
		const edge = eventOf(2).querySelector<HTMLElement>('[data-scheduler-resize="end"]')!;
		const { right, top, height } = edge.getBoundingClientRect();
		const from = { x: right - 2, y: top + height / 2 };
		const { drop } = drag(edge, from, inGrid(354, from.y));
		push(from.y);
		await expect.poll(scrolled, { timeout: 8000 }).toBe(end());
		await drop();
		expect(harness.read().events[0]).toMatchObject({ start: '2026-03-09', end: '2026-03-15' });
	});

	it('glides to the day of the drop, without a jump', async () => {
		const { harness } = await show({ ...week, events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const from = at('2026-03-09', 550);
		// Away from the edges: the test sets the scroll of the drag itself.
		const { drop } = drag(eventOf(1), from, inGrid(200, from.y));
		box().scrollLeft = 70;
		// Only the edge of Tuesday is in sight at the place where the browser would rest.
		fire(window, 'pointermove', inGrid(300, from.y));
		const places: number[] = [];
		box().addEventListener('scroll', () => places.push(box().scrollLeft));
		await drop();
		expect(harness.read().events[0].start).toBe('2026-03-10T09:00:00+00:00');
		// Firefox rounds a scroll to device pixels.
		expect(Math.abs(box().scrollLeft - 70)).toBeLessThan(1);
		await expect.poll(snap).toBe('x mandatory');
		await expect.poll(() => Math.abs(box().scrollLeft - 200)).toBeLessThan(1);
		expect(places.some((place) => place > 71 && place < 199)).toBe(true);
	});

	it.each([
		['Escape', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))],
		['the loss of the window', () => window.dispatchEvent(new Event('blur'))],
		['a cancelled pointer', () => fire(window, 'pointercancel', { x: 0, y: 0 })]
	])('gives the snap back after %s', async (_, stop) => {
		await show({ ...week, events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const from = at('2026-03-09', 550);
		drag(eventOf(1), from, inGrid(200, from.y));
		expect(snap()).toBe('none');
		box().scrollLeft = 70;
		stop();
		await expect.poll(snap).toBe('x mandatory');
		await expect.poll(() => Math.abs(box().scrollLeft)).toBeLessThan(1);
	});

	it('gives the snap back when the scheduler goes away', async () => {
		const { unmount } = await show({ ...week, events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const element = box();
		const from = at('2026-03-09', 550);
		drag(eventOf(1), from, inGrid(200, from.y));
		expect(element.style.scrollSnapType).toBe('none');
		unmount();
		await expect.poll(() => element.style.scrollSnapType).toBe('x mandatory');
	});

	it('leaves no inline value on a grid that has its snap from a class', async () => {
		style.textContent += '.snaps{scroll-snap-type:x mandatory !important}';
		await show({ ...week, grid: { style: base, class: 'snaps' }, events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const from = at('2026-03-09', 550);
		const { drop } = drag(eventOf(1), from, inGrid(200, from.y));
		expect(getComputedStyle(box()).scrollSnapType).toBe('none');
		await drop();
		expect(snap()).toBe('');
		await wait(0);
		expect(getComputedStyle(box()).scrollSnapType).toBe('x mandatory');
	});
});

describe('Scheduler: a drag of hours near a side of the grid', () => {
	// One column of 400px in a box of 360px: the day of a drag goes past the two sides, and the
	// pointer can come near a side and stay in that day.
	const grid = {
		style: 'height:600px;width:360px;margin-right:auto;--scheduler-column-width:400px'
	};
	const wednesday = {
		id: 1,
		title: 'Planning',
		start: '2026-03-11T09:00:00Z',
		end: '2026-03-11T10:00:00Z'
	};
	const box = () => get('time-grid');
	const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, time));
	/** The x of a place in the grid: `side` is 5px inside of it, after the axis at the left. */
	const sideX = (side: string) => {
		const rect = box().getBoundingClientRect();
		return side === 'left' ? rect.left + 64 + 5 : rect.right - 6;
	};
	const bottom = () => box().getBoundingClientRect().bottom - 3;
	const edgeOf = (name: string) =>
		eventOf(1).querySelector<HTMLElement>(`[data-scheduler-resize="${name}"]`)!;

	/** A press, then the moves of a real pointer. A finger waits first, and has its `touchmove`. */
	async function press(source: HTMLElement, from: { x: number; y: number }, pointerType: string) {
		const init = { pointerType };
		fire(source, 'pointerdown', from, init);
		// An edge takes a finger with no wait.
		if (pointerType === 'touch' && !source.dataset.schedulerResize) await wait(300);
		return (x: number, y: number) => {
			fire(window, 'pointermove', { x, y }, init);
			if (pointerType === 'touch') {
				source.dispatchEvent(new Event('touchmove', { bubbles: true, cancelable: true }));
			}
		};
	}

	/** The column of Wednesday starts 100px before the hours: its two sides are out of sight. */
	async function showWednesday(props: Record<string, unknown> = {}) {
		const result = await show({ date: '2026-03-11', grid, events: [wednesday], ...props });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		// Firefox rounds a scroll to device pixels.
		await expect.poll(() => box().scrollLeft).toBeCloseTo(800, 0);
		box().scrollLeft = 900;
		// The result of `render` is a thenable: give only what the tests read.
		return { harness: result.harness };
	}

	const cases = ['mouse', 'touch'].flatMap((pointerType) =>
		['left', 'right'].map((side) => [pointerType, side])
	);

	it.each(cases)(
		'does not scroll to the side for a new event (%s, %s side)',
		async (pointerType, side) => {
			const onCreate = vi.fn();
			await showWednesday({ onCreate });
			const rect = column('2026-03-11').getBoundingClientRect();
			const x = sideX(side);
			const y = box().getBoundingClientRect().top + 200;
			// A drag scrolls at an edge only after it went toward it: the press is 10px from the side.
			const from = { x: x + (side === 'left' ? 10 : -10), y };
			const move = await press(column('2026-03-11'), from, pointerType);
			const scrollTop = box().scrollTop;
			move(x, y + 20);
			move(x, y + 60);
			await wait(150);
			expect(box().scrollLeft).toBeCloseTo(900, 0);
			// Up and down, the grid still goes on at its edge.
			move(x, bottom() - 10);
			move(x, bottom());
			await expect.poll(() => box().scrollTop).toBeGreaterThan(scrollTop + 50);
			expect(box().scrollLeft).toBeCloseTo(900, 0);
			fire(window, 'pointerup', { x, y: bottom() }, { pointerType });
			await tick();
			expect(onCreate.mock.lastCall![0].start).toMatch(/^2026-03-11T/);
			expect(box().scrollLeft).toBeCloseTo(900, 0);
			expect(column('2026-03-11').getBoundingClientRect().left).toBeCloseTo(rect.left, 0);
		}
	);

	// The end of an event of one day cannot go to a day before it, and its start not to one after it.
	// Near the other side, the pointer is still in the day of the event.
	it.each(
		cases.flatMap(([pointerType, side]) =>
			['start', 'end'].map((name) => [pointerType, side, name])
		)
	)(
		'does not scroll to the side for a resize in its day (%s, %s side, %s edge)',
		async (pointerType, side, name) => {
			const { harness } = await showWednesday();
			if (pointerType === 'mouse') hover(eventOf(1));
			else {
				const { x, y } = { x: sideX(side), y: eventOf(1).getBoundingClientRect().top + 10 };
				fire(eventOf(1), 'pointerdown', { x, y }, { pointerType });
				fire(eventOf(1), 'pointerup', { x, y }, { pointerType });
				eventOf(1).click();
				flushSync();
			}
			const edge = edgeOf(name);
			const { top, height } = edge.getBoundingClientRect();
			const from = { x: sideX(side) + (side === 'left' ? 20 : -20), y: top + height / 2 };
			const move = await press(edge, from, pointerType);
			const scrollTop = box().scrollTop;
			move(sideX(side), from.y + 20);
			move(sideX(side), from.y + 60);
			await wait(150);
			expect(box().scrollLeft).toBeCloseTo(900, 0);
			move(sideX(side), bottom() - 10);
			move(sideX(side), bottom());
			await expect.poll(() => box().scrollTop).toBeGreaterThan(scrollTop + 50);
			expect(box().scrollLeft).toBeCloseTo(900, 0);
			fire(window, 'pointerup', { x: sideX(side), y: bottom() }, { pointerType });
			await tick();
			const [event] = harness.read().events;
			expect([event.start.slice(0, 10), event.end.slice(0, 10)]).toEqual([
				'2026-03-11',
				'2026-03-11'
			]);
		}
	);

	it.each([
		['end', 'right', 'end', '2026-03-13'],
		['start', 'left', 'start', '2026-03-09']
	])(
		'scrolls on for a resize of the %s that went to another day',
		async (name, side, field, limit) => {
			const { harness } = await showWednesday();
			hover(eventOf(1));
			const edge = edgeOf(name);
			const { top, height } = edge.getBoundingClientRect();
			const from = { x: sideX('left') + 100, y: top + height / 2 };
			const move = await press(edge, from, 'mouse');
			// The next day, and the day before, are in sight only after a scroll of the grid.
			box().scrollLeft = side === 'left' ? 750 : 1000;
			move(sideX(side) + (side === 'left' ? 20 : -20), from.y);
			move(sideX(side), from.y);
			const far = expect.poll(() => box().scrollLeft, { timeout: 8000 });
			await (side === 'left' ? far.toBeLessThan(100) : far.toBeGreaterThan(1500));
			fire(window, 'pointerup', { x: sideX(side), y: from.y });
			await tick();
			const value = harness.read().events[0][field as 'start' | 'end'].slice(0, 10);
			expect(side === 'left' ? value <= limit : value >= limit).toBe(true);
		}
	);
});

describe('Scheduler: the first move of a finger', () => {
	const touch = { pointerType: 'touch' };
	/** Whether the page cancels a move of a finger that reaches this element. */
	const cancels = (node: Element) => {
		const move = createTouchMove();
		node.dispatchEvent(move);
		return move.defaultPrevented;
	};
	const wait = () => new Promise((resolve) => setTimeout(resolve, 300));
	/** The boxes that got a `touchmove` listener, from now on. */
	function watch() {
		const add = vi.spyOn(EventTarget.prototype, 'addEventListener');
		return () =>
			add.mock.contexts.filter(
				(node, index) => add.mock.calls[index][0] === 'touchmove' && node instanceof HTMLElement
			) as HTMLElement[];
	}

	// A first move that lands outside of the pressed element must be one that the page can cancel:
	// the browser finds the listener of the grid there.
	it('cancels the move far from the pressed event, only during a drag', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const far = [column('2026-03-12'), get('time-grid').querySelector('[data-scheduler-header]')!];
		expect(far.map(cancels)).toEqual([false, false]);
		const { left, top } = eventOf(1).getBoundingClientRect();
		fire(eventOf(1), 'pointerdown', { x: left + 5, y: top + 5 }, touch);
		expect(far.map(cancels)).toEqual([false, false]);
		await wait();
		expect(far.map(cancels)).toEqual([true, true]);
		fire(window, 'pointercancel', { x: left + 5, y: top + 5 }, touch);
		expect(far.map(cancels)).toEqual([false, false]);
	});

	it('does the same in the month, after a change of view', async () => {
		const { harness } = await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const listening = watch();
		harness.setView('month');
		await expect.poll(() => day('2026-03-20')).toBeTruthy();
		expect(listening().map((node) => node.dataset.schedulerMonthGrid)).toContain('true');
		const { left, top } = eventOf(1).getBoundingClientRect();
		fire(eventOf(1), 'pointerdown', { x: left + 5, y: top + 5 }, touch);
		await wait();
		expect(cancels(day('2026-03-20'))).toBe(true);
		fire(window, 'pointercancel', { x: left + 5, y: top + 5 }, touch);
		expect(cancels(day('2026-03-20'))).toBe(false);
	});

	it.each(['week', 'month'])(
		'listens to no finger in a read-only %s, and does once it is not',
		async (view) => {
			const listening = watch();
			const { rerender } = await show({ view, events: [meeting], readonly: true });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			expect(listening()).toEqual([]);
			await rerender({ readonly: false });
			await expect.poll(() => listening().length).toBeGreaterThan(0);
		}
	);
});

describe('Scheduler pointer', () => {
	it('moves an event to a different day and time', async () => {
		const onEventChange = vi.fn();
		const { harness } = await show({ events: [meeting], onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const { drop } = drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670));
		expect(get('root').dataset.dragging).toBe('move');
		expect(eventOf(1).dataset.dragging).toBe('true');
		expect(column('2026-03-11').contains(preview())).toBe(true);
		await drop();
		expect(preview()).toBeNull();
		expect(onEventChange).toHaveBeenCalledWith({
			event: meeting,
			kind: 'move',
			reason: 'pointer',
			start: '2026-03-11T11:00:00+00:00',
			end: '2026-03-11T12:00:00+00:00',
			allDay: false
		});
		expect(harness.read().events[0]).toEqual({
			...meeting,
			start: '2026-03-11T11:00:00+00:00',
			end: '2026-03-11T12:00:00+00:00'
		});
	});

	it('marks an event as pressed from the press to the lift, and not after a cancel', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const { left, top } = eventOf(1).getBoundingClientRect();
		const point = { x: left + 10, y: top + 10 };
		fire(eventOf(1), 'pointerdown', point);
		expect(eventOf(1).dataset.pressed).toBe('true');
		fire(eventOf(1), 'pointerup', point);
		expect(eventOf(1).dataset.pressed).toBeUndefined();

		// A touch that becomes a scroll: the browser cancels the pointer.
		const touch = { pointerType: 'touch' };
		fire(eventOf(1), 'pointerdown', point, touch);
		expect(eventOf(1).dataset.pressed).toBe('true');
		fire(eventOf(1), 'pointercancel', point, touch);
		expect(eventOf(1).dataset.pressed).toBeUndefined();
	});

	it('resizes an event at its end and at its start', async () => {
		const { harness } = await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		hover(eventOf(1));
		const edge = (name: string) =>
			eventOf(1).querySelector<HTMLElement>(`[data-scheduler-resize="${name}"]`)!;
		await drag(edge('end'), at('2026-03-09', 600), at('2026-03-09', 690)).drop();
		expect(harness.read().events[0].end).toBe('2026-03-09T11:30:00+00:00');
		await drag(edge('start'), at('2026-03-09', 540), at('2026-03-09', 480)).drop();
		expect(harness.read().events[0].start).toBe('2026-03-09T08:00:00+00:00');
	});

	it('takes the time out of an event that goes to the row at the top', async () => {
		const { harness } = await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const row = document
			.querySelector('[data-scheduler-all-day="2026-03-12"]')!
			.getBoundingClientRect();
		await drag(eventOf(1), at('2026-03-09', 550), { x: row.left + 5, y: row.top + 5 }).drop();
		expect(harness.read().events[0]).toMatchObject({ start: '2026-03-12', end: '2026-03-12' });
	});

	it.each([
		['above the grid', { dx: 0, dy: -400 }],
		['at the left of the grid', { dx: -1500, dy: 0 }],
		['below the grid', { dx: 0, dy: 1500 }]
	])('cancels a drop far %s', async (_, { dx, dy }) => {
		const onEventChange = vi.fn();
		const { harness } = await show({ events: [meeting], onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const from = at('2026-03-09', 550);
		const grid = get('time-grid').getBoundingClientRect();
		const to =
			dy < 0
				? { x: from.x, y: grid.top + dy }
				: dy > 0
					? { x: from.x, y: grid.bottom + 200 }
					: { x: from.x + dx, y: from.y };
		const { drop } = drag(eventOf(1), from, to);
		// While the pointer is far outside, the preview tells that it is no place.
		expect(preview()?.dataset.invalid).toBe('true');
		await drop();
		expect(onEventChange).not.toHaveBeenCalled();
		expect(harness.read().events[0]).toMatchObject({ start: meeting.start, end: meeting.end });
		expect(preview()).toBeNull();
	});

	it('moves an event to a different resource', async () => {
		const { harness } = await show({
			view: 'day',
			date: '2026-03-09',
			resources: [{ id: 'a' }, { id: 'b' }],
			events: [{ ...meeting, resourceId: 'a' }]
		});
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at('2026-03-09', 550, 1)).drop();
		expect(harness.read().events[0]).toMatchObject({ resourceId: 'b' });
	});

	it('keeps the time of an event that moves in a month', async () => {
		const { harness } = await show({ view: 'month', events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const center = (node: HTMLElement) => {
			const { left, top, width, height } = node.getBoundingClientRect();
			return { x: left + width / 2, y: top + height / 2 };
		};
		await drag(eventOf(1), center(eventOf(1)), center(day('2026-03-19'))).drop();
		expect(harness.read().events[0].start).toBe('2026-03-19T09:00:00+00:00');
	});

	it('takes the change back when the callback refuses it', async () => {
		const { harness } = await show({ events: [meeting], onEventChange: () => false });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670)).drop();
		expect(harness.read().events[0]).toEqual(meeting);
		await expect
			.poll(announced)
			.toMatch(
				/^The change of Meeting was not accepted\. It stays at Monday, March 9, 9:00\s–\s10:00\sAM\.$/
			);
	});

	it.each([
		['gives false', () => Promise.resolve(false), true],
		['fails', () => Promise.reject(new Error('no')), true],
		['works', () => Promise.resolve(), false]
	])('shows the change while a promise waits, and it %s', async (_, settle, back) => {
		let run = () => {};
		const gate = new Promise<void>((resolve) => (run = resolve));
		const { harness } = await show({
			events: [meeting],
			onEventChange: () => gate.then<void | boolean>(settle)
		});
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670)).drop();
		expect(harness.read().events[0]).toEqual(meeting);
		expect(column('2026-03-11').contains(eventOf(1))).toBe(true);
		expect(eventOf(1).dataset.pending).toBe('true');
		run();
		await expect.poll(() => eventOf(1).dataset.pending).toBeUndefined();
		expect(column(back ? '2026-03-09' : '2026-03-11').contains(eventOf(1))).toBe(true);
		expect(harness.read().events[0].start === meeting.start).toBe(back);
	});

	it('writes nothing with controlledEvents', async () => {
		const onEventChange = vi.fn();
		const { harness } = await show({ events: [meeting], controlledEvents: true, onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670)).drop();
		expect(onEventChange).toHaveBeenCalledOnce();
		expect(harness.read().events[0]).toEqual(meeting);
	});

	it('does not drop in a blocked range, or where canChange says no', async () => {
		const onEventChange = vi.fn();
		const canChange = vi.fn((change: SchedulerChange) => !change.start.startsWith('2026-03-13'));
		await show({
			events: [meeting],
			onEventChange,
			canChange,
			ranges: [{ start: '2026-03-11T11:00:00Z', end: '2026-03-11T12:00:00Z', label: 'Lunch' }]
		});
		await expect.poll(() => eventOf(1)).toBeTruthy();
		expect(document.querySelector('[data-scheduler-range]')?.getAttribute('title')).toBe('Lunch');
		for (const date of ['2026-03-11', '2026-03-13']) {
			const { drop } = drag(eventOf(1), at('2026-03-09', 550), at(date, 670));
			expect(preview()?.dataset.invalid).toBe('true');
			await drop();
		}
		expect(onEventChange).not.toHaveBeenCalled();
	});

	it.each([{ readonly: true }, { events: [{ ...meeting, disabled: true }] }])(
		'does not move an event with %j',
		async (props) => {
			await show({ events: [meeting], ...props });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			hover(eventOf(1));
			const { drop } = drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670));
			expect(preview()).toBeNull();
			await drop();
			expect(eventOf(1).querySelector('[data-scheduler-resize]')).toBeNull();
			expect(eventOf(1).hasAttribute('aria-describedby')).toBe(false);
		}
	);

	it('cancels with Escape, with the loss of the window, and with a cancelled pointer', async () => {
		const onEventChange = vi.fn();
		await show({ events: [meeting], onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const stops = [
			() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })),
			() => window.dispatchEvent(new Event('blur')),
			() => fire(window, 'pointercancel', { x: 0, y: 0 })
		];
		for (const stop of stops) {
			const { drop } = drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670));
			expect(preview()).not.toBeNull();
			stop();
			flushSync();
			expect(preview()).toBeNull();
			await drop();
		}
		expect(onEventChange).not.toHaveBeenCalled();
	});

	it('does nothing with the release after Escape: no new event and no press', async () => {
		const onCreate = vi.fn();
		const onEventPress = vi.fn();
		const onEventChange = vi.fn();
		await show({ events: [meeting], onCreate, onEventPress, onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const release = (on: HTMLElement, point: { x: number; y: number }) => {
			fire(window, 'pointerup', point);
			// The browser clicks the element that both ends of the press are in.
			fire(on, 'click', point, { detail: 1 });
		};
		// An event that goes back to empty time, or that stays under the pointer.
		for (const [end, on] of [
			[at('2026-03-09', 700), column('2026-03-09')],
			[at('2026-03-09', 560), eventOf(1)]
		] as const) {
			drag(eventOf(1), at('2026-03-09', 550), end);
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
			flushSync();
			fire(window, 'pointermove', end);
			expect(preview()).toBeNull();
			release(on, end);
		}
		// A selection of empty time.
		drag(column('2026-03-10'), at('2026-03-10', 600), at('2026-03-10', 700));
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
		flushSync();
		release(column('2026-03-10'), at('2026-03-10', 700));
		await tick();
		expect(onCreate).not.toHaveBeenCalled();
		expect(onEventPress).not.toHaveBeenCalled();
		expect(onEventChange).not.toHaveBeenCalled();
	});

	it('creates an event with a drag, and with a click', async () => {
		const onCreate = vi.fn();
		await show({ onCreate });
		await tick();
		const { drop } = drag(column('2026-03-10'), at('2026-03-10', 610), at('2026-03-10', 700));
		expect(document.querySelector('[data-scheduler-selection]')).not.toBeNull();
		await drop();
		expect(onCreate).toHaveBeenLastCalledWith({
			event: null,
			kind: 'create',
			reason: 'pointer',
			start: '2026-03-10T10:00:00+00:00',
			end: '2026-03-10T12:00:00+00:00',
			allDay: false
		});
		await new Promise((resolve) => setTimeout(resolve, 10));
		const point = at('2026-03-12', 545);
		column('2026-03-12').dispatchEvent(
			new MouseEvent('click', { bubbles: true, clientX: point.x, clientY: point.y })
		);
		expect(onCreate).toHaveBeenCalledTimes(2);
		expect(onCreate.mock.lastCall![0]).toMatchObject({
			start: '2026-03-12T09:00:00+00:00',
			end: '2026-03-12T09:30:00+00:00'
		});
	});

	it('selects no time without onCreate', async () => {
		await show();
		await tick();
		drag(column('2026-03-10'), at('2026-03-10', 610), at('2026-03-10', 700));
		expect(document.querySelector('[data-scheduler-selection]')).toBeNull();
		expect(document.querySelector('[data-scheduler-cursor]')).toBeNull();
	});

	it('scrolls for a finger that moves first, and drags for one that stays', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const touch = { pointerType: 'touch' };
		const from = at('2026-03-09', 550);
		fire(eventOf(1), 'pointerdown', from, touch);
		fire(window, 'pointermove', { x: from.x, y: from.y + 40 }, touch);
		await new Promise((resolve) => setTimeout(resolve, 300));
		expect(preview()).toBeNull();
		fire(eventOf(1), 'pointerdown', from, touch);
		await expect.poll(preview).not.toBeNull();
		const move = new Event('touchmove', { bubbles: true, cancelable: true });
		eventOf(1).dispatchEvent(move);
		expect(move.defaultPrevented).toBe(true);
		fire(window, 'pointercancel', from, touch);
	});

	it('gives a press for a finger that holds an event and lifts without a move', async () => {
		const onEventPress = vi.fn();
		const onEventChange = vi.fn();
		await show({ events: [meeting], onEventPress, onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const touch = { pointerType: 'touch' };
		const from = at('2026-03-09', 550);
		fire(eventOf(1), 'pointerdown', from, touch);
		await expect.poll(preview).not.toBeNull();
		fire(window, 'pointerup', from, touch);
		expect(preview()).toBeNull();
		fire(eventOf(1), 'click', from, { detail: 1 });
		expect(onEventPress).toHaveBeenCalledOnce();
		expect(onEventChange).not.toHaveBeenCalled();
	});

	describe('the handles for a finger', () => {
		const touch = { pointerType: 'touch' };
		const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
		const edgeOf = (name: string) =>
			eventOf(1).querySelector<HTMLElement>(`[data-scheduler-resize="${name}"]`)!;
		const middle = (node: HTMLElement) => {
			const { left, top, width, height } = node.getBoundingClientRect();
			return { x: left + width / 2, y: top + height / 2 };
		};
		/** A tap: the finger goes down, lifts at once, and the click comes. */
		function tap(target: HTMLElement, point = middle(target)) {
			fire(target, 'pointerdown', point, touch);
			fire(window, 'pointerup', point, touch);
			target.click();
		}

		it('does not take an edge before a tap, and a swipe on it scrolls', async () => {
			await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			fire(eventOf(1), 'pointerover', middle(eventOf(1)), touch);
			flushSync();
			// A finger has no edge before the tap: its swipe on the bottom of the event is a swipe on a body.
			expect(eventOf(1).querySelector('[data-scheduler-resize]')).toBeNull();
			expect(eventOf(1).dataset.handlesActive).toBeUndefined();
			const { left, bottom, width } = eventOf(1).getBoundingClientRect();
			const from = { x: left + width / 2, y: bottom - 2 };
			fire(eventOf(1), 'pointerdown', from, touch);
			fire(window, 'pointermove', { x: from.x, y: from.y + 40 }, touch);
			await wait(300);
			expect(preview()).toBeNull();
			expect(get('root').dataset.dragging).toBeUndefined();
		});

		it('moves the event when a finger holds an edge that is not active', async () => {
			await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			const { left, bottom, width } = eventOf(1).getBoundingClientRect();
			const from = { x: left + width / 2, y: bottom - 2 };
			fire(eventOf(1), 'pointerdown', from, touch);
			await expect.poll(preview).not.toBeNull();
			expect(get('root').dataset.dragging).toBe('move');
			fire(window, 'pointercancel', from, touch);
		});

		it('activates the handles of an event that a finger taps', async () => {
			await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			tap(eventOf(1));
			flushSync();
			expect(eventOf(1).dataset.handlesActive).toBe('true');
			const height = edgeOf('end').getBoundingClientRect().height;
			expect(height).toBeGreaterThan(eventOf(1).getBoundingClientRect().height / 4);
			expect(height).toBeLessThanOrEqual(24);
			expect(edgeOf('end').style.touchAction).toBe('none');
		});

		it('activates the handles when a hold starts a drag', async () => {
			await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			const from = middle(eventOf(1));
			fire(eventOf(1), 'pointerdown', from, touch);
			await expect.poll(preview).not.toBeNull();
			expect(eventOf(1).dataset.handlesActive).toBe('true');
			fire(window, 'pointercancel', from, touch);
		});

		it('resizes at once with an active handle, and with no wait', async () => {
			const { harness } = await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			tap(eventOf(1));
			flushSync();
			const from = middle(edgeOf('end'));
			fire(edgeOf('end'), 'pointerdown', from, touch);
			fire(window, 'pointermove', { x: from.x, y: from.y + 10 }, touch);
			fire(window, 'pointermove', { x: from.x, y: from.y + 48 }, touch);
			expect(get('root').dataset.dragging).toBe('resize');
			fire(window, 'pointerup', { x: from.x, y: from.y + 48 }, touch);
			await tick();
			expect(harness.read().events[0].end).toBe('2026-03-09T11:00:00+00:00');
			// The click of a drop is not a click on the event, for one task.
			await wait(10);
		});

		it('hides the handles with a press somewhere else, and with Escape', async () => {
			await show({
				events: [
					meeting,
					{ ...meeting, id: 3, start: '2026-03-10T09:00:00Z', end: '2026-03-10T10:00:00Z' }
				]
			});
			await expect.poll(() => eventOf(3)).toBeTruthy();
			tap(eventOf(1));
			flushSync();
			expect(eventOf(1).dataset.handlesActive).toBe('true');
			fire(get('before'), 'pointerdown', { x: 1, y: 1 }, touch);
			fire(window, 'pointerup', { x: 1, y: 1 }, touch);
			expect(eventOf(1).dataset.handlesActive).toBeUndefined();
			tap(eventOf(1));
			tap(eventOf(3));
			flushSync();
			expect(eventOf(1).dataset.handlesActive).toBeUndefined();
			expect(eventOf(3).dataset.handlesActive).toBe('true');
			window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
			flushSync();
			expect(eventOf(3).dataset.handlesActive).toBeUndefined();
		});

		// A field on the page can have the focus while the handles show, such as one in a dialog.
		it('keeps the handles for the Escape of an IME composition', async () => {
			await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			tap(eventOf(1));
			flushSync();
			for (const init of [{ isComposing: true }, { keyCode: 229 }]) {
				window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', ...init }));
				flushSync();
				expect(eventOf(1).dataset.handlesActive, JSON.stringify(init)).toBe('true');
			}
		});

		it('does not make a handle for a mouse wait, and does not select with a click', async () => {
			const { harness } = await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			hover(eventOf(1));
			await drag(edgeOf('end'), at('2026-03-09', 600), at('2026-03-09', 690)).drop();
			expect(harness.read().events[0].end).toBe('2026-03-09T11:30:00+00:00');
			await wait(10);
			eventOf(1).click();
			flushSync();
			expect(eventOf(1).dataset.handlesActive).toBeUndefined();
		});

		it('puts the handles of the active event over an event that covers it', async () => {
			const style = document.head.appendChild(document.createElement('style'));
			style.textContent = '.custom{--scheduler-event-inset:0%;--scheduler-event-width:auto;}';
			await show({
				custom: true,
				events: [
					{ ...meeting, start: '2026-03-09T01:00:00Z', end: '2026-03-09T02:00:00Z' },
					{ ...meeting, id: 3, start: '2026-03-09T01:30:00Z', end: '2026-03-09T02:30:00Z' }
				]
			});
			await expect.poll(() => eventOf(3)).toBeTruthy();
			const top = eventOf(1).getBoundingClientRect();
			tap(eventOf(1), { x: top.left + top.width / 2, y: top.top + 6 });
			flushSync();
			const end = middle(edgeOf('end'));
			expect(document.elementFromPoint(end.x, end.y)).toBe(edgeOf('end'));
			// The body of the event that covers it stays over its body: a finger can reach that event.
			const covering = eventOf(3).getBoundingClientRect();
			const point = { x: covering.left + covering.width / 2, y: covering.top + 3 };
			expect(document.elementFromPoint(point.x, point.y)?.closest('[data-scheduler-event]')).toBe(
				eventOf(3)
			);
			tap(eventOf(3));
			flushSync();
			expect(eventOf(1).style.zIndex).toBe('');
			style.remove();
		});

		// WebKit has only the prefixed name.
		const selectOf = (node: HTMLElement) => {
			const style = getComputedStyle(node);
			return style.userSelect ?? style.webkitUserSelect;
		};

		it('stops a double tap from zooming, and a long press from selecting text', async () => {
			await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			expect(getComputedStyle(get('time-grid')).touchAction).toBe('manipulation');
			expect(selectOf(eventOf(1))).toBe('none');
			fire(eventOf(1), 'pointerover', middle(eventOf(1)), { pointerType: 'mouse' });
			flushSync();
			expect(selectOf(eventOf(1))).not.toBe('none');
			fire(eventOf(1), 'pointerover', middle(eventOf(1)), touch);
			flushSync();
			expect(selectOf(eventOf(1))).toBe('none');
		});

		it('gives the month view and the agenda the same, and leaves a read-only event alone', async () => {
			await show({ view: 'month', events: [meeting], readonly: true });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			expect(getComputedStyle(get('month-grid')).touchAction).toBe('manipulation');
			expect(selectOf(eventOf(1))).not.toBe('none');
		});

		it('gives the number of a day a place of 24 px that a finger can tap', async () => {
			await show({ view: 'month', events: [] });
			await expect.poll(() => day('2026-03-11')).toBeTruthy();
			const label = day('2026-03-11').querySelector<HTMLElement>('[data-scheduler-day-label]')!;
			const { width, height } = label.getBoundingClientRect();
			expect(width).toBeGreaterThanOrEqual(24);
			expect(height).toBeGreaterThanOrEqual(24);
		});

		it('gives the agenda the same', async () => {
			await show({ view: 'agenda', events: [meeting] });
			await expect.poll(() => get('agenda')).toBeTruthy();
			expect(getComputedStyle(get('agenda')).touchAction).toBe('manipulation');
		});

		it('keeps a part of a short event free to move it', async () => {
			await show({ events: [{ ...meeting, end: '2026-03-09T09:15:00Z' }], snapMinutes: 15 });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			tap(eventOf(1));
			flushSync();
			const box = eventOf(1).getBoundingClientRect();
			// An active edge goes outside of the event too: only the part inside takes from the body.
			const inside = (node: HTMLElement) => {
				const edge = node.getBoundingClientRect();
				return Math.min(edge.bottom, box.bottom) - Math.max(edge.top, box.top);
			};
			expect(inside(edgeOf('start')) + inside(edgeOf('end'))).toBeLessThan(box.height * 0.7);
			expect(edgeOf('start').getBoundingClientRect().top).toBeLessThan(box.top);
			expect(edgeOf('end').getBoundingClientRect().bottom).toBeGreaterThan(box.bottom);
		});
	});

	it('gives a press to onEventPress, and leaves the controls in an event alone', async () => {
		const onEventPress = vi.fn();
		await show({ events: [meeting], onEventPress, custom: true });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		get('inner-1').click();
		expect(onEventPress).not.toHaveBeenCalled();
		eventOf(1).click();
		expect(onEventPress).toHaveBeenCalledWith(meeting, {
			element: eventOf(1),
			reason: 'pointer',
			nativeEvent: expect.any(MouseEvent)
		});
	});
});

describe('Scheduler: the edges on demand', () => {
	const edgesOf = (node: HTMLElement) =>
		Array.from(
			node.querySelectorAll<HTMLElement>('[data-scheduler-resize]'),
			(edge) => edge.dataset.schedulerResize
		);
	const other = { ...meeting, id: 3, start: '2026-03-10T09:00:00Z', end: '2026-03-10T10:00:00Z' };
	const out = (node: HTMLElement, to: Element | null = null, point = { x: 1, y: 1 }) =>
		node.dispatchEvent(
			new PointerEvent('pointerout', {
				bubbles: true,
				relatedTarget: to,
				clientX: point.x,
				clientY: point.y,
				pointerId: 1,
				pointerType: 'mouse'
			})
		);
	/** A point at the bottom or at the top of an event, at the middle of its width. */
	const edgePoint = (node: HTMLElement, where: 'start' | 'end') => {
		const { left, top, bottom, width } = node.getBoundingClientRect();
		return { x: left + width / 2, y: where === 'end' ? bottom - 2 : top + 2 };
	};

	it('builds no edge before the pointer comes, and builds them for one event', async () => {
		await show({ events: [meeting, other] });
		await expect.poll(() => eventOf(3)).toBeTruthy();
		expect(document.querySelectorAll('[data-scheduler-resize]')).toHaveLength(0);
		expect(eventOf(1).dataset.resizable).toBe('true');
		hover(eventOf(1));
		expect(edgesOf(eventOf(1))).toEqual(['start', 'end']);
		expect(edgesOf(eventOf(3))).toEqual([]);
		out(eventOf(1), eventOf(3));
		hover(eventOf(3));
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual([]);
		expect(edgesOf(eventOf(3))).toEqual(['start', 'end']);
	});

	it('keeps the edges while the pointer goes over a part of the event, and drops them when it leaves', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		hover(eventOf(1));
		out(eventOf(1), eventOf(1).querySelector('[data-scheduler-event-title]'));
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual(['start', 'end']);
		out(eventOf(1), document.body);
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual([]);
	});

	it('gives the edges to a pen, and not to a finger', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		fire(eventOf(1), 'pointerover', edgePoint(eventOf(1), 'end'), { pointerType: 'touch' });
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual([]);
		fire(eventOf(1), 'pointerover', edgePoint(eventOf(1), 'end'), {
			pointerType: 'pen',
			buttons: 0
		});
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual(['start', 'end']);
		expect(
			eventOf(1).querySelector<HTMLElement>('[data-scheduler-resize]')!.style.touchAction
		).toBe('none');
	});

	it('takes a pen that did not hover as a finger: a tap selects the event, and then the edges come', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const pen = { pointerType: 'pen', buttons: 1 };
		const from = edgePoint(eventOf(1), 'end');
		fire(eventOf(1), 'pointerover', from, pen);
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual([]);
		fire(eventOf(1), 'pointerdown', from, pen);
		fire(window, 'pointerup', from, { ...pen, buttons: 0 });
		eventOf(1).click();
		await expect.poll(() => eventOf(1).dataset.handlesActive).toBe('true');
		expect(edgesOf(eventOf(1))).toEqual(['start', 'end']);
	});

	it('has the edge under the pointer at once, and the cursor of it', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		fire(eventOf(1), 'pointerover', edgePoint(eventOf(1), 'end'));
		flushSync();
		const { x, y } = edgePoint(eventOf(1), 'end');
		const under = document.elementFromPoint(x, y) as HTMLElement;
		expect(under.dataset.schedulerResize).toBe('end');
		expect(getComputedStyle(under).cursor).toBe('ns-resize');
	});

	it.each([
		['end', '2026-03-09T11:00:00+00:00', 'end'],
		['start', '2026-03-09T08:00:00+00:00', 'start']
	] as const)(
		'resizes with a press on the %s edge that comes before the pointer came over the event',
		async (edge, expected, field) => {
			const { harness } = await show({ events: [meeting] });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			expect(edgesOf(eventOf(1))).toEqual([]);
			const from = edgePoint(eventOf(1), edge);
			// No pointerover: the event is under a pointer that did not move.
			fire(eventOf(1), 'pointerdown', from);
			expect(get('root').dataset.dragging).toBeUndefined();
			const hour = eventOf(1).getBoundingClientRect().height;
			const to = { x: from.x, y: from.y + (edge === 'end' ? hour : -hour) };
			fire(window, 'pointermove', { x: from.x + 1, y: from.y + (edge === 'end' ? 12 : -12) });
			fire(window, 'pointermove', to);
			expect(get('root').dataset.dragging).toBe('resize');
			fire(window, 'pointerup', to);
			await tick();
			expect(harness.read().events[0][field]).toBe(expected);
		}
	);

	it('moves the event with a press on the body that comes before the pointer', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const from = edgePoint(eventOf(1), 'end');
		fire(eventOf(1), 'pointerdown', { x: from.x, y: from.y - 20 });
		fire(window, 'pointermove', { x: from.x + 20, y: from.y - 20 });
		fire(window, 'pointermove', { x: from.x + 40, y: from.y - 20 });
		expect(get('root').dataset.dragging).toBe('move');
		fire(window, 'pointercancel', from);
	});

	it('keeps the edges while a resize runs outside of the event, and drops them at the end', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		hover(eventOf(1));
		const from = edgePoint(eventOf(1), 'end');
		fire(eventOf(1).querySelector('[data-scheduler-resize="end"]')!, 'pointerdown', from);
		fire(window, 'pointermove', { x: from.x, y: from.y + 10 });
		fire(window, 'pointermove', { x: from.x, y: from.y + 60 });
		out(eventOf(1), document.body);
		flushSync();
		expect(get('root').dataset.dragging).toBe('resize');
		expect(edgesOf(eventOf(1))).toEqual(['start', 'end']);
		fire(window, 'pointerup', { x: from.x, y: from.y + 60 });
		await tick();
		flushSync();
		expect(edgesOf(eventOf(1))).toEqual([]);
	});

	it('does not build edges for an event that cannot be edited, or that has no edge to pull', async () => {
		await show({ events: [meeting], readonly: true });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		hover(eventOf(1));
		expect(edgesOf(eventOf(1))).toEqual([]);
		expect(eventOf(1).dataset.resizable).toBeUndefined();
	});

	it('resizes with a real mouse: it comes over the edge, presses, moves and lets go', async () => {
		const { harness } = await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const { height } = eventOf(1).getBoundingClientRect();
		const target = column('2026-03-09');
		await userEvent.dragAndDrop(eventOf(1), target, {
			sourcePosition: { x: 20, y: height - 2 },
			targetPosition: { x: 20, y: (target.getBoundingClientRect().height * 690) / 1440 }
		});
		await expect.poll(() => harness.read().events[0].end).toBe('2026-03-09T11:30:00+00:00');
		expect(harness.read().events[0].start).toBe('2026-03-09T09:00:00+00:00');
	});
});

describe('Scheduler keyboard', () => {
	const events = [
		meeting,
		{
			...meeting,
			id: 3,
			title: 'Later',
			start: '2026-03-09T13:00:00Z',
			end: '2026-03-09T14:00:00Z'
		},
		{ ...meeting, id: 4, title: 'Far', start: '2026-03-12T13:00:00Z', end: '2026-03-12T14:00:00Z' }
	];

	it('has one tab stop for the events, and arrow keys between them', async () => {
		await show({ events });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		get('next').focus();
		await press('{Tab}');
		expect(document.activeElement).toBe(eventOf(1));
		expect(eventOf(1).dataset.focusVisible).toBe('true');
		await press('{ArrowDown}');
		expect(document.activeElement).toBe(eventOf(3));
		await press('{ArrowRight}');
		expect(document.activeElement).toBe(eventOf(4));
		await press('{ArrowLeft}');
		expect(document.activeElement).toBe(eventOf(3));
		await press('{Home}');
		expect(document.activeElement).toBe(eventOf(1));
		expect(document.querySelectorAll(`${EVENT}[tabindex="0"]`)).toHaveLength(1);
		await press('{Tab}');
		expect(document.activeElement).toBe(get('after'));
	});

	it('moves an event with the arrow keys', async () => {
		const onEventChange = vi.fn();
		const { harness } = await show({ events, onEventChange });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' ');
		await expect.poll(announced).toBe('Meeting picked up.');
		await press('{ArrowDown}{ArrowDown}{ArrowRight}');
		await expect.poll(announced).toMatch(/^Tuesday, March 10, 10:00\s–\s11:00\sAM$/);
		await press(' ');
		expect(onEventChange.mock.calls[0][0]).toMatchObject({ kind: 'move', reason: 'keyboard' });
		expect(harness.read().events[0].start).toBe('2026-03-10T10:00:00+00:00');
		await expect.poll(() => document.activeElement === eventOf(1)).toBe(true);
		await expect.poll(announced).toMatch(/^Meeting is now at Tuesday, March 10/);
	});

	it('changes the end with Shift, and cancels with Escape', async () => {
		const { harness } = await show({ events });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' ');
		await press('{Shift>}{ArrowDown}{/Shift}');
		await press('{Escape}');
		expect(harness.read().events[0]).toEqual(meeting);
		await expect.poll(announced).toBe('Move of Meeting cancelled.');
		await press(' ');
		await press('{Shift>}{ArrowDown}{/Shift}{Enter}');
		expect(harness.read().events[0].end).toBe('2026-03-09T10:30:00+00:00');
	});

	it('moves an event to a different page, and keeps the focus on it', async () => {
		const { harness } = await show({ events });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' ');
		await press('{PageDown}');
		await expect.poll(() => column('2026-03-16')?.contains(preview())).toBe(true);
		await press(' ');
		expect(harness.read().events[0].start).toBe('2026-03-16T09:00:00+00:00');
		await expect.poll(() => document.activeElement === eventOf(1)).toBe(true);
	});

	it('says that a key drop on a place that canChange refuses did not happen, and where the event is', async () => {
		const { harness } = await show({ events, canChange: () => false });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' {ArrowRight}{Enter}');
		expect(harness.read().events[0]).toEqual(meeting);
		await expect
			.poll(announced)
			.toMatch(/^Cannot move Meeting to Tuesday, March 10.* It stays at Monday, March 9/);
	});

	it.each([
		['week', '{PageDown}', '2026-03-09'],
		['week', '{PageUp}{PageUp}', '2026-03-09'],
		['day', '{PageDown}', '2026-03-09'],
		['month', '{PageDown}', '2026-03-09']
	])(
		'goes back to the page before the pick-up with Escape in the %s view (%s), with the focus on the event',
		async (view, keys, date) => {
			const { harness } = await show({ events, view, date });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			eventOf(1).focus();
			await press(' ');
			await press(keys);
			await expect.poll(() => harness.read().date).not.toBe(date);
			await press('{Escape}');
			await expect.poll(() => harness.read().date).toBe(date);
			await expect.poll(() => document.activeElement === eventOf(1)).toBe(true);
			expect(harness.read().events[0]).toEqual(meeting);
			expect(preview()).toBeNull();
		}
	);

	it('keeps half of a short event for the move: each edge is a quarter of it at the most', async () => {
		await show({
			events: [
				{ id: 9, title: 'Short', start: '2026-03-09T09:00:00Z', end: '2026-03-09T09:15:00Z' }
			]
		});
		await expect.poll(() => eventOf(9)).toBeTruthy();
		hover(eventOf(9));
		const height = eventOf(9).getBoundingClientRect().height;
		for (const edge of eventOf(9).querySelectorAll<HTMLElement>('[data-scheduler-resize]')) {
			expect(edge.getBoundingClientRect().height).toBeLessThanOrEqual(height / 4 + 0.01);
		}
	});

	it('leaves a finger 24 px of a short event to move it, or all of a shorter one', async () => {
		const at = (id: number, day: number, end: string) => ({
			id,
			title: 'Meeting',
			start: `2026-03-${day}T09:00:00Z`,
			end: `2026-03-${day}T${end}:00Z`
		});
		await show({
			events: [
				at(1, 10, '09:15'),
				at(2, 11, '09:30'),
				at(3, 12, '11:00'),
				{ id: 4, title: 'Fair', start: '2026-03-13', end: '2026-03-13' }
			],
			// The days are narrow too, as on a phone: a bar of one day is short along its own axis.
			grid: { style: 'height:2400px;width:360px' }
		});
		await expect.poll(() => eventOf(4)).toBeTruthy();
		const touch = { pointerType: 'touch' };
		for (const id of [1, 2, 3, 4]) {
			const event = eventOf(id);
			const box = event.getBoundingClientRect();
			const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
			fire(event, 'pointerdown', point, touch);
			fire(window, 'pointerup', point, touch);
			event.click();
			await expect.poll(() => event.dataset.handlesActive).toBe('true');
			const [start, end] = ['start', 'end'].map((edge) =>
				event.querySelector(`[data-scheduler-resize="${edge}"]`)!.getBoundingClientRect()
			);
			const bar = event.dataset.bar === 'true';
			const size = bar ? box.width : box.height;
			const body = bar ? end.left - start.right : end.top - start.bottom;
			expect(body, `event ${id}, ${size}px`).toBeGreaterThanOrEqual(Math.min(size, 24) - 0.5);
			// Each edge stays large enough to take.
			expect(bar ? start.width : start.height).toBeGreaterThanOrEqual(16 - 0.5);
		}
	});

	it('reads the direction at the pick-up, also when it changed after the mount', async () => {
		const { harness } = await show({ events });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		get('time-grid').closest('[dir]')!.setAttribute('dir', 'rtl');
		eventOf(1).focus();
		await press(' {ArrowLeft}{Enter}');
		await expect.poll(() => harness.read().events[0].start).toBe('2026-03-10T09:00:00+00:00');
	});

	it('goes between the grid and the row at the top', async () => {
		const { harness } = await show({ events, dayStart: '09:00' });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' ');
		await press('{ArrowUp}');
		expect(preview()?.dataset.bar).toBe('true');
		await press('{ArrowDown}{ArrowUp}{ArrowRight}{Enter}');
		expect(harness.read().events[0]).toMatchObject({ start: '2026-03-10', end: '2026-03-10' });
	});

	it('presses an event with Enter', async () => {
		const onEventPress = vi.fn();
		await show({ events, onEventPress });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press('{Enter}');
		expect(onEventPress).toHaveBeenCalledOnce();
		expect(onEventPress.mock.calls[0][1].reason).toBe('keyboard');
	});

	it('creates an event at an empty time', async () => {
		const onCreate = vi.fn();
		await show({ onCreate, grid: { scrollTime: '10:00' } });
		await tick();
		const cursor = () => document.querySelector<HTMLElement>('[data-scheduler-cursor]')!;
		cursor().focus();
		expect(cursor().getAttribute('aria-label')).toMatch(
			/^Empty time, Monday, March 9, 10:00\s–\s10:30\sAM$/
		);
		await press('{ArrowRight}{ArrowDown}{Shift>}{ArrowDown}{/Shift}');
		expect(document.activeElement).toBe(cursor());
		await expect.poll(announced).toMatch(/Tuesday, March 10, 10:30\s–\s11:30\sAM$/);
		await press('{Enter}');
		expect(onCreate).toHaveBeenCalledOnce();
		expect(onCreate.mock.calls[0][0]).toMatchObject({
			reason: 'keyboard',
			start: '2026-03-10T10:30:00+00:00',
			end: '2026-03-10T11:30:00+00:00'
		});
	});

	it('goes to the next page from the last column', async () => {
		const { harness } = await show({ onCreate: () => {}, view: 'day' });
		await tick();
		document.querySelector<HTMLElement>('[data-scheduler-cursor]')!.focus();
		await press('{ArrowRight}');
		expect(harness.read().date).toBe('2026-03-12');
		expect(document.activeElement?.hasAttribute('data-scheduler-cursor')).toBe(true);
	});

	it('goes through the days and the events of a month', async () => {
		const { harness } = await show({ view: 'month', events });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		day('2026-03-02').focus();
		await press('{ArrowDown}');
		expect(document.activeElement).toBe(day('2026-03-09'));
		await press('{ArrowDown}');
		expect(document.activeElement).toBe(eventOf(1));
		await press('{ArrowDown}{ArrowDown}');
		expect(document.activeElement).toBe(day('2026-03-16'));
		await press('{ArrowRight}{End}');
		expect(document.activeElement).toBe(day('2026-03-22'));
		day('2026-04-05').focus();
		await press('{ArrowDown}');
		await expect.poll(() => document.activeElement === day('2026-04-12')).toBe(true);
		expect(harness.read().date).toBe('2026-04-12');
		await press('{Enter}');
		expect(harness.read()).toMatchObject({ view: 'day', date: '2026-04-12' });
	});

	it('creates an event on a day of a month', async () => {
		const onCreate = vi.fn();
		await show({ view: 'month', onCreate });
		await tick();
		day('2026-03-18').focus();
		await press('{Enter}');
		expect(onCreate.mock.calls[0][0]).toMatchObject({
			start: '2026-03-18',
			end: '2026-03-18',
			allDay: true
		});
	});

	it.each([
		['week', {}],
		['week', { onCreate: () => {} }],
		['agenda', {}]
	])('keeps the focus in the %s view when the next page has no event (%o)', async (view, props) => {
		const { harness } = await show({ events, view, date: '2026-03-09', ...props });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press('{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}{PageDown}');
		await expect.poll(() => harness.read().date).not.toBe('2026-03-09');
		const root = get('root');
		await expect.poll(() => root.contains(document.activeElement)).toBe(true);
		// The keys go on from there.
		const date = harness.read().date;
		await press('{PageUp}');
		await expect.poll(() => harness.read().date).not.toBe(date);
	});

	it('focuses the day of a month when a key drop hides the event in it', async () => {
		const full = Array.from({ length: 3 }, (_, index) => ({
			id: 20 + index,
			start: '2026-03-10',
			end: '2026-03-10'
		}));
		await show({ view: 'month', events: [meeting, ...full] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' {ArrowRight}{Enter}');
		await expect.poll(() => eventOf(1)).toBeUndefined();
		await expect.poll(() => document.activeElement).toBe(day('2026-03-10'));
	});

	it.each(['[data-scheduler-more]', '[data-scheduler-day="2026-03-10"]'])(
		'keeps the focus in the day view that Enter on %s opens',
		async (control) => {
			const full = Array.from({ length: 4 }, (_, index) => ({
				id: 20 + index,
				start: '2026-03-10',
				end: '2026-03-10'
			}));
			const { harness } = await show({ view: 'month', events: full });
			await expect.poll(() => eventOf(20)).toBeTruthy();
			document.querySelector<HTMLElement>(control)!.focus();
			await press('{Enter}');
			await expect.poll(() => harness.read().view).toBe('day');
			await expect.poll(() => get('root').contains(document.activeElement)).toBe(true);
		}
	);

	it('keeps the focus on an event that a promise refuses', async () => {
		let answer: (accepted: boolean) => void = () => {};
		await show({
			events,
			onEventChange: () => new Promise<boolean>((resolve) => (answer = resolve))
		});
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' {ArrowRight}{Enter}');
		await expect.poll(() => column('2026-03-10').contains(document.activeElement)).toBe(true);
		answer(false);
		await expect.poll(() => column('2026-03-09').contains(eventOf(1))).toBe(true);
		await expect.poll(() => document.activeElement === eventOf(1)).toBe(true);
	});

	it('changes the left and right keys in a right-to-left page', async () => {
		await show({ events, dir: 'rtl' });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		expect(column('2026-03-09').getBoundingClientRect().left).toBeGreaterThan(
			column('2026-03-10').getBoundingClientRect().left
		);
		eventOf(1).focus();
		await press('{ArrowLeft}');
		expect(document.activeElement).toBe(eventOf(4));
	});
});

describe('Scheduler: the weeks of a clock change', () => {
	const HOUR = 3_600_000;
	const spanOf = ({ start, end }: SchedulerEvent) => ({
		time: start.slice(11),
		day: start.slice(0, 10),
		hours: (Date.parse(end) - Date.parse(start)) / HOUR
	});

	// From the day before the change to the day of the change, at 09:00 on the wall.
	it.each([
		['Europe/Madrid', '2026-03-28', '2026-03-29', '+01:00', '+02:00'],
		['Europe/Madrid', '2026-10-24', '2026-10-25', '+02:00', '+01:00'],
		['America/New_York', '2026-03-07', '2026-03-08', '-05:00', '-04:00'],
		['America/New_York', '2026-10-31', '2026-11-01', '-04:00', '-05:00']
	])(
		'keeps the time and the length of an event that goes over the change (%s, %s)',
		async (timeZone, from, to, before, after) => {
			const event = {
				id: 1,
				title: 'Meeting',
				start: `${from}T09:00:00${before}`,
				end: `${from}T10:30:00${before}`
			};
			const { harness } = await show({ events: [event], date: from, timeZone });
			await expect.poll(() => eventOf(1)).toBeTruthy();
			const moved = () => spanOf(harness.read().events[0]);
			await drag(eventOf(1), at(from, 560), at(to, 560)).drop();
			expect(moved()).toEqual({ day: to, time: `09:00:00${after}`, hours: 1.5 });
			await drag(eventOf(1), at(to, 560), at(from, 560)).drop();
			expect(moved()).toEqual({ day: from, time: `09:00:00${before}`, hours: 1.5 });
			eventOf(1).focus();
			await press(' {ArrowRight}{Enter}');
			expect(moved()).toEqual({ day: to, time: `09:00:00${after}`, hours: 1.5 });
		}
	);

	it('moves an event up over the hour that the clock skips', async () => {
		// 03:00 to 04:00, the first time after the change. 02:00 to 03:00 does not exist.
		const event = { id: 1, start: '2026-03-29T01:00:00Z', end: '2026-03-29T02:00:00Z' };
		const { harness } = await show({
			events: [event],
			date: '2026-03-29',
			timeZone: 'Europe/Madrid'
		});
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' {ArrowUp}{Enter}');
		expect(harness.read().events[0]).toMatchObject({
			start: '2026-03-29T01:30:00+01:00',
			end: '2026-03-29T03:30:00+02:00'
		});
		eventOf(1).focus();
		await press(' {ArrowDown}{Enter}');
		expect(harness.read().events[0].start).toBe('2026-03-29T03:00:00+02:00');
	});
});

describe('Scheduler lifecycle', () => {
	it('shows the events that come later, and drops the ones that go', async () => {
		const { harness } = await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const node = eventOf(1);
		harness.setEvents([meeting, { ...meeting, id: 5 }]);
		flushSync();
		expect(eventOf(1)).toBe(node);
		expect(eventOf(5)).toBeTruthy();
		harness.setEvents([]);
		flushSync();
		expect(document.querySelectorAll(EVENT)).toHaveLength(0);
	});

	it('leaves no listener after an unmount in a drag', async () => {
		const { unmount } = await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const add = vi.spyOn(window, 'addEventListener');
		drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 670));
		const signals = add.mock.calls.flatMap(([, , options]) =>
			typeof options === 'object' && options?.signal ? [options.signal] : []
		);
		expect(signals.length).toBeGreaterThan(0);
		unmount();
		expect(signals.every((signal) => signal.aborted)).toBe(true);
	});

	it.each(['day', 'week', 'month', 'agenda'])(
		'has no axe violation in the %s view',
		async (view) => {
			await show({
				view,
				date: '2026-03-09',
				events: [meeting, trip],
				onCreate: () => {},
				resources: [{ id: 'a', title: 'Room A' }]
			});
			await expect.poll(() => eventOf(1)).toBeTruthy();
			expect(await axeViolations(get('root'))).toBe('');
		}
	);
});

describe('Scheduler: the mark of a drop', () => {
	const styles = document.createElement('style');
	styles.textContent =
		'@keyframes land{from{opacity:0}}[data-dropped]{animation:land 300ms linear paused}';
	const dropped = () => document.querySelectorAll('[data-dropped]').length;
	const finish = () => document.getAnimations().forEach((animation) => animation.finish());

	beforeEach(() => document.head.append(styles));
	afterEach(async () => {
		styles.remove();
		await new Promise((resolve) => setTimeout(resolve, 5));
	});

	it('stays on the event until its animation ends', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		const from = at('2026-03-09', 550);
		await drag(eventOf(1), from, at('2026-03-11', 550)).drop();
		expect(column('2026-03-11').contains(eventOf(1))).toBe(true);
		expect(eventOf(1).dataset.dropped).toBe('true');
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(dropped()).toBe(1);
		finish();
		await expect.poll(dropped).toBe(0);
	});

	it('does not wait for an animation without an end', async () => {
		styles.sheet!.insertRule('[data-scheduler-event-title]{animation:land 1s infinite}');
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 550)).drop();
		expect(dropped()).toBe(1);
		document.getAnimations().forEach((animation) => {
			if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
		});
		await expect.poll(dropped).toBe(0);
		styles.sheet!.deleteRule(0);
	});

	it('is for a drop with the keyboard too', async () => {
		await show({ events: [meeting] });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		eventOf(1).focus();
		await press(' {ArrowRight} ');
		await expect.poll(dropped).toBe(1);
		finish();
		await expect.poll(dropped).toBe(0);
	});

	it.each([
		['refused', { onEventChange: () => false }, '2026-03-11'],
		['on a bad place', { canChange: () => false }, '2026-03-11'],
		['at the same place', {}, '2026-03-09']
	])('does not come for a drop that is %s', async (_, props, date) => {
		await show({ events: [meeting], ...props });
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at(date, 552)).drop();
		expect(dropped()).toBe(0);
	});

	it('goes when a promise refuses the change', async () => {
		let answer!: (accepted: boolean) => void;
		await show({
			events: [meeting],
			onEventChange: () => new Promise<boolean>((resolve) => (answer = resolve))
		});
		await expect.poll(() => eventOf(1)).toBeTruthy();
		await drag(eventOf(1), at('2026-03-09', 550), at('2026-03-11', 550)).drop();
		expect(dropped()).toBe(1);
		answer(false);
		await expect.poll(dropped).toBe(0);
	});
});

describe('Scheduler, two schedulers on one page', () => {
	const roots = () => Array.from(document.querySelectorAll<HTMLElement>('[data-scheduler-root]'));

	it('keeps the keys and the ids of one scheduler in that scheduler', async () => {
		const one = await show({ events: [meeting] });
		const two = await show({ events: [meeting] });
		await expect.poll(() => eventsOf(1).length).toBe(2);
		const ids = Array.from(document.querySelectorAll('[id]'), (node) => node.id);
		expect(new Set(ids).size).toBe(ids.length);

		eventsOf(1)[1].focus();
		await press(' {ArrowRight}{Enter}');
		await expect.poll(() => two.harness.read().events[0].start).toBe('2026-03-10T09:00:00+00:00');
		expect(one.harness.read().events[0].start).toBe(meeting.start);
		await press('{PageDown}');
		await expect.poll(() => two.harness.read().date).not.toBe(one.harness.read().date);
		expect(roots()).toHaveLength(2);
	});
});

describe('Scheduler, events that touch', () => {
	it('keeps a gap between an event that ends and one that starts then', async () => {
		await show({
			events: [
				{ id: 1, title: 'One', start: '2026-03-09T09:00:00Z', end: '2026-03-09T10:00:00Z' },
				{ id: 2, title: 'Two', start: '2026-03-09T10:00:00Z', end: '2026-03-09T11:00:00Z' }
			]
		});
		await expect.poll(() => eventOf(2)).toBeTruthy();
		const gap = eventOf(2).getBoundingClientRect().top - eventOf(1).getBoundingClientRect().bottom;
		expect(gap).toBeCloseTo(1, 0);
	});
});

/** `es-US` writes `p. m.`, and French writes `sept.`: a sentence adds no period after them. */
describe('Scheduler, a time or a date that ends with a period', () => {
	const timed = { ...meeting };
	const days = { id: 2, title: 'Trip', start: '2026-09-08', end: '2026-09-09' };

	it.each([
		['a drop', 'es-US', timed, '{ArrowDown}', {}],
		['a refused place', 'es-US', timed, '{ArrowDown}', { canChange: () => false }],
		['a refused change', 'es-US', timed, '{ArrowDown}', { onEventChange: () => false }],
		['a drop of days', 'fr-FR', days, '{ArrowRight}', {}],
		['a refused place for days', 'fr-FR', days, '{ArrowRight}', { canChange: () => false }]
	])('ends what it says of %s with one period', async (_, locale, event, key, more) => {
		await show({ events: [event], locale, date: event.start.slice(0, 10), ...more });
		await expect.poll(() => eventOf(event.id)).toBeTruthy();
		eventOf(event.id).focus();
		await press(' ');
		await expect.poll(announced).toContain(event.title);
		await press(key);
		await expect.poll(announced).not.toContain(event.title);
		// A bad place says why after the time.
		expect(announced()).not.toContain('..');
		await press('{Enter}');
		await expect.poll(announced).toContain(event.title);
		expect(announced()).toMatch(/[^.]\.$/);
		expect(announced()).not.toContain('..');
	});
});
