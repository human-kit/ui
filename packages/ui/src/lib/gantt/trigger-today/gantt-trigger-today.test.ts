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

describe('Gantt.TriggerToday', () => {
	it('brings the line of the current time to the middle', async () => {
		show();
		get('today').click();
		const offset = () => {
			const line = document.querySelector('[data-gantt-now]')?.getBoundingClientRect();
			const box = get('chart').getBoundingClientRect();
			// The names take 200 pixels.
			return line ? Math.abs(line.left - (box.left + 200 + (box.width - 200) / 2)) : Infinity;
		};
		await expect.poll(offset).toBeLessThan(20);
	});
});
