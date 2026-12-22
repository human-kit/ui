import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GanttTest from '../root/gantt-test.svelte';

const tasks = [
	{ id: 'a', title: 'Group' },
	{ id: 1, parentId: 'a', title: 'Design', start: '2026-03-02', end: '2026-03-04', progress: 100 },
	{ id: 2, title: 'Launch', start: '2026-03-05', milestone: true }
];
const show = (props: Record<string, unknown> = {}) =>
	render(GanttTest, { props: { tasks, ...props } } as never);
const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('Gantt.TriggerZoomIn', () => {
	it('goes to the next nearer scale, and stops at the last one', async () => {
		show({ scale: 'day' });
		expect(get('zoom-in').textContent?.trim()).toBe('Zoom in');
		get('zoom-in').click();
		await expect.poll(() => get('root').dataset.scale).toBe('hour');
		await expect.poll(() => get('zoom-in').getAttribute('aria-disabled')).toBe('true');
	});

	it('has a name in the language of the page', () => {
		show({ locale: 'es' });
		expect(get('zoom-in').textContent?.trim()).toBe('Acercar');
	});
});
