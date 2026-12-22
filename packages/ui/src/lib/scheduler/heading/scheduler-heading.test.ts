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
		show({ view });
		await expect.poll(() => get('heading').textContent?.trim()).toMatch(text);
		expect(get('heading').getAttribute('aria-live')).toBe('polite');
	});

	it('uses the language of the page', async () => {
		show({ view: 'month', locale: 'es' });
		await expect.poll(() => get('heading').textContent?.trim()).toBe('marzo de 2026');
	});
});
