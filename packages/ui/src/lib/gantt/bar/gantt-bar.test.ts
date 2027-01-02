import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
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
	it('is a button with the title, the dates and the progress', async () => {
		await show();
		expect(bar(1).getAttribute('role')).toBe('button');
		expect(bar(1).getAttribute('aria-label')).toMatch(/^Design, Mar 2\s–\s4, 2026, 100%$/);
		expect(bar(1).dataset.complete).toBe('true');
		const hint = document.getElementById(bar(1).getAttribute('aria-describedby')!);
		expect(hint?.textContent).toMatch(/^Press Space to pick up the task/);
	});

	it('tells that a task is a milestone, and has no edge to resize it', async () => {
		await show();
		await expect.poll(() => bar(1).getBoundingClientRect().width).toBeGreaterThan(0);
		// A new page under a pointer that did not move gets no pointerover: the pointer goes away first.
		await userEvent.unhover(bar(1));
		await userEvent.hover(bar(1));
		await expect.poll(() => bar(1).querySelectorAll('[data-gantt-resize]')).toHaveLength(2);
		await userEvent.hover(bar(2));
		expect(bar(2).getAttribute('aria-label')).toBe('Launch, milestone, Mar 5, 2026');
		expect(bar(2).querySelector('[data-gantt-resize]')).toBeNull();
		// The edges follow the pointer: the bar that it left has none.
		expect(bar(1).querySelector('[data-gantt-resize]')).toBeNull();
	});

	it('gives no way to move a group', async () => {
		await show();
		expect(bar('a').dataset.summary).toBe('true');
		expect(bar('a').dataset.editable).toBeUndefined();
	});

	it('keeps its title in view, and a class can put the title at another place', async () => {
		const sheet = document.createElement('style');
		sheet.textContent =
			'.beside { --gantt-bar-title-position: absolute; --gantt-bar-title-inset: 100%; }';
		document.head.append(sheet);
		const title = () => bar(1).querySelector<HTMLElement>('[data-gantt-bar-title]')!;

		const screen = await show();
		await expect.poll(() => bar(1).getBoundingClientRect().width).toBeGreaterThan(0);
		expect(getComputedStyle(title()).position).toBe('sticky');
		expect(getComputedStyle(title()).insetInlineStart).not.toBe('auto');
		screen.unmount();

		await show({ classes: { barTitle: 'beside' } });
		await expect.poll(() => bar(1).getBoundingClientRect().width).toBeGreaterThan(0);
		expect(getComputedStyle(title()).position).toBe('absolute');
		expect(title().getBoundingClientRect().left).toBeCloseTo(
			bar(1).getBoundingClientRect().right,
			0
		);
		sheet.remove();
	});

	it('takes the class of the root and its own', async () => {
		await show({ classes: { bar: 'from-root' }, custom: true });
		expect(bar(1).className).toBe('from-root custom');
	});
});
