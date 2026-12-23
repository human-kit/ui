import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import GanttTest from './gantt-test.svelte';

const tasks = [
	{ id: 'a', title: 'Group' },
	{ id: 1, parentId: 'a', title: 'Design', start: '2026-03-09', end: '2026-03-11' },
	{ id: 2, title: 'Call', start: '2026-03-10T14:00:00Z', end: '2026-03-10T15:00:00Z' }
];

const html = (props: Record<string, unknown>) =>
	render(GanttTest, { props: { tasks, ...props } as never }).body;

const countOf = (body: string, attribute: string) => body.split(attribute).length - 1;

describe('Gantt on the server', () => {
	it('writes the rows, the bars and the time scale', () => {
		const body = html({ timeZone: 'America/Bogota' });
		expect(countOf(body, 'data-gantt-row=')).toBe(3);
		expect(countOf(body, 'data-task-id=')).toBe(3);
		expect(body).toMatch(/Call, Mar 10, 2026, 9:00\s–\s10:00\sAM/);
		expect(countOf(body, 'data-gantt-unit=')).toBeGreaterThan(20);
	});

	it('writes only the tasks of full days without a time zone', () => {
		const body = html({ timeZone: null });
		expect(countOf(body, 'data-gantt-row=')).toBe(3);
		expect(body).toContain('data-task-id="1"');
		expect(body).not.toContain('data-task-id="2"');
	});

	it('writes the sizes in CSS, thus your styles set them before the script runs', () => {
		const body = html({ chart: { style: '' } });
		expect(body).toContain('top:calc(var(--gantt-row-height,2.5rem) * 2)');
		expect(body).toContain('--gantt-header-height:calc(var(--gantt-unit-height,1.75rem) * 2)');
		expect(body).not.toMatch(/(?:top|height):[1-9]\d*px/);
	});

	it('writes no line for the current time', () => {
		expect(html({})).not.toContain('data-gantt-now');
	});
});
