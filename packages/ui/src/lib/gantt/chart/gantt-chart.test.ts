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

describe('Gantt.Chart', () => {
	it('is a tree grid with its headers and its rows', () => {
		show();
		const chart = get('chart');
		expect(chart.getAttribute('role')).toBe('treegrid');
		expect(chart.getAttribute('aria-label')).toBe('Timeline');
		expect(chart.getAttribute('aria-rowcount')).toBe('4');
		expect(chart.querySelectorAll('[role="columnheader"]')).toHaveLength(2);
		expect(chart.querySelectorAll('[role="rowheader"]')).toHaveLength(3);
		expect(chart.querySelectorAll('[role="gridcell"]')).toHaveLength(3);
	});

	it('takes the focus to scroll the time only when it has no rows', () => {
		show({ tasks: [] });
		expect(get('chart').tabIndex).toBe(0);
	});

	it('gives your classes to its elements', () => {
		show({ chart: { rowClass: 'my-row', labelClass: 'my-label', headerClass: 'my-header' } });
		expect(document.querySelectorAll('.my-row')).toHaveLength(3);
		expect(document.querySelectorAll('.my-label')).toHaveLength(3);
		expect(document.querySelectorAll('.my-header')).toHaveLength(1);
	});

	it('keeps the names and the time scale on the screen during a scroll', async () => {
		const many = Array.from({ length: 50 }, (_, id) => ({ id, title: 'x', start: '2026-03-02' }));
		show({ tasks: [...many, { id: 'late', title: 'Late', start: '2027-03-02' }] });
		const chart = get('chart');
		chart.scrollTo(2000, 400);
		await expect.poll(() => chart.scrollLeft).toBe(2000);
		const box = chart.getBoundingClientRect();
		const label = document.querySelector('[data-gantt-label]')!.getBoundingClientRect();
		const header = document.querySelector('[data-gantt-header]')!.getBoundingClientRect();
		expect(label.left).toBeCloseTo(box.left, 0);
		expect(header.top).toBeCloseTo(box.top, 0);
	});
});
