import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { broken, focusedName, names, points, table } from '../../test-utils/chart.js';
import CompositionTest from './composition-test.svelte';

/** The boxes of the points, from the corner of the SVG, in whole pixels. */
function boxes() {
	const svg = document.querySelector('svg')!.getBoundingClientRect();
	return points().map((point) => {
		const box = point.getBoundingClientRect();
		return [box.left - svg.left, box.top - svg.top, box.width, box.height].map(
			(value) => Math.round(value) || 0
		);
	});
}

describe('charts that are a composition', () => {
	it('makes a sparkline from a line', async () => {
		await render(CompositionTest, { kind: 'sparkline' });
		expect(names()).toEqual(['0, 3', '1, 5', '2, 4']);
		// The domain is from 3 to 5: the line uses all of the height.
		expect(document.querySelector('[data-line]')?.getAttribute('d')).toBe('M0,100L100,0L200,50');
	});

	it('makes a combo chart from a bar and a line', async () => {
		await render(CompositionTest, { kind: 'combo' });
		expect(names()).toEqual(['Jan, Sales, 40', 'Feb, Sales, 60', 'Jan, Goal, 50', 'Feb, Goal, 30']);
		expect(boxes().slice(0, 2)).toEqual([
			[0, 60, 100, 40],
			[100, 40, 100, 60]
		]);
		// The points of the line are in the middle of the bands.
		expect(boxes().slice(2)).toEqual([
			[48, 48, 4, 4],
			[148, 68, 4, 4]
		]);
		expect(table()).toEqual([
			['month', 'Sales', 'Goal'],
			['Jan', '40', '50'],
			['Feb', '60', '30']
		]);
	});

	it('makes a population pyramid from stacked bars with negative values', async () => {
		await render(CompositionTest, { kind: 'pyramid' });
		expect(boxes()).toEqual([
			[40, 0, 60, 50],
			[80, 50, 20, 50],
			[100, 0, 40, 50],
			[100, 50, 80, 50]
		]);
		expect(table()).toEqual([
			['age', 'Women', 'Men'],
			['20+', '30', '20'],
			['0–19', '10', '40']
		]);
		await userEvent.keyboard('{Tab}');
		expect(focusedName()).toBe('20+, Women, 30');
	});

	it('makes a bullet chart from a bar and a dot', async () => {
		await render(CompositionTest, { kind: 'bullet' });
		expect(names()).toEqual([
			'North, Result, 80',
			'South, Result, 40',
			'Target, North, 60',
			'Target, South, 100'
		]);
		const [first, second, target] = boxes();
		expect(first).toEqual([0, 0, 160, 50]);
		expect(second).toEqual([0, 50, 80, 50]);
		expect(target[0] + target[2] / 2).toBeCloseTo(120, 0);
		expect(target[1] + target[3] / 2).toBeCloseTo(25, 0);
	});

	it('makes a histogram from a bar and bins', async () => {
		await render(CompositionTest, { kind: 'histogram' });
		expect(names()).toEqual(['0 – 10, 2', '10 – 20, 3', '20 – 30, 1']);
		expect(boxes().map(([, , , height]) => height)).toEqual([50, 75, 25]);
		// The bars touch.
		expect(boxes()[1][0]).toBe(boxes()[0][0] + boxes()[0][2]);
	});

	it('makes a slope chart from a line on a point scale', async () => {
		await render(CompositionTest, { kind: 'slope' });
		const lines = [...document.querySelectorAll('[data-line]')].map((line) =>
			line.getAttribute('d')
		);
		// The first place is at the top, and the two years are at the two ends of the plot.
		expect(lines).toEqual(['M0,0L200,100', 'M0,100L200,0']);
	});

	it('makes density curves from an area', async () => {
		await render(CompositionTest, { kind: 'density' });
		expect(points()).toHaveLength(18);
		expect(names()[2]).toBe('2, a, 0.399');
		expect(broken()).toEqual([]);
	});

	it.each(['sparkline', 'combo', 'pyramid', 'bullet', 'histogram', 'slope', 'density'] as const)(
		'has no accessibility violation in the %s',
		async (kind) => {
			await render(CompositionTest, { kind });
			expect(await axeViolations()).toBe('');
		}
	);
});
