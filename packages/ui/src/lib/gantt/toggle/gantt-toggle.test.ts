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
const toggle = (id: string | number) =>
	document.querySelector<HTMLElement>(`[data-gantt-row="${id}"] [data-gantt-label] [aria-hidden]`)!;

describe('Gantt.Toggle', () => {
	it('shows the state of a group, and only takes its place in the other rows', async () => {
		await show();
		expect(toggle('a').dataset.expanded).toBe('true');
		expect(getComputedStyle(toggle('a')).visibility).toBe('visible');
		expect(getComputedStyle(toggle(2)).visibility).toBe('hidden');
		expect(toggle(2).hasAttribute('data-gantt-toggle')).toBe(false);
	});

	it('is a target of 24 px for a finger', async () => {
		await show();
		const { width, height } = toggle('a').getBoundingClientRect();
		expect(width).toBeGreaterThanOrEqual(24);
		expect(height).toBeGreaterThanOrEqual(24);
	});
});
