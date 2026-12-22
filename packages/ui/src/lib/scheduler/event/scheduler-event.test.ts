import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SchedulerTest from '../root/scheduler-test.svelte';

const show = (props: Record<string, unknown> = {}) =>
	render(SchedulerTest, { props: { firstDayOfWeek: 'mon', ...props } } as never);
const event = { id: 1, title: 'Talk', start: '2026-03-11T09:00:00Z', end: '2026-03-11T10:00:00Z' };
const node = () => document.querySelector<HTMLElement>('[data-scheduler-event]')!;

describe('Scheduler.Event', () => {
	it('is a button with the title, the day and the time', async () => {
		show({ events: [event] });
		await expect.poll(node).not.toBeNull();
		expect(node().getAttribute('role')).toBe('button');
		expect(node().getAttribute('aria-label')).toMatch(/^Talk, Wednesday, March 11, 9:00/);
		expect(node().textContent).toContain('Talk');
		const hint = document.getElementById(node().getAttribute('aria-describedby')!);
		expect(hint?.textContent).toMatch(/^Press Space to pick up/);
	});

	it('names an event without a title', async () => {
		show({ events: [{ ...event, title: undefined }] });
		await expect.poll(node).not.toBeNull();
		expect(node().getAttribute('aria-label')).toMatch(/^No title, /);
	});

	it('has an edge to resize on each side, but not where the event goes on', async () => {
		show({ events: [{ id: 1, start: '2026-03-01', end: '2026-03-11' }] });
		await expect.poll(node).not.toBeNull();
		const edges = node().querySelectorAll<HTMLElement>('[data-scheduler-resize]');
		expect(Array.from(edges, (edge) => edge.dataset.schedulerResize)).toEqual(['end']);
	});

	it('takes the classes of the root, with its own class', async () => {
		const classes = {
			event: 'my-event',
			eventTitle: 'my-title',
			eventTime: 'my-time',
			resizeHandle: 'edge'
		};
		const screen = show({ events: [event], classes });
		await expect.poll(node).not.toBeNull();
		expect(node().className).toBe('my-event');
		expect(node().querySelector('.my-title')?.textContent).toBe('Talk');
		expect(node().querySelector('.my-time')?.textContent).toMatch(/^9:00/);
		expect(node().querySelectorAll('.edge')).toHaveLength(2);
		screen.unmount();
		show({ events: [event], classes, custom: true });
		await expect.poll(node).not.toBeNull();
		expect(node().className).toBe('my-event custom');
	});
});
