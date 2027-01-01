import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { broken, names, points, shapes, table, texts, hydration } from '../../test-utils/chart.js';
import MarksTest, { MARKS } from './marks-test.svelte';

const chart = (mark: string) => document.querySelector<HTMLElement>(`[data-chart="${mark}"]`)!;
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
/** The box around all of the points of a chart, from the corner of its SVG. */
function bounds(root: HTMLElement) {
	const svg = root.querySelector('svg')!.getBoundingClientRect();
	const boxes = points(root).map((point) => point.getBoundingClientRect());
	return {
		left: Math.min(...boxes.map((b) => b.left)) - svg.left,
		right: Math.max(...boxes.map((b) => b.right)) - svg.left,
		top: Math.min(...boxes.map((b) => b.top)) - svg.top,
		bottom: Math.max(...boxes.map((b) => b.bottom)) - svg.top
	};
}

describe.each(MARKS)('the %s mark', (mark) => {
	it('has the same geometry, names and labels in a page from right to left', async () => {
		/** The place of each text in the SVG: a text anchor follows the direction of the page. */
		const labels = () => {
			const left = chart(mark).querySelector('svg')!.getBoundingClientRect().left;
			return [...chart(mark).querySelectorAll('svg text')].map((text) =>
				Math.round(text.getBoundingClientRect().left - left)
			);
		};
		const ltr = await render(MarksTest, { marks: [mark], width: 400 });
		await frame();
		const before = [shapes(), names(), table(), labels()];
		ltr.unmount();
		await render(MarksTest, { marks: [mark], width: 400, dir: 'rtl' });
		await frame();
		expect([shapes(), names(), table(), labels()]).toEqual(before);
	});

	it('follows the width of its container, and stays in the plot', async () => {
		const markup = () => chart(mark).querySelector('svg')!.innerHTML;
		const screen = await render(MarksTest, { marks: [mark], width: 400, labels: false });
		await expect.poll(() => chart(mark).querySelector('svg')!.getAttribute('width')).toBe('400');
		const before = markup();
		const labels = names();
		await screen.rerender({ width: 120 });
		await expect.poll(() => chart(mark).querySelector('svg')!.getAttribute('width')).toBe('120');
		await tick();
		expect(markup()).not.toEqual(before);
		// The hexagons and the grid of the contours have a size in pixels, thus a different width gives
		// different groups of rows.
		if (mark !== 'hexbin' && mark !== 'contour') expect(names()).toEqual(labels);
		expect(broken()).toEqual([]);
		const box = bounds(chart(mark));
		// The hit area of a point can go one pixel out of the plot, but not out of the margin.
		expect(box.left).toBeGreaterThanOrEqual(0);
		expect(box.right).toBeLessThanOrEqual(120);
		expect(box.top).toBeGreaterThanOrEqual(0);
		expect(box.bottom).toBeLessThanOrEqual(200);
		// The same width again gives the same geometry: nothing stays from the step between.
		await screen.rerender({ width: 400 });
		await expect.poll(() => markup()).toEqual(before);
	});
});

describe('a reversed domain', () => {
	it.each([
		'span',
		'interval',
		'candlestick',
		'box',
		'violin',
		'bubble',
		'lollipop',
		'stream',
		'beeswarm'
	] as const)('mirrors the geometry of the %s mark', async (mark) => {
		const first = await render(MarksTest, { marks: [mark], width: 400 });
		await frame();
		const before = points().map((p) => p.getBoundingClientRect());
		const top = chart(mark).querySelector('svg')!.getBoundingClientRect().top;
		first.unmount();
		await render(MarksTest, { marks: [mark], width: 400, reversed: true });
		await frame();
		expect(broken()).toEqual([]);
		const svg = chart(mark).querySelector('svg')!.getBoundingClientRect();
		points().forEach((p, i) => {
			const box = p.getBoundingClientRect();
			// The plot has a margin of 10 at the top and the bottom of 200 pixels.
			expect(box.top - svg.top).toBeCloseTo(200 - (before[i].bottom - top), 0);
			expect(box.height).toBeCloseTo(before[i].height, 0);
		});
	});
});

describe('a mark that has the rows, after an axis', () => {
	// The scale of the server does not have the categories of the mark, thus some shapes wait.
	it.each(MARKS)('draws all of the shapes of the %s mark at hydration', async (mark) => {
		const result = await hydration('/src/lib/chart/composition/marks-test.svelte', MarksTest, {
			marks: [mark],
			width: 400,
			own: true
		});
		expect(result.server).not.toMatch(/="[^"]*NaN/);
		expect(result.warnings.filter((text) => /hydrat/i.test(text))).toEqual([]);
		expect(result.difference).toBe('');
	});
});

describe('all of the marks on one page', () => {
	it('have different ids, and one tab stop for each chart', async () => {
		await render(MarksTest, { width: 400 });
		const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const mark of MARKS) {
			expect(
				points(chart(mark)).filter((p) => p.getAttribute('tabindex') === '0'),
				mark
			).toHaveLength(1);
		}
		for (const mark of MARKS) {
			await userEvent.keyboard('{Tab}');
			expect(chart(mark).contains(document.activeElement), mark).toBe(true);
			await userEvent.keyboard('{ArrowRight}{ArrowDown}{End}{Home}');
			expect(chart(mark).contains(document.activeElement), mark).toBe(true);
			// The pointer can be on a different chart, and that chart then has its own tooltip.
			expect(chart(mark).querySelectorAll('[data-tooltip-key]'), mark).toHaveLength(1);
		}
	});
});

describe('a series that the user hides', () => {
	it.each([
		'span',
		'interval',
		'box',
		'bubble',
		'radar',
		'lollipop',
		'polar-area',
		'stream',
		'mosaic',
		'beeswarm'
	] as const)('leaves the points, the legend and the table of the %s mark', async (mark) => {
		const screen = await render(MarksTest, { marks: [mark], width: 400 });
		const before = points().length;
		expect(texts('[data-legend-item]')).toEqual(['one', 'two']);
		await userEvent.keyboard('{Tab}{End}');
		await screen.rerender({ hidden: ['two'] });
		expect(points()).toHaveLength(before / 2);
		expect(names().join()).not.toContain('two');
		expect(table().flat()).not.toContain('two');
		expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		await screen.rerender({ hidden: [] });
		expect(points()).toHaveLength(before);
		expect(texts('[data-legend-item]')).toEqual(['one', 'two']);
		expect(broken()).toEqual([]);
	});
});
