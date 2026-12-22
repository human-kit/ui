import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.TriggerNext', () => {
	it('stays in a shorter month', async () => {
		show({ view: 'month', date: '2026-01-31' });
		get('next').click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe('February 2026');
	});

	it('skips a hidden day in the day view', async () => {
		show({ view: 'day', date: '2026-03-13', hiddenWeekdays: ['sat', 'sun'] });
		get('next').click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe('Monday, March 16, 2026');
	});
});
