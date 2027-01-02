import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.MonthGrid', () => {
	it('is a grid with its rows, headers and cells', async () => {
		await show({ view: 'month', date: '2026-02-10' });
		expect(get('month-grid').getAttribute('role')).toBe('grid');
		expect(document.querySelectorAll('[role="columnheader"]')).toHaveLength(7);
		// February 2026 starts on a Sunday, thus it takes five weeks from Monday.
		expect(document.querySelectorAll('[role="row"]')).toHaveLength(6);
		expect(document.querySelectorAll('[role="gridcell"]')).toHaveLength(35);
	});

	it('leaves the hidden days out', async () => {
		await show({ view: 'month', hiddenWeekdays: ['sat', 'sun'] });
		expect(document.querySelectorAll('[role="columnheader"]')).toHaveLength(5);
		expect(document.querySelector('[data-scheduler-day="2026-03-14"]')).toBeNull();
	});

	it('opens a day from its number', async () => {
		await show({ view: 'month' });
		document.querySelector<HTMLElement>('[data-scheduler-day-label="2026-03-20"]')!.click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe('Friday, March 20, 2026');
	});

	it('gives your classes to its elements', async () => {
		const keys = ['weekdays', 'weekday', 'week', 'day', 'dayLabel'];
		const classes = Object.fromEntries(keys.map((key) => [key, `my-${key}`]));
		await show({ view: 'month', date: '2026-02-10', classes });
		const counts = keys.map((key) => document.querySelectorAll(`.my-${key}`).length);
		expect(counts).toEqual([1, 7, 5, 35, 35]);
	});
});
