import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { commands } from 'vitest/browser';

import ServerShapeTest from './server-shape-test.svelte';

const FIXTURE = 'src/lib/chart/root/server-shape-test.svelte';

const served = new Map<boolean, string>();
let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

// The first render of a run compiles the chart for the server, which is slow on a busy machine.
beforeAll(async () => {
	for (const round of [false, true])
		served.set(round, await commands.renderOnServer(FIXTURE, { round }));
}, 90_000);

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

/** The box of each shape in the plot, before the chart hydrates and after its first measure. */
async function boxes(width: number, round: boolean) {
	target = document.createElement('div');
	target.style.cssText = `width: ${width}px`;
	target.innerHTML = served.get(round)!;
	document.body.append(target);
	const plot = target.querySelector<SVGSVGElement>('[data-plot]')!;
	const read = () =>
		[...plot.querySelectorAll('[data-point], line')].map((el) => el.getBoundingClientRect());
	const before = read();
	app = hydrate(ServerShapeTest, { target, props: { round } });
	flushSync();
	await expect.poll(() => plot.getAttribute('width')).not.toBe('100%');
	flushSync();
	return { plot, before, after: read() };
}

describe('The shape of a chart from a server', () => {
	it.each([320, 572, 800, 1200])('keeps its place in a box of %i px', async (width) => {
		const { plot, before, after } = await boxes(width, false);
		expect(before.length).toBeGreaterThan(4);
		expect(after).toHaveLength(before.length);
		const moves = before.map((box, i) =>
			Math.max(Math.abs(box.left - after[i].left), Math.abs(box.right - after[i].right))
		);
		// The space for the labels scales with the width: the rest is that space, and a dot.
		expect(Math.max(...moves)).toBeLessThan(width === 1200 ? 30 : 16);
		// The browser knows the width, thus the size of the consumer decides from here.
		expect(plot.hasAttribute('preserveAspectRatio')).toBe(false);
	});

	it.each([320, 800])('keeps a circle round in a box of %i px', async (width) => {
		const { before } = await boxes(width, true);
		const slices = before.slice(0, 2);
		const left = Math.min(...slices.map((box) => box.left));
		const right = Math.max(...slices.map((box) => box.right));
		const top = Math.min(...slices.map((box) => box.top));
		const bottom = Math.max(...slices.map((box) => box.bottom));
		expect((right - left) / (bottom - top)).toBeCloseTo(1, 1);
	});
});
