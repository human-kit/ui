import { flushSync, hydrate, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeAll, beforeEach, describe, expect, inject, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import '../../../../../../docs/src/lib/docs/chart-demos.css';

declare module 'vitest' {
	interface ProvidedContext {
		/** From `vitest.config.ts`: not empty to test all of the widths. */
		chartWidths: string;
	}
}

// All of the chart demos of the docs, thus each mark with its axes, its labels and its legend.
const DOCS = '../../../../../../docs/src/content/';
const demos = Object.entries(
	import.meta.glob<Component>('../../../../../../docs/src/content/chart*/demos/*.svelte', {
		eager: true,
		import: 'default'
	})
).map(([path, Demo]) => ({ name: path.slice(DOCS.length).replace('/demos/', '/'), path, Demo }));

// Most of the errors of the margins are in narrow boxes: 298 is the width of a chart on a phone of
// 390 px. `CHART_WIDTHS=all` tests each 10 px.
const WIDTHS = inject('chartWidths')
	? Array.from({ length: 67 }, (_, i) => 240 + 10 * i)
	: [240, 270, 298, 330, 360, 640, 900];

/** The HTML of each demo from a server, which draws the charts with a width of 320 px. */
const served = new Map<string, string>();
beforeAll(async () => {
	for (const { name, path } of demos) {
		served.set(name, await commands.renderOnServer(path.replace(/^(\.\.\/)+/, '../../')));
	}
}, 240_000);

// A web font that never arrives: the charts must be right before it, not only after the measure
// that comes with the font.
beforeEach(() => {
	vi.spyOn(document.fonts, 'ready', 'get').mockReturnValue(new Promise(() => {}));
});
afterEach(() => {
	vi.restoreAllMocks();
});

let page: HTMLElement | undefined;
let apps: ReturnType<typeof mount>[] = [];
afterEach(async () => {
	await Promise.all(apps.map((app) => unmount(app)));
	apps = [];
	page?.remove();
});

/** Starts each demo in a box of its own, and waits for the measures. */
async function start(width: number, how: 'hydrate' | 'mount') {
	const body = (page = document.createElement('div'));
	// The labels have the size that they have in the docs.
	body.style.fontFamily = 'Arial, sans-serif';
	const boxes = demos.map(({ name, Demo }) => {
		const box = document.createElement('div');
		box.style.width = `${width}px`;
		if (how === 'hydrate') box.innerHTML = served.get(name)!;
		body.append(box);
		return { name, box, Demo };
	});
	document.body.append(body);
	apps = boxes.map(({ box, Demo }) => (how === 'hydrate' ? hydrate : mount)(Demo, { target: box }));
	flushSync();
	for (let i = 0; i < 2; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
	return boxes;
}

const ends = (line: Element, along: 'x' | 'y') =>
	[1, 2].map((end) => Number(line.getAttribute(along + end)));

/** What is wrong in a chart: an empty list for a good one. */
function problems(svg: SVGSVGElement) {
	const out: string[] = [];
	const frame = svg.getBoundingClientRect();
	for (const line of svg.querySelectorAll('[data-axis-line]')) {
		const side = line.parentElement!.dataset.axis!;
		const horizontal = side === 'top' || side === 'bottom';
		const [from, to] = ends(line, horizontal ? 'x' : 'y');
		const size = horizontal ? frame.width : frame.height;
		// An x range goes from left to right. A y range goes up for numbers and down for categories.
		const length = horizontal ? to - from : Math.abs(to - from);
		if (!(length > size / 4)) out.push(`the ${side} axis goes from ${from} to ${to}`);
		if (Math.min(from, to) < 0 || Math.max(from, to) > size) out.push(`the ${side} axis is out`);
		// The margin is as large as the labels: an axis goes to the edge of the chart.
		const box = line.parentElement!.getBoundingClientRect();
		const space = {
			top: box.top - frame.top,
			right: frame.right - box.right,
			bottom: frame.bottom - box.bottom,
			left: box.left - frame.left
		}[side]!;
		if (space < -1 || space > 2) out.push(`the ${side} axis leaves ${space.toFixed(1)} px`);
	}
	for (const shape of svg.querySelectorAll('[data-mark] :is(path, rect, circle, line)')) {
		const box = shape.getBoundingClientRect();
		// A dot at the end of a range goes out of the plot by its radius.
		const gone = Math.max(frame.left - box.left, box.right - frame.right);
		if (gone > 8) out.push(`a ${shape.tagName} is out by ${Math.round(gone)} px`);
	}
	return [...new Set(out)].slice(0, 4);
}

const plots = (box: HTMLElement) => [...box.querySelectorAll<SVGSVGElement>('svg[data-plot]')];
const places = (svg: SVGSVGElement) =>
	[...svg.querySelectorAll('[data-axis-line]')].map((line) =>
		[...ends(line, 'x'), ...ends(line, 'y')].join()
	);

describe('the chart demos of the docs', () => {
	it('are all here', () => {
		expect(demos.length).toBeGreaterThan(20);
	});

	it.each(WIDTHS)(
		'keep their plot in a box of %i px, hydrated and mounted',
		async (width) => {
			const found: Record<string, string[]> = {};
			const layouts: Record<string, string[][]>[] = [];
			for (const how of ['hydrate', 'mount'] as const) {
				const layout: Record<string, string[][]> = {};
				for (const { name, box } of await start(width, how)) {
					layout[name] = plots(box).map(places);
					const wrong = plots(box).flatMap(problems);
					if (wrong.length) found[`${name}, ${how}`] = wrong;
				}
				layouts.push(layout);
				await Promise.all(apps.map((app) => unmount(app)));
				apps = [];
				page?.remove();
			}
			expect(found).toEqual({});
			// The markup of the server must not leave a trace in the margins.
			expect(layouts[0]).toEqual(layouts[1]);
			// Each width starts all of the demos two times: a busy machine needs more than the default time.
		},
		60_000
	);
});
