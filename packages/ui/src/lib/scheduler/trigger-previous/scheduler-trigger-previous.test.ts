import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.TriggerPrevious', () => {
	it.each([
		['day', 'Tuesday, March 10, 2026'],
		['month', 'February 2026']
	])('goes one page back in the %s view', async (view, text) => {
		await show({ view });
		get('previous').click();
		await expect.poll(() => get('heading').textContent?.trim()).toBe(text);
	});

	it('has a name in the language of the page', async () => {
		await show({ locale: 'es' });
		expect(get('previous').getAttribute('aria-label')).toBe('Anterior');
	});

	it('runs the onclick of the consumer, which can prevent the move', async () => {
		const onclick = vi.fn((event: Event) => event.preventDefault());
		const { component } = (await show({ trigger: { onclick } })) as unknown as {
			component: { read: () => { date: string } };
		};
		get('previous').click();
		expect(onclick).toHaveBeenCalledOnce();
		expect(component.read().date).toBe('2026-03-11');

		onclick.mockImplementation(() => {});
		get('previous').click();
		expect(onclick).toHaveBeenCalledTimes(2);
		expect(component.read().date).toBe('2026-03-04');
	});
});
