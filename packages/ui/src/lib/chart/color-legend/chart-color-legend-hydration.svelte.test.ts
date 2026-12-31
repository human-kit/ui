import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import ColorLegendTest from './color-legend-test.svelte';

const FIXTURE = 'src/lib/chart/color-legend/color-legend-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) void unmount(app);
	target?.remove();
	app = null;
	target = null;
});

/** What a person sees of the legend. */
function legend(page: HTMLElement) {
	const list = page.querySelector<HTMLElement>('[data-color-legend]');
	const items = [...(list?.querySelectorAll('[data-legend-item]') ?? [])];
	return {
		height: list?.getBoundingClientRect().height,
		texts: items.map((item) => item.textContent!.trim()),
		// The place of each item in the color scale, without the error of a floating point number.
		colors: items.map((item) =>
			Number(getComputedStyle(item).getPropertyValue('--value')).toFixed(6)
		)
	};
}

async function serverAndHydrated(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const server = legend(page);

	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(ColorLegendTest, { target: page, props: props as never });
		flushSync();
		// The chart draws again at the width of its container.
		await expect
			.poll(() => page.querySelector('[data-plot]')!.getAttribute('width'))
			.toBe(String(props.width ?? 300));
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { server, hydrated: legend(page) };
}

/** The label of a step: one number, or the two ends of the step. */
const STEP = /^\d+( – \d+)?$/;
/** The largest number of a legend. */
const largest = (texts: string[]) =>
	Math.max(...texts.flatMap((text) => text.split(' – ').map(Number)));

describe('Chart.ColorLegend, hydrated', () => {
	it.each([
		['the cells', { mark: 'Cell' }],
		['the regions of a map', { mark: 'Geo' }],
		['the regions of a density', { mark: 'Contour' }],
		['the hexagons with a domain', { mark: 'Hexbin', domain: [0, 20] }]
	])('is the same as on the server for %s', async (_, props) => {
		const { server, hydrated } = await serverAndHydrated(props);
		expect(server.texts.length).toBeGreaterThan(1);
		expect(hydrated).toEqual(server);
	});

	// The number of rows in a hexagon depends on the size of the plot. The server draws a chart of
	// 320 px, thus its numbers are near those of the browser.
	it.each([
		['after the plot', false],
		['before the plot', true]
	])('has the numbers of the hexagons on the server, %s', async (_, first) => {
		const { server, hydrated } = await serverAndHydrated({ mark: 'Hexbin', first });
		expect(server.texts).toHaveLength(5);
		expect(hydrated.texts).toHaveLength(5);
		for (const text of [...server.texts, ...hydrated.texts]) expect(text).toMatch(STEP);
		expect(largest(server.texts) / largest(hydrated.texts)).toBeGreaterThan(0.7);
		expect(largest(server.texts) / largest(hydrated.texts)).toBeLessThan(1.4);
		expect(hydrated.height).toBe(server.height);
	});

	// A legend before its mark has the steps from the second render of the server.
	it.each([
		['the cells', { mark: 'Cell' }],
		['the regions of a map', { mark: 'Geo' }],
		['the regions of a density', { mark: 'Contour' }],
		['the hexagons with a domain', { mark: 'Hexbin', domain: [0, 20] }],
		['a map without axes', { mark: 'Geo', bare: true }],
		['a density without axes', { mark: 'Contour', bare: true }],
		['cells without axes', { mark: 'Cell', bare: true }]
	])('is on the server before the plot too, for %s', async (_, props) => {
		const after = await serverAndHydrated(props);
		await unmount(app!);
		app = null;
		target!.remove();
		const before = await serverAndHydrated({ ...props, first: true });
		expect(before.server.texts).toEqual(after.server.texts);
		expect(before.hydrated).toEqual(before.server);
	});
});
