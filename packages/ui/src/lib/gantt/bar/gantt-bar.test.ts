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

const bar = (id: string | number) => document.querySelector<HTMLElement>(`[data-task-id="${id}"]`)!;

describe('Gantt.Bar', () => {
	it('is a button with the title, the dates and the progress', () => {
		show();
		expect(bar(1).getAttribute('role')).toBe('button');
		expect(bar(1).getAttribute('aria-label')).toMatch(/^Design, Mar 2\s–\s4, 2026, 100%$/);
		expect(bar(1).dataset.complete).toBe('true');
		const hint = document.getElementById(bar(1).getAttribute('aria-describedby')!);
		expect(hint?.textContent).toMatch(/^Press Space to pick up the task/);
	});

	it('tells that a task is a milestone, and has no edge to resize it', () => {
		show();
		expect(bar(2).getAttribute('aria-label')).toBe('Launch, milestone, Mar 5, 2026');
		expect(bar(2).querySelector('[data-gantt-resize]')).toBeNull();
		expect(bar(1).querySelectorAll('[data-gantt-resize]')).toHaveLength(2);
	});

	it('gives no way to move a group', () => {
		show();
		expect(bar('a').dataset.summary).toBe('true');
		expect(bar('a').dataset.editable).toBeUndefined();
	});

	it('takes the class of the root and its own', () => {
		show({ classes: { bar: 'from-root' }, custom: true });
		expect(bar(1).className).toBe('from-root custom');
	});
});
