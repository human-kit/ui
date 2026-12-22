import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import GanttTest from './gantt-test.svelte';

const FIXTURE = 'src/lib/gantt/root/gantt-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

const tasks = [
	{ id: 1, title: 'Design', start: '2026-03-09', end: '2026-03-11' },
	{ id: 2, title: 'Call', start: '2026-03-10T14:00:00Z', end: '2026-03-10T15:00:00Z' }
];

async function start(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const before = page.querySelector('[data-task-id="1"]');
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(GanttTest, { target: page, props: props as never });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { page, before };
}

describe('Gantt, hydrated', () => {
	it('keeps the bars of the server', async () => {
		const { page, before } = await start({ tasks, timeZone: 'America/Bogota' });
		expect(before).not.toBeNull();
		expect(page.querySelector('[data-task-id="1"]')).toBe(before);
	});

	it('shows a task with a time when the page gave no zone', async () => {
		const { page } = await start({ tasks, timeZone: null });
		await expect.poll(() => page.querySelector('[data-task-id="2"]')).not.toBeNull();
	});
});
