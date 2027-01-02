import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
describe('Scheduler.Heading', () => {
	it.each([
		['day', /^Wednesday, March 11, 2026$/],
		['week', /^Mar 9\s–\s15, 2026$/],
		['month', /^March 2026$/],
		['agenda', /^Mar 11\s–\sApr 9, 2026$/]
	])('names the dates of the %s view', async (view, text) => {
		await show({ view });
		await expect.poll(() => get('heading').textContent?.trim()).toMatch(text);
		expect(get('heading').getAttribute('aria-live')).toBe('polite');
	});

	// A view with no format keeps its own: the month has none here.
	it.each([
		['day', /^Wed, Mar 11$/],
		['week', /^Mar 9\s–\s15$/],
		['month', /^March 2026$/]
	])('writes the dates of the %s view in the format that the page gives', async (view, text) => {
		const format = {
			day: { weekday: 'short', month: 'short', day: 'numeric' },
			week: { month: 'short', day: 'numeric' }
		};
		await show({ view, heading: { format } });
		await expect.poll(() => get('heading').textContent?.trim()).toMatch(text);
	});

	it('uses the language of the page', async () => {
		await show({ view: 'month', locale: 'es' });
		await expect.poll(() => get('heading').textContent?.trim()).toBe('marzo de 2026');
	});
});
