import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LateRowsTest from './late-rows-test.svelte';

const rows = [
	{ name: 'North', value: 30 },
	{ name: 'South', value: 500 }
];
const names = () =>
	[...document.querySelectorAll('[data-point]')].map((p) => p.getAttribute('aria-label')!);
const labels = (axis: string) =>
	[...document.querySelectorAll(`[data-axis="${axis}"] [data-tick] text`)].map(
		(text) => text.textContent
	);

const MARKS = [
	'Area',
	'Bar',
	'Beeswarm',
	'Dot',
	'Funnel',
	'Line',
	'Lollipop',
	'PolarArea',
	'Radar',
	'RadialBar',
	'Waffle'
];

describe('Chart: the rows of a mark that load after the chart', () => {
	it.each(MARKS)('puts the values of %s on the axes', async (mark) => {
		const { rerender } = await render(LateRowsTest, { mark });
		expect(names()).toEqual([]);

		await rerender({ rows });
		await expect.poll(() => labels('bottom')).toEqual(['North', 'South']);
		expect(labels('left').at(-1)).toBe('500');
		expect(names()[0]).toMatch(/^North, 30/);
		expect(names()[1]).toMatch(/^South, 500/);
		expect(document.querySelector('[data-plot]')!.innerHTML).not.toContain('NaN');
	});

	it('goes back to the values of the root when the mark has no rows of its own again', async () => {
		const data = [{ name: 'East', value: 10 }];
		const { rerender } = await render(LateRowsTest, { mark: 'Line', data });
		await expect.poll(() => labels('bottom')).toEqual(['East']);

		await rerender({ rows });
		await expect.poll(() => labels('bottom')).toEqual(['East', 'North', 'South']);
		await rerender({ rows: undefined });
		await expect.poll(() => labels('bottom')).toEqual(['East']);
		expect(names()).toEqual(['East, 10']);
	});
});
