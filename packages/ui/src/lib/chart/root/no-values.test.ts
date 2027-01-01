import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { scaleBand } from '../scales/band.js';
import { scaleTime } from '../scales/time.js';
import ValuesTest from './values-test.svelte';

const ticks = () => document.querySelectorAll('[data-tick], [data-grid] line').length;
const labels = (axis: string) =>
	[...document.querySelectorAll(`[data-axis="${axis}"] [data-tick] text`)].map(
		(text) => text.textContent!
	);
/** The ends of the line of the left axis, and its place. */
const leftAxis = () => {
	const axis = document.querySelector('[data-axis="left"]')!;
	const line = axis.querySelector('[data-axis-line]')!;
	return [axis.getAttribute('transform'), line.getAttribute('y1'), line.getAttribute('y2')];
};
const day = (d: number) => new Date(2025, 0, d);
const settle = async () => {
	await tick();
	await new Promise((resolve) => requestAnimationFrame(resolve));
};

describe('Chart: a chart without values has no domain', () => {
	const missing = [{ k: day(1), v: null }, { k: day(2) }, { k: day(3), v: NaN }];
	it.each([
		['no rows, linear', { data: [] }],
		['no rows, time', { data: [], xScale: { type: scaleTime } }],
		['no rows, band', { data: [], xScale: { type: scaleBand } }],
		['only missing values, time', { data: missing, xScale: { type: scaleTime } }],
		['no rows, a mark with its own data', { data: [], own: true }]
	])('draws no tick, label or grid line: %s', async (_, props) => {
		await render(ValuesTest, props);
		await settle();
		expect(ticks()).toBe(0);
		expect(document.querySelector('figure')!.outerHTML).not.toContain('NaN');
		// The lines of the axes stay.
		expect(document.querySelectorAll('[data-axis-line]')).toHaveLength(2);
	});

	it('draws the ticks of a domain that the consumer gives', async () => {
		await render(ValuesTest, { data: [], yScale: { domain: [0, 10] } });
		await settle();
		expect(labels('left')).toContain('10');
		expect(labels('bottom')).toEqual([]);
	});

	it('draws the ticks when the values come, and removes them when they go', async () => {
		const data = [1, 2, 3].map((k) => ({ k, v: k * 100 }));
		const { rerender } = await render(ValuesTest, { data: [] });
		await settle();
		await rerender({ data });
		await settle();
		expect(labels('left')).toContain('300');
		expect(labels('bottom')).toContain('2.0');
		const place = leftAxis();
		await rerender({ data: [] });
		await settle();
		expect(ticks()).toBe(0);
		// The axis keeps its space, thus the plot does not jump between two sets of data.
		expect(leftAxis()).toEqual(place);
	});
});
