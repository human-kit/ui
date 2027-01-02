import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.TriggerNext', () => {
	it('stays in a shorter month', async () => {
		await show({ view: 'month', date: '2026-01-31' });
		get('next').click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe('February 2026');
	});

	it('skips a hidden day in the day view', async () => {
		await show({ view: 'day', date: '2026-03-13', hiddenWeekdays: ['sat', 'sun'] });
		get('next').click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe('Monday, March 16, 2026');
	});

	it('runs the onclick of the consumer, which can prevent the move', async () => {
		const onclick = vi.fn((event: Event) => event.preventDefault());
		const { component } = (await show({ trigger: { onclick } })) as unknown as {
			component: { read: () => { date: string } };
		};
		get('next').click();
		expect(onclick).toHaveBeenCalledOnce();
		expect(component.read().date).toBe('2026-03-11');

		onclick.mockImplementation(() => {});
		get('next').click();
		expect(onclick).toHaveBeenCalledTimes(2);
		expect(component.read().date).toBe('2026-03-18');
	});
});
