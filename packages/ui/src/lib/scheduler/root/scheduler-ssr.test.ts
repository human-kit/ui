import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import SchedulerTest from './scheduler-test.svelte';

const events = [
	{ id: 1, title: 'Meeting', start: '2026-03-09T09:00:00Z', end: '2026-03-09T10:00:00Z' },
	{ id: 2, title: 'Trip', start: '2026-03-10', end: '2026-03-12' }
];

const html = (props: Record<string, unknown>) =>
	render(SchedulerTest, { props: { events, firstDayOfWeek: 'mon', ...props } as never }).body;

const countOf = (body: string) => body.split('data-event-id=').length - 1;

describe('Scheduler on the server', () => {
	it('writes the events when it knows the time zone', () => {
		const body = html({ timeZone: 'America/Bogota' });
		expect(countOf(body)).toBe(2);
		expect(body).toMatch(/Meeting, Monday, March 9, 4:00\s–\s5:00\sAM/);
	});

	it('writes no event without a time zone: the time of the user is not known', () => {
		const body = html({ timeZone: null });
		expect(body).toContain('data-scheduler-time-grid');
		expect(countOf(body)).toBe(0);
	});

	it('writes the place of events at the same time, for a page without a script', () => {
		const second = { ...events[0], id: 3 };
		const body = html({ timeZone: 'UTC', events: [events[0], second] });
		for (const [column, inset] of [
			[0, '0%'],
			[1, '50%']
		]) {
			expect(body).toContain(
				`--scheduler-event-column:${column};--scheduler-event-columns:2;--scheduler-event-span:1;` +
					`inset-inline:var(--scheduler-event-inset,${inset}) 0;` +
					'width:var(--scheduler-event-width,calc(50% - var(--scheduler-event-gap,1px)));'
			);
		}
	});

	it.each([
		['month', 'data-scheduler-month-grid', 1],
		['agenda', 'data-scheduler-agenda', 3]
	])('writes the %s view', (view, attribute, count) => {
		const body = html({ view, timeZone: 'UTC', date: '2026-03-10' });
		expect(body).toContain(attribute);
		expect(countOf(body)).toBeGreaterThanOrEqual(count);
	});
});
