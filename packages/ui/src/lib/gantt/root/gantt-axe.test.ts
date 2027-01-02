import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { axeViolations } from '../../test-utils/axe.js';
import GanttTest from './gantt-test.svelte';

const tasks = [
	{ id: 'a', title: 'Group' },
	{ id: 1, parentId: 'a', title: 'Design', start: '2026-03-02', end: '2026-03-04', progress: 50 },
	{ id: 2, title: 'Launch', start: '2026-03-05', milestone: true }
];
const bookings = [
	{ id: 1, rowId: 'r', title: 'Board', start: '2026-03-02', end: '2026-03-04' },
	{ id: 2, rowId: 'r', title: 'Call', start: '2026-03-03', end: '2026-03-05' }
];

describe('Gantt with tasks has no axe violation', () => {
	it.each([
		['with a row for each task', { tasks, dependencies: [{ from: 1, to: 2 }] }],
		['with many tasks in one row', { tasks: bookings, rows: [{ id: 'r', title: 'Room' }] }]
	])('%s', async (_, props) => {
		await render(GanttTest, { props } as never);
		await expect.poll(() => document.querySelector('[data-gantt-bar]')).not.toBeNull();
		expect(await axeViolations()).toBe('');
	});
});
