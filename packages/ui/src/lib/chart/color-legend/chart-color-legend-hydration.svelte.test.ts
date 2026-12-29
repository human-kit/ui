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
		await expect.poll(() => page.querySelector('[data-plot]')!.getAttribute('width')).toBe('300');
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { server, hydrated: legend(page) };
}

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

	// The number of rows in a hexagon depends on the size of the plot, which the server cannot know.
	it('keeps its steps for the hexagons without a domain, and gets their numbers', async () => {
		const { server, hydrated } = await serverAndHydrated({ mark: 'Hexbin' });
		expect(server.texts).toEqual(['–', '–', '–', '–', '–']);
		expect(hydrated.texts).toHaveLength(5);
		// A step of whole numbers can have one number only.
		for (const text of hydrated.texts) expect(text).toMatch(/^\d+( – \d+)?$/);
		// The places of round limits come from the numbers, thus the colors can move a little.
		expect(hydrated.height).toBe(server.height);
	});
});
