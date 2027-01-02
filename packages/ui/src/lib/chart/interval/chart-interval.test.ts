import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { broken, hydration, names, points, table, texts } from '../../test-utils/chart.js';
import IntervalTest from './interval-test.svelte';

const paths = () =>
	[...document.querySelectorAll('[data-interval]')].map((path) => path.getAttribute('d'));

describe('Chart.Interval geometry', () => {
	it('draws an error bar on the middle of each bar', async () => {
		// The domain is 0 to 100 on 100 pixels, thus a value v is at 100 - v.
		await render(IntervalTest);
		expect(paths()).toEqual(['M46,60H54M50,60V30M46,30H54M146,25H154M150,25V0M146,0H154']);
	});

	it('draws horizontal error bars for categories on the y axis', async () => {
		await render(IntervalTest, { horizontal: true });
		expect(paths()).toEqual(['M80,21V29M80,25H140M140,21V29M150,71V79M150,75H200M200,71V79']);
	});

	it('changes the width of the ends', async () => {
		await render(IntervalTest, { interval: { cap: 0 } });
		expect(paths()[0]).toContain('M50,60H50M50,60V30');
	});

	it('follows the bars of a group, also when it is before them in the markup', async () => {
		const data = ['x', 'y'].map((group, i) => ({
			dose: 'A',
			mean: 50 + i * 50,
			low: 40,
			high: 60,
			group
		}));
		for (const before of [false, true]) {
			const screen = await render(IntervalTest, { data, before, root: { series: 'group' } });
			// One band of 160 pixels from 20, with two slots of 80: the middles are 60 and 140.
			expect(paths().map((d) => d!.match(/M(\d+),\d+V/)![1])).toEqual(['60', '140']);
			screen.unmount();
		}
	});

	it('fills the space between the two ends, and stops at a row without an end', async () => {
		const data = [
			{ dose: 0, mean: 50, low: 40, high: 60 },
			{ dose: 1, mean: 50, low: 20, high: 100 },
			{ dose: 2, mean: 50, low: null, high: 80 },
			{ dose: 3, mean: 50, low: 0, high: 100 },
			{ dose: 4, mean: 50, low: 50, high: 50 }
		];
		await render(IntervalTest, { data, mark: 'line', interval: { shape: 'area' } });
		expect(paths()).toEqual(['M0,40L50,0L50,80L0,60ZM150,0L200,50L200,50L150,100Z']);
	});

	it('extends the domain to the ends of the intervals', async () => {
		const data = [{ dose: 'A', mean: 10, low: -100, high: 100 }];
		await render(IntervalTest, { data });
		expect(paths()[0]).toBe('M96,100H104M100,100V0M96,0H104');
	});

	it('stays in a domain from the consumer', async () => {
		await render(IntervalTest, { root: { yScale: { domain: [50, 80] } } });
		expect(paths()[0]).toContain('M50,100V33.33');
		expect(paths()[0]).toContain('M150,16.67V0');
	});

	it('puts the two ends in order', async () => {
		await render(IntervalTest, { data: [{ dose: 'A', mean: 50, low: 100, high: 0 }] });
		expect(names()).toEqual(['A, 50, 95% CI 0 – 100']);
	});

	it.each([
		['no rows', []],
		[
			'no ends',
			[
				{ dose: 'A', mean: 1, low: null },
				{ dose: 'B', mean: 2, low: NaN, high: 3 }
			]
		],
		['zeros', [{ dose: 'A', mean: 0, low: 0, high: 0 }]],
		['huge values', [{ dose: 'A', mean: 0, low: -1e300, high: 1e300 }]]
	])('has no broken geometry with %s', async (_name, data) => {
		for (const shape of ['bar', 'area'] as const) {
			const screen = await render(IntervalTest, { data, interval: { shape } });
			expect(broken()).toEqual([]);
			screen.unmount();
		}
	});
});

describe('Chart.Interval and the points of the other marks', () => {
	it.each(['bar', 'line', 'dot'] as const)(
		'adds the interval to the names of a %s',
		async (mark) => {
			const data = [
				{ dose: 1, mean: 50, low: 40, high: 70 },
				{ dose: 2, mean: 80, low: null, high: null }
			].map((row) => (mark === 'bar' ? { ...row, dose: String(row.dose) } : row));
			await render(IntervalTest, { data, mark });
			expect(names()).toEqual(['1, 50, 95% CI 40 – 70', '2, 80']);
		}
	);

	it('is not a tab stop, and has no points', async () => {
		await render(IntervalTest);
		expect(points()).toHaveLength(2);
		const group = document.querySelector('[data-mark="interval"]')!;
		expect(group.getAttribute('aria-hidden')).toBe('true');
		expect(document.querySelector('[data-plot]')!.hasAttribute('aria-describedby')).toBe(false);
	});

	it('gives each series its own interval, and one interval to the series with the name', async () => {
		const data = [
			{ dose: 'A', mean: 50, low: 40, high: 60, group: 'x' },
			{ dose: 'A', mean: 70, low: 65, high: 75, group: 'y' }
		];
		const screen = await render(IntervalTest, { data, root: { series: 'group' } });
		expect(names()).toEqual(['A, x, 50, 95% CI 40 – 60', 'A, y, 70, 95% CI 65 – 75']);
		screen.unmount();
		await render(IntervalTest, {
			data: [data[0]],
			bar: { name: 'Mean' },
			interval: { name: 'Other' }
		});
		expect(names()).toEqual(['A, Mean, 50']);
	});

	it.each([false, true])(
		'shows the interval in the table and the tooltip (before: %s)',
		async (before) => {
			await render(IntervalTest, { before });
			expect(table()).toEqual([
				['dose', 'mean'],
				['A', '50 95% CI 40 – 70'],
				['B', '80 95% CI 75 – 100']
			]);
			await userEvent.keyboard('{Tab}');
			await expect.poll(() => texts('[data-tooltip-value]')).toEqual(['50', '95% CI 40 – 70']);
		}
	);

	it('updates with the data', async () => {
		const screen = await render(IntervalTest);
		await screen.rerender({ data: [{ dose: 'A', mean: 50, low: 0, high: 100 }] });
		expect(paths()).toEqual(['M96,100H104M100,100V0M96,0H104']);
		expect(names()).toEqual(['A, 50, 95% CI 0 – 100']);
	});

	it('draws 1,000 intervals in one path', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({
			dose: i,
			mean: i,
			low: i - 1,
			high: i + 1
		}));
		await render(IntervalTest, { data, mark: 'line' });
		expect(document.querySelectorAll('[data-mark="interval"] *')).toHaveLength(2);
		expect(paths()[0]!.match(/V/g)).toHaveLength(1000);
	});

	it('has no accessibility violation', async () => {
		await render(IntervalTest);
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/interval/interval-test.svelte', IntervalTest, {
			before: true
		});
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.server).toContain('M46,60H54M50,60V30M46,30H54');
		expect(result.difference).toBe('');
	}, 120_000);
});
