import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, names, points, table, texts } from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ k: 'a', v: 0, s: 'one' },
	{ k: 'a', v: 50, s: 'one' },
	{ k: 'a', v: 52, s: 'two' },
	{ k: 'b', v: 100, s: 'two' },
	{ k: 'b', v: 20, s: 'one' }
];
const base = {
	mark: 'Beeswarm' as const,
	markProps: { r: 5 },
	scales: { x: 'band' as const },
	root: { data, x: 'k', y: 'v', series: 's' }
};
/** The position of each point. */
const spots = () =>
	points().map((p) =>
		p
			.getAttribute('transform')!
			.match(/-?[\d.]+/g)!
			.map(Number)
	);

describe('Chart.Beeswarm', () => {
	it('puts each value on the axis, and moves a point that touches another one', async () => {
		await render(MarkTest, base);
		// The bands are 100 pixels. The two values near 50 are 2 pixels apart, thus one of them moves:
		// a distance of 10 pixels is 2 along and 9.8 across.
		const all = Object.fromEntries(names().map((name, i) => [name, spots()[i]]));
		expect(all['one, a, 0']).toEqual([50, 100]);
		expect(all['one, b, 20']).toEqual([150, 80]);
		expect(all['two, b, 100']).toEqual([150, 0]);
		const [first, second] = [all['one, a, 50'], all['two, a, 52']];
		expect([first[1], second[1]]).toEqual([50, 48]);
		expect(Math.hypot(first[0] - second[0], first[1] - second[1])).toBeCloseTo(10, 1);
	});

	it('is horizontal with categories on the y axis', async () => {
		await render(MarkTest, {
			...base,
			scales: { y: 'band' },
			root: { data, x: 'v', y: 'k', series: 's' }
		});
		expect(document.querySelector('[data-mark]')!.getAttribute('data-orientation')).toBe(
			'horizontal'
		);
		expect(spots()[0]).toEqual([0, 25]);
	});

	it('goes from the lowest to the highest value of a category, then to the next one', async () => {
		await render(MarkTest, base);
		points()[0].focus();
		const order = [focusedName()];
		for (let i = 0; i < 2; i++) {
			await userEvent.keyboard('{ArrowRight}');
			order.push(focusedName());
		}
		expect(order).toEqual(['one, a, 0', 'one, a, 50', 'one, b, 20']);
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('two, b, 100');
	});

	it('has a different shape for each series, in the legend too', async () => {
		await render(MarkTest, base);
		const symbols = (selector: string) =>
			[...document.querySelectorAll(selector)].map((g) => g.getAttribute('data-symbol'));
		expect(symbols('[data-mark] > g')).toEqual(['circle', 'square']);
		expect(symbols('[data-legend] li')).toEqual(['circle', 'square']);
	});

	it('finds the nearest point, and lists all of them in the table', async () => {
		await render(MarkTest, base);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 148, y: 76 } });
		await expect.poll(() => texts('[data-tooltip-value]').join()).toContain('20');
		// Two values of one category are two rows.
		expect(table()).toEqual([
			['s', 'k', 'v'],
			['one', 'a', '0'],
			['one', 'a', '50'],
			['one', 'b', '20'],
			['two', 'a', '52'],
			['two', 'b', '100']
		]);
	});

	markChecks(base, {
		edges: [
			['no rows', [], 0],
			['one row', data.slice(0, 1), 1],
			['equal values', Array.from({ length: 30 }, () => ({ k: 'a', v: 5, s: 'one' })), 30],
			[
				'rows without a value, and negative values',
				[
					{ k: 'a', v: null },
					{ k: 'a', v: NaN },
					{ k: 'a', v: -4, s: 'one' },
					{ v: 4, s: 'one' }
				],
				1
			],
			[
				'huge and tiny values',
				[
					{ k: 'a', v: 1e300, s: 'one' },
					{ k: 'a', v: 1e-300, s: 'one' }
				],
				2
			]
		],
		many: [
			Array.from({ length: 2000 }, (_, i) => ({ k: 'abcd'[i % 4], v: (i * 37) % 101, s: 'one' })),
			2000
		]
	});
});
