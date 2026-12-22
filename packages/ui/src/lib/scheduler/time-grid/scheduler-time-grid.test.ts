import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.TimeGrid', () => {
	it('opens at the scroll time', async () => {
		show({ grid: { scrollTime: '12:00' } });
		const grid = get('time-grid');
		const body = grid.querySelector<HTMLElement>('[data-scheduler-body]')!;
		await expect.poll(() => Math.round(grid.scrollTop)).toBe(Math.round(body.offsetHeight / 2));
	});

	it('hides the row of the full days', async () => {
		const events = [{ id: 1, start: '2026-03-10', end: '2026-03-10' }];
		show({ events, grid: { hideAllDay: true } });
		await expect.poll(() => document.querySelector('[data-scheduler-body]')).not.toBeNull();
		expect(document.querySelector('[data-scheduler-all-day-row]')).toBeNull();
		expect(document.querySelector('[data-scheduler-event]')).toBeNull();
	});

	it.each([
		['en-US', '9 AM'],
		['en-GB', '09:00']
	])('writes the hours of %s', async (locale, text) => {
		show({ locale, dayStart: '09:00', dayEnd: '10:00' });
		expect(document.querySelector('[data-scheduler-time-label]')?.textContent?.trim()).toBe(text);
	});

	it('takes the focus to scroll the hours only when nothing in it can', async () => {
		show();
		expect(get('time-grid').tabIndex).toBe(0);
	});

	it('leaves the tab stop to the events', async () => {
		show({ events: [{ id: 1, start: '2026-03-10', end: '2026-03-10' }] });
		await expect.poll(() => document.querySelector('[data-scheduler-event]')).not.toBeNull();
		expect(get('time-grid').hasAttribute('tabindex')).toBe(false);
	});

	it('gives your classes to its elements', () => {
		show({ grid: { columnClass: 'my-column', headerClass: 'my-header', slotClass: 'my-slot' } });
		expect(document.querySelectorAll('.my-column')).toHaveLength(7);
		expect(document.querySelectorAll('.my-header')).toHaveLength(1);
		expect(document.querySelectorAll('.my-slot')).toHaveLength(48);
	});
});
