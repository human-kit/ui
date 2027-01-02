import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { scaleBand } from '../scales/band.js';
import { scaleTime } from '../scales/time.js';
import type { ScaleOptions } from '../types.js';
import ValuesTest from './values-test.svelte';

const ticks = (side: string) =>
	[...document.querySelectorAll(`[data-axis="${side}"] [data-tick] text`)]
		.map((text) => text.textContent!)
		.join(' ');
const days = [new Date(2025, 2, 3), new Date(2025, 3, 10), new Date(2025, 5, 20)];
const time = (options: ScaleOptions = {}) => ({ type: scaleTime, ...options });
/** The start and the size of each bar along x. */
const bars = () =>
	[...document.querySelectorAll('[data-mark="bar"] [data-point]')].map((bar) =>
		['x', 'width'].map((name) => Number(bar.getAttribute(name)))
	);

describe('Chart: dates on the axis of the values', () => {
	const data = days.map((v, i) => ({ k: i + 1, v }));

	it('does not go back to 1970 on y', async () => {
		await render(ValuesTest, { data, yScale: time() });
		expect(ticks('left')).toMatch(/Mar.*Jun/);
		expect(ticks('left')).not.toMatch(/19\d\d/);
	});

	it('does not go back to 1970 for times as numbers', async () => {
		await render(ValuesTest, { data: data.map((row) => ({ ...row, v: +row.v })), yScale: time() });
		expect(ticks('left')).not.toMatch(/19\d\d/);
	});

	it('goes to 1970 when the scale asks for zero', async () => {
		await render(ValuesTest, { data, yScale: time({ zero: true }) });
		expect(ticks('left')).toMatch(/19[78]\d/);
	});

	it.each([false, true])('does not go back to 1970 on x, with data of its own: %s', async (own) => {
		const rows = days.map((v, i) => ({ k: `Task ${i}`, v }));
		await render(ValuesTest, {
			data: rows,
			own,
			mark: 'Bar',
			horizontal: true,
			xScale: time(),
			yScale: { type: scaleBand }
		});
		expect(ticks('bottom')).not.toMatch(/19\d\d/);
		// The bars start at the left end of the axis.
		const line = document.querySelector('[data-axis="bottom"] [data-axis-line]')!;
		for (const [x, width] of bars()) {
			expect(x).toBeCloseTo(Number(line.getAttribute('x1')), 1);
			expect(width).toBeGreaterThan(0);
		}
	});

	it('does not go back to 1970 for an area with data of its own', async () => {
		await render(ValuesTest, { data, own: true, mark: 'Area', yScale: time() });
		expect(ticks('left')).not.toMatch(/19\d\d/);
		expect(document.querySelector('[data-area]')!.getAttribute('d')).not.toMatch(/NaN|Infinity/);
	});

	it('keeps zero for numbers', async () => {
		await render(ValuesTest, { data: [40, 50].map((v, i) => ({ k: i + 1, v })) });
		expect(ticks('left').startsWith('0 ')).toBe(true);
	});
});
