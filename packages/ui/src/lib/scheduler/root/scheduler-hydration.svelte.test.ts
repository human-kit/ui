import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import SchedulerTest from './scheduler-test.svelte';

const FIXTURE = 'src/lib/scheduler/root/scheduler-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

const events = [
	{ id: 1, title: 'Meeting', start: '2026-03-09T09:00:00Z', end: '2026-03-09T10:00:00Z' }
];

async function start(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const before = page.querySelector('[data-event-id="1"]');
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(SchedulerTest, { target: page, props: props as never });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { page, before };
}

describe('Scheduler, hydrated', () => {
	it.each(['week', 'month'])('keeps the events of the server in the %s view', async (view) => {
		const { page, before } = await start({ events, view, timeZone: 'America/Bogota' });
		expect(before).not.toBeNull();
		expect(page.querySelector('[data-event-id="1"]')).toBe(before);
		expect(
			page.querySelectorAll(
				'[tabindex="0"][data-scheduler-event],[tabindex="0"][data-scheduler-day]'
			)
		).toHaveLength(1);
	});

	it('shows the events in the zone of the browser when the page gave none', async () => {
		const { page, before } = await start({ events, timeZone: null });
		expect(before).toBeNull();
		await expect.poll(() => page.querySelector('[data-event-id="1"]')).not.toBeNull();
	});
});
