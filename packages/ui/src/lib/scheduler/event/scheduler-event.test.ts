import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const event = { id: 1, title: 'Talk', start: '2026-03-11T09:00:00Z', end: '2026-03-11T10:00:00Z' };
const node = () => document.querySelector<HTMLElement>('[data-scheduler-event]')!;

describe('Scheduler.Event', () => {
	it('is a button with the title, the day and the time', async () => {
		await show({ events: [event] });
		await expect.poll(node).not.toBeNull();
		expect(node().getAttribute('role')).toBe('button');
		expect(node().getAttribute('aria-label')).toMatch(/^Talk, Wednesday, March 11, 9:00/);
		expect(node().textContent).toContain('Talk');
		const hint = document.getElementById(node().getAttribute('aria-describedby')!);
		expect(hint?.textContent).toMatch(/^Press Space to pick up/);
	});

	it('names an event without a title', async () => {
		await show({ events: [{ ...event, title: undefined }] });
		await expect.poll(node).not.toBeNull();
		expect(node().getAttribute('aria-label')).toMatch(/^No title, /);
	});

	it('has an edge to resize on each side, but not where the event goes on', async () => {
		await show({ events: [{ id: 1, start: '2026-03-01', end: '2026-03-11' }] });
		await expect.poll(node).not.toBeNull();
		await userEvent.hover(node());
		await expect.poll(() => node().querySelector('[data-scheduler-resize]')).not.toBeNull();
		const edges = node().querySelectorAll<HTMLElement>('[data-scheduler-resize]');
		expect(Array.from(edges, (edge) => edge.dataset.schedulerResize)).toEqual(['end']);
	});

	it('takes the classes of the root, with its own class', async () => {
		const classes = {
			event: 'my-event',
			eventTitle: 'my-title',
			eventTime: 'my-time',
			resizeHandle: 'edge'
		};
		const screen = await show({ events: [event], classes });
		await expect.poll(node).not.toBeNull();
		await userEvent.hover(node());
		await expect.poll(() => node().querySelectorAll('.edge')).toHaveLength(2);
		expect(node().className).toBe('my-event');
		expect(node().querySelector('.my-title')?.textContent).toBe('Talk');
		expect(node().querySelector('.my-time')?.textContent).toMatch(/^9:00/);
		expect(node().querySelectorAll('.edge')).toHaveLength(2);
		screen.unmount();
		await show({ events: [event], classes, custom: true });
		await expect.poll(node).not.toBeNull();
		expect(node().className).toBe('my-event custom');
	});
});

describe('Scheduler.Event: the time of an event over midnight', () => {
	const night = {
		id: 1,
		title: 'Night',
		start: '2026-03-11T22:00:00Z',
		end: '2026-03-12T06:00:00Z'
	};
	const clean = (text: string | null | undefined) => text?.replace(/\s+/g, ' ').trim();
	const texts = () =>
		Array.from(document.querySelectorAll('[data-scheduler-event-time]'), (time) =>
			clean(time.textContent)
		);
	const label = () => clean(node().getAttribute('aria-label'));

	it('tells the weekday of the side that is on a different day', async () => {
		await show({ view: 'agenda', events: [night] });
		await expect.poll(texts).toEqual(['10:00 PM – Thu 6:00 AM', 'Wed 10:00 PM – 6:00 AM']);
		expect(label()).toBe('Night, Wednesday, March 11, 10:00 PM – Thursday, March 12, 6:00 AM');
	});

	it.each(['week', 'day'])('has the same text in each part of the %s view', async (view) => {
		await show({ view, days: 2, date: '2026-03-11', events: [night] });
		await expect.poll(texts).toContain('10:00 PM – Thu 6:00 AM');
		if (view === 'week') expect(texts()).toContain('Wed 10:00 PM – 6:00 AM');
	});

	it.each([
		['es-CO', ['10:00 p. m. – jue, 6:00 a. m.', 'mié, 10:00 p. m. – 6:00 a. m.']],
		['de', ['22:00 – Do., 06:00', 'Mi., 22:00 – 06:00']],
		['ja', ['22:00 – 6:00 (木)', '22:00 (水) – 6:00']],
		['ar-EG', ['١٠:٠٠ م – الخميس ٦:٠٠ ص', 'الأربعاء ١٠:٠٠ م – ٦:٠٠ ص']]
	])('uses the clock and the words of %s', async (locale, expected) => {
		const dir = locale === 'ar-EG' ? 'rtl' : 'ltr';
		await show({ view: 'agenda', events: [night], locale, dir });
		await expect.poll(texts).toEqual(expected);
	});

	it('tells the two weekdays in the middle of some nights', async () => {
		await show({ view: 'agenda', events: [{ ...night, end: '2026-03-14T06:00:00Z' }] });
		await expect
			.poll(texts)
			.toEqual([
				'10:00 PM – Sat 6:00 AM',
				'Wed 10:00 PM – Sat 6:00 AM',
				'Wed 10:00 PM – Sat 6:00 AM',
				'Wed 10:00 PM – 6:00 AM'
			]);
	});

	it('tells the date when a weekday is not clear, and for a bar across days', async () => {
		const long = { ...night, end: '2026-03-18T06:00:00Z' };
		const screen = await show({ view: 'agenda', events: [long] });
		await expect.poll(() => texts()[0]).toBe('10:00 PM – Mar 18, 6:00 AM');
		screen.unmount();
		await show({ view: 'month', events: [{ ...night, end: '2026-03-14T06:00:00Z' }] });
		await expect.poll(() => texts()[0]).toBe('Mar 11, 10:00 PM – Mar 14, 6:00 AM');
	});

	it('gives no day to an event that ends at midnight', async () => {
		await show({ view: 'agenda', events: [{ ...night, end: '2026-03-12T00:00:00Z' }] });
		await expect.poll(texts).toEqual(['10:00 PM – 12:00 AM']);
		expect(label()).toBe('Night, Wednesday, March 11, 10:00 PM – 12:00 AM');
	});

	it.each([
		// The clock goes ahead on March 8, and back on November 1.
		['2026-03-07', '2026-03-08T03:00:00Z', '2026-03-08T10:00:00Z', 'Sun', 'Sat'],
		['2026-10-31', '2026-11-01T02:00:00Z', '2026-11-01T11:00:00Z', 'Sun', 'Sat']
	])('shows the clock on the wall in the night of %s', async (date, start, end, next, before) => {
		await show({
			view: 'agenda',
			date,
			timeZone: 'America/New_York',
			events: [{ ...night, start, end }]
		});
		await expect
			.poll(texts)
			.toEqual([`10:00 PM – ${next} 6:00 AM`, `${before} 10:00 PM – 6:00 AM`]);
	});
});
