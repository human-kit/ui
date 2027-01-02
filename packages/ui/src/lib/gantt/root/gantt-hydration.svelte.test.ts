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

/** The place of the rows, the bars and the lines, from the top of the chart. */
function placesOf(page: HTMLElement) {
	const { top } = page.querySelector('[data-gantt-body]')!.getBoundingClientRect();
	const parts = '[data-gantt-row],[data-gantt-bar],[data-gantt-links],[data-gantt-link]';
	return Array.from(page.querySelectorAll(parts), (part) => {
		const box = part.getBoundingClientRect();
		return [Math.round(box.top - top), Math.round(box.height)];
	});
}

async function start(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const before = page.querySelector('[data-task-id="1"]');
	const places = placesOf(page);
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(GanttTest, { target: page, props: props as never });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { page, before, places };
}

describe('Gantt, hydrated', () => {
	it('keeps the bars of the server', async () => {
		const { page, before } = await start({ tasks, timeZone: 'America/Bogota' });
		expect(before).not.toBeNull();
		expect(page.querySelector('[data-task-id="1"]')).toBe(before);
	});

	it('moves nothing when the sizes come from CSS', async () => {
		const days = [1, 2, 3].map((id) => ({
			id,
			start: `2026-03-0${id}`,
			end: `2026-03-0${id + 1}`
		}));
		const { page, places } = await start({
			tasks: [...days, { id: 4, start: '2026-03-06', milestone: true }],
			dependencies: [{ from: 1, to: 3 }],
			timeZone: 'UTC',
			chart: { style: 'height:400px;--gantt-row-height:55px;--gantt-bar-height:15px' }
		});
		expect(places).toHaveLength(10);
		expect(places[0]).toEqual([0, 55]);
		expect(places[1]).toEqual([20, 15]);
		await new Promise((resolve) => setTimeout(resolve, 80));
		const after = placesOf(page);
		expect(after.slice(0, -1)).toEqual(places.slice(0, -1));
		// The server stretches the lines to your height of a row, and the arrow with them.
		const [server, client] = [places.at(-1)!, after.at(-1)!];
		// The top of a stretched arrow can fall on a half pixel, and a browser then rounds it either way.
		expect(Math.abs(client[0] - server[0])).toBeLessThanOrEqual(1);
		expect(Math.abs(client[1] - server[1])).toBeLessThan(4);
	});

	it('shows a task with a time when the page gave no zone', async () => {
		const { page } = await start({ tasks, timeZone: null });
		await expect.poll(() => page.querySelector('[data-task-id="2"]')).not.toBeNull();
	});
});
