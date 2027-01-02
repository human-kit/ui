import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, names, points, table, texts } from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ k: 'a', v: 10, s: 'one' },
	{ k: 'b', v: 4, s: 'one' }
];
const pairs = [
	{ k: 'a', v: 2, s: 'one' },
	{ k: 'b', v: 5, s: 'one' },
	{ k: 'a', v: 8, s: 'two' },
	{ k: 'b', v: 5, s: 'two' }
];
const base = {
	mark: 'Lollipop' as const,
	scales: { x: 'band' as const },
	root: { data, x: 'k', y: 'v' }
};
const places = () => points().map((p) => p.getAttribute('transform'));
const stems = () =>
	[...document.querySelectorAll('[data-stems]')].map((path) => path.getAttribute('d'));

describe('Chart.Lollipop', () => {
	it('draws a stem from zero to each value, and a head at the value', async () => {
		// Two bands of 100 pixels, and a domain from 0 to 10 on 100 pixels.
		await render(MarkTest, base);
		expect(places()).toEqual(['translate(50,0)', 'translate(150,60)']);
		expect(stems()).toEqual(['M50,100V0M150,100V60']);
		expect(names()).toEqual(['a, 10', 'b, 4']);
		expect(table()).toEqual([
			['k', 'v'],
			['a', '10'],
			['b', '4']
		]);
	});

	it('goes down from zero for a negative value', async () => {
		const rows = [
			{ k: 'a', v: 10 },
			{ k: 'b', v: -10 }
		];
		await render(MarkTest, { ...base, root: { ...base.root, data: rows } });
		expect(stems()).toEqual(['M50,50V0M150,50V100']);
	});

	it('is horizontal with the categories on y', async () => {
		await render(MarkTest, {
			mark: 'Lollipop',
			scales: { y: 'band' },
			root: { data, x: 'v', y: 'k' }
		});
		expect(places()).toEqual(['translate(200,25)', 'translate(80,75)']);
		expect(stems()).toEqual(['M0,25H200M0,75H80']);
		points()[0].focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('b, 4');
	});

	it('puts the stems of the series side by side', async () => {
		// 80 pixels of each band for two series: the middles are 20 pixels from the middle of the band.
		await render(MarkTest, { ...base, root: { ...base.root, data: pairs, series: 's' } });
		expect(stems()).toEqual(['M30,100V75M130,100V37.5', 'M70,100V0M170,100V37.5']);
	});

	it('draws one stem between the points of a category with stem="range"', async () => {
		await render(MarkTest, {
			...base,
			markProps: { stem: 'range' },
			root: { ...base.root, data: pairs, series: 's' }
		});
		// The two values of b are the same, thus there is no stem.
		expect(stems()).toEqual(['M50,0V75']);
		expect(places()).toEqual([
			'translate(50,75)',
			'translate(150,37.5)',
			'translate(50,0)',
			'translate(150,37.5)'
		]);
	});

	it('gives each series a shape, and the legend the same shape', async () => {
		await render(MarkTest, { ...base, root: { ...base.root, data: pairs, series: 's' } });
		const symbols = [...document.querySelectorAll('[data-mark] [data-symbol]')].map((g) =>
			g.getAttribute('data-symbol')
		);
		expect(symbols).toEqual(['circle', 'square']);
		expect(texts('[data-legend] li')).toEqual(['one', 'two']);
	});

	it('finds a value from a pointer on its stem', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 52, y: 90 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['a']);
		await userEvent.hover(svg, { position: { x: 148, y: 90 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['b']);
	});

	it('goes along the axis, not along the order of the rows', async () => {
		const rows = [
			{ k: 3, v: 1 },
			{ k: 1, v: 2 },
			{ k: 2, v: 3 }
		];
		await render(MarkTest, { mark: 'Lollipop', root: { data: rows, x: 'k', y: 'v' } });
		points()[0].focus();
		await userEvent.keyboard('{Home}{ArrowRight}');
		expect(focusedName()).toBe('2, 3');
	});

	markChecks(
		{ ...base, root: { ...base.root, data: pairs, series: 's' } },
		{
			edges: [
				['no rows', [], 0],
				['one row', [{ k: 'a', v: 1, s: 'one' }], 1],
				['zeros', [{ k: 'a', v: 0, s: 'one' }], 1],
				[
					'rows without a value',
					[
						{ k: 'a', v: null, s: 'one' },
						{ k: 'b', v: NaN, s: 'one' },
						{ k: 'c', s: 'one' },
						{ v: 3, s: 'one' },
						{ k: 'd', v: 3, s: 'one' }
					],
					1
				],
				[
					'the same category two times',
					[
						{ k: 'a', v: 1, s: 'one' },
						{ k: 'a', v: 2, s: 'one' }
					],
					2
				],
				[
					'huge and tiny values',
					[
						{ k: 'a', v: 1e300, s: 'one' },
						{ k: 'b', v: 1e-300, s: 'one' }
					],
					2
				]
			],
			many: [
				Array.from({ length: 1000 }, (_, i) => ({ k: `${i % 500}`, v: i % 7, s: `${i % 2}` })),
				1000
			]
		}
	);
});
