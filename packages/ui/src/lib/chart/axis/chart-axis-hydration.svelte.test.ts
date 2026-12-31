import { flushSync, hydrate, mount, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import AxisTest from './axis-test.svelte';

const FIXTURE = 'src/lib/chart/axis/axis-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

// The first render of a run compiles the chart for the server, which is slow on a busy machine.
beforeAll(async () => {
	await commands.renderOnServer(FIXTURE, {});
}, 90_000);

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

const points = (page: HTMLElement) => [...page.querySelectorAll('[data-point]')];

describe('Chart with axes, hydrated', () => {
	it('keeps the points of the server, and puts them where a mount in the browser does', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, {});
		document.body.append(target);
		const page = target;
		const fromServer = points(page);
		expect(fromServer).toHaveLength(6);

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(AxisTest, { target: page, props: {} });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		// The same elements, at the places that the measures of the axes give.
		expect(points(page)).toEqual(fromServer);
		const hydrated = points(page).map((p) => `${p.getAttribute('cx')},${p.getAttribute('cy')}`);

		const other = document.createElement('div');
		document.body.append(other);
		const mounted = mount(AxisTest, { target: other, props: {} });
		flushSync();
		const fresh = points(other).map((p) => `${p.getAttribute('cx')},${p.getAttribute('cy')}`);
		unmount(mounted);
		other.remove();
		expect(hydrated).toEqual(fresh);
	});
});
