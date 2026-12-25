import { flushSync, hydrate, mount, tick, unmount } from 'svelte';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import PointsTest, { rows } from './points-test.svelte';
import SeriesFallback from './series-fallback-test.svelte';

const FIXTURE = 'src/lib/chart/internal/points-test.svelte';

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

const points = () => [...target!.querySelectorAll('[data-point]')];

/** Puts the markup of the server in the page, and starts the component on it. */
async function start(props: Record<string, unknown>, edit = (html: string) => html) {
	target = document.createElement('div');
	target.innerHTML = edit(await commands.renderOnServer(FIXTURE, props));
	document.body.append(target);
	const before = { elements: points(), html: points().map((p) => p.outerHTML) };
	const warn = vi.spyOn(console, 'warn');
	const props$ = $state(props);
	try {
		app = hydrate(PointsTest, { target, props: props$ });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { ...before, props: props$ };
}

describe.each(['line', 'area', 'dot', 'bar', 'arc'] as const)('Chart: a %s, hydrated', (mark) => {
	it('keeps the points of the server as they are, and then updates them', async () => {
		const { elements, html, props } = await start({ mark, data: rows(0, 4, ['A']) });
		expect(elements).toHaveLength(4);
		expect(points()).toEqual(elements);
		expect(points().map((p) => p.outerHTML)).toEqual(html);

		props.data = rows(1, 5, ['A']);
		await tick();
		expect(points()).toHaveLength(4);
		expect(points().slice(0, 3)).toEqual(elements.slice(1));
		expect(points().map((p) => p.id)).toEqual([0, 1, 2, 3].map((i) => `chart-t-m0-0-${i}`));
	});
});

describe('Chart: an area of a server, with another element in the group of its series', () => {
	it('updates its own elements only', async () => {
		const { elements, props } = await start({ mark: 'area', data: rows(0, 4, ['A']) });
		const group = elements[0].parentElement!;
		const [area, line] = group.children;
		const other = document.createElementNS('http://www.w3.org/2000/svg', 'line');
		area.after(other);

		for (const data of [rows(1, 6, ['A']), rows(1, 4, ['A'])]) {
			props.data = data;
			await tick();
			expect([...group.children]).toEqual([area, other, line, ...points()]);
			expect(points()).toHaveLength(data.length);
			expect(points().slice(0, 3)).toEqual(elements.slice(1));
			expect(other.getAttributeNames()).toEqual([]);
		}
	});
});

describe('Chart: the id of a hydrated chart', () => {
	it('keeps the points of a server whose prefix looks like an id of the browser', async () => {
		// `idPrefix: 'c1'` in `render` gives the id "c1-s1" in the comments of the markup.
		const { elements, html } = await start({ mark: 'line' }, (markup) => {
			const prefixed = markup.replaceAll(/<!--\$s(\d+)-->/g, '<!--$c1-s$1-->');
			expect(prefixed).not.toBe(markup);
			return prefixed;
		});
		expect(points().map((p) => p.outerHTML)).toEqual(html);
		expect(points()).toEqual(elements);
	});
});

describe('Chart: a series in a bundle without the `browser` condition', () => {
	it('takes the elements of the server as they are', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(
			'src/lib/chart/internal/series-fallback-test.svelte'
		);
		document.body.append(target);
		const group = target.querySelector('g')!;
		const elements = [...group.children];
		expect(elements.map((e) => e.tagName)).toEqual(['path', 'circle', 'circle']);
		expect(elements[2].getAttribute('aria-label')).toBe('"1" < & >');
		expect(elements[2].hasAttribute('data-none')).toBe(false);

		const onattach = vi.fn();
		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(SeriesFallback, { target, props: { onattach } });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		expect(onattach).toHaveBeenCalledExactlyOnceWith(group);
		expect(target.querySelector('g')).toBe(group);
		expect([...group.children]).toEqual(elements);
	});

	it('starts without elements in the browser', () => {
		target = document.createElement('div');
		document.body.append(target);
		const onattach = vi.fn();
		app = mount(SeriesFallback, { target, props: { onattach } });
		flushSync();
		expect(onattach).toHaveBeenCalledOnce();
		expect(target.querySelector('g')!.children).toHaveLength(0);
	});
});
