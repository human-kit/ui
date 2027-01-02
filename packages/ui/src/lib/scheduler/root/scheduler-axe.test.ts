import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { axeViolations } from '../../test-utils/axe.js';
import SchedulerTest from './scheduler-test.svelte';

const events = [
	{ id: 1, title: 'Meeting', start: '2026-03-11T09:00:00Z', end: '2026-03-11T10:00:00Z' },
	{ id: 2, title: 'Call', start: '2026-03-11T09:30:00Z', end: '2026-03-11T10:30:00Z' },
	...[3, 4, 5, 6, 7].map((id) => ({
		id,
		title: `Trip ${id}`,
		start: '2026-03-10',
		end: '2026-03-12'
	}))
];

describe('Scheduler with events has no axe violation', () => {
	it.each(['day', 'week', 'month', 'agenda'])('in the %s view', async (view) => {
		await render(SchedulerTest, { props: { events, view, onCreate: () => {} } } as never);
		await expect.poll(() => document.querySelector('[data-scheduler-event]')).not.toBeNull();
		expect(await axeViolations()).toBe('');
	});
});
