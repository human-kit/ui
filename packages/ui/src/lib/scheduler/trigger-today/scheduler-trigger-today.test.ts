import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('Scheduler.TriggerToday', () => {
	afterEach(() => vi.useRealTimers());

	it('goes to today in the time zone of the scheduler', async () => {
		vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-05-20T03:00:00Z') });
		await show({ view: 'day', timeZone: 'America/Bogota' });
		expect(get('today').dataset.current).toBeUndefined();
		get('today').click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe('Tuesday, May 19, 2026');
		expect(get('today').dataset.current).toBe('true');
	});

	it('runs the onclick of the consumer, which can prevent the move', async () => {
		const onclick = vi.fn((event: Event) => event.preventDefault());
		const { component } = (await show({ date: '2020-01-01', trigger: { onclick } })) as unknown as {
			component: { read: () => { date: string } };
		};
		get('today').click();
		expect(onclick).toHaveBeenCalledOnce();
		expect(component.read().date).toBe('2020-01-01');

		onclick.mockImplementation(() => {});
		get('today').click();
		expect(onclick).toHaveBeenCalledTimes(2);
		expect(component.read().date).not.toBe('2020-01-01');
	});
});
