import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.Agenda', () => {
	it('puts the full days first, and then the times in order', async () => {
		const at = (id: number, hour: string) => ({
			id,
			start: `2026-03-11T${hour}:00:00Z`,
			end: `2026-03-11T${hour}:30:00Z`
		});
		const events = [at(1, '15'), at(2, '09'), { id: 3, start: '2026-03-11', end: '2026-03-11' }];
		await show({ view: 'agenda', events });
		const ids = () =>
			Array.from(
				document.querySelectorAll<HTMLElement>('[data-scheduler-event]'),
				(event) => event.dataset.eventId
			);
		await expect.poll(ids).toEqual(['3', '2', '1']);
	});

	it('shows only its number of days', async () => {
		const events = [{ id: 1, start: '2026-03-20', end: '2026-03-20' }];
		await show({ view: 'agenda', events, agendaDays: 5 });
		await expect.poll(() => get('agenda').textContent?.trim()).toBe('No events');
	});

	it('gives your classes to its elements', async () => {
		const events = [{ id: 1, start: '2026-03-12', end: '2026-03-13' }];
		await show({
			view: 'agenda',
			events,
			classes: { agendaDay: 'my-day', agendaHeader: 'my-header' }
		});
		await expect.poll(() => document.querySelectorAll('.my-day').length).toBe(2);
		expect(document.querySelectorAll('.my-day > .my-header')).toHaveLength(2);
	});
});
