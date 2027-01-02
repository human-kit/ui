import { describe, expect, it, vi } from 'vitest';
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

describe('Gantt.TriggerZoomOut', () => {
	it('goes to the next farther scale, and stops at the last one', async () => {
		await show({ scale: 'quarter' });
		expect(get('zoom-out').textContent?.trim()).toBe('Zoom out');
		get('zoom-out').click();
		await expect.poll(() => get('root').dataset.scale).toBe('year');
		await expect.poll(() => get('zoom-out').getAttribute('aria-disabled')).toBe('true');
	});

	it('has a name in the language of the page', async () => {
		await show({ locale: 'es' });
		expect(get('zoom-out').textContent?.trim()).toBe('Alejar');
	});

	it('runs the onclick of the consumer, which can prevent the zoom', async () => {
		const onclick = vi.fn((event: Event) => event.preventDefault());
		await show({ scale: 'day', trigger: { onclick } });
		get('zoom-out').click();
		expect(onclick).toHaveBeenCalledOnce();
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(get('root').dataset.scale).toBe('day');

		onclick.mockImplementation(() => {});
		get('zoom-out').click();
		expect(onclick).toHaveBeenCalledTimes(2);
		await expect.poll(() => get('root').dataset.scale).toBe('week');
	});
});
