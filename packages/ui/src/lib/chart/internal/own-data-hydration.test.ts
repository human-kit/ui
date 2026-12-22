import { hydrate, mount, tick, unmount } from 'svelte';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';
import OwnDataTest from './own-data-test.svelte';

const FIXTURE = 'src/lib/chart/internal/own-data-test.svelte';
const data = [
	{ s: 'a', k: 'x', v: 1 },
	{ s: 'b', k: 'y', v: 2 },
	{ s: 'a', k: 'z', v: 3 }
];

// The first render of a run compiles the chart for the server, which is slow on a busy machine.
beforeAll(async () => {
	await commands.renderOnServer(FIXTURE, { mark: 'Bar', data });
}, 90_000);

/** The attributes of the drawing, and then the page is clean again. */
async function drawing(start: (target: HTMLElement) => ReturnType<typeof mount>) {
	const target = document.createElement('div');
	document.body.append(target);
	const app = start(target);
	for (let i = 0; i < 4; i++) await tick();
	await new Promise((resolve) => requestAnimationFrame(resolve));
	const out = [...target.querySelectorAll('[data-mark] :is(path, rect, circle, text)')].map(
		(element) => ({
			text: element.textContent,
			...Object.fromEntries([...element.attributes].map(({ name, value }) => [name, value]))
		})
	);
	unmount(app);
	target.remove();
	return out;
}

// The server leaves out the shapes without a place, and the browser must draw all of them.
describe('Chart: a mark with its own rows after an axis, hydrated', () => {
	it.each([
		{ mark: 'Bar', labels: true },
		{ mark: 'Bar', radius: 3, labels: true },
		{ mark: 'Bar', horizontal: true, labels: true },
		{ mark: 'Line' },
		{ mark: 'Area' },
		{ mark: 'Dot' }
	] as const)('is the same as in a browser alone: %j', async (options) => {
		const props = { ...options, data };
		const html = await commands.renderOnServer(FIXTURE, props);
		const warn = vi.spyOn(console, 'warn');
		const hydrated = await drawing((target) => {
			target.innerHTML = html;
			return hydrate(OwnDataTest, { target, props });
		});
		expect(warn).not.toHaveBeenCalled();
		warn.mockRestore();

		expect(hydrated).toEqual(await drawing((target) => mount(OwnDataTest, { target, props })));
		expect(hydrated.filter((shape) => 'data-point' in shape)).toHaveLength(3);
	});
});
