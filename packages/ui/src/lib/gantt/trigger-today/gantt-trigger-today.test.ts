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

const offset = () => {
	const line = document.querySelector('[data-gantt-now]')?.getBoundingClientRect();
	const box = get('chart').getBoundingClientRect();
	// The names take 200 pixels.
	return line ? Math.abs(line.left - (box.left + 200 + (box.width - 200) / 2)) : Infinity;
};

describe('Gantt.TriggerToday', () => {
	it('brings the line of the current time to the middle', async () => {
		await show();
		get('today').click();
		await expect.poll(offset).toBeLessThan(20);
	});

	it('runs the onclick of the consumer, which can prevent the move', async () => {
		const onclick = vi.fn((event: Event) => event.preventDefault());
		await show({ trigger: { onclick } });
		get('today').click();
		expect(onclick).toHaveBeenCalledOnce();
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(offset()).toBeGreaterThan(20);

		onclick.mockImplementation(() => {});
		get('today').click();
		expect(onclick).toHaveBeenCalledTimes(2);
		await expect.poll(offset).toBeLessThan(20);
	});
});
