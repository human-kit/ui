import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, names, points, shapes, table, texts } from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ n: 'Uno', a: 0, b: 100, c: 5, s: 'one' },
	{ n: 'Dos', a: 10, b: 50, c: 10, s: 'one' },
	{ n: 'Tres', a: 5, b: 0, c: 0, s: 'two' }
];
const dimensions = [
	{ value: 'a', label: 'Power', domain: [0, 10] },
	{ value: 'b', label: 'Weight', domain: [100, 0] },
	{ value: 'c', label: 'Price', domain: [0, 10] }
];
const base = { mark: 'Parallel' as const, markProps: { data, dimensions }, root: { data: [] } };

describe('Chart.Parallel', () => {
	it('draws one line for each row, with one scale for each dimension', async () => {
		// The axes are at 0, 100 and 200. The domain of the second one is in the reverse order.
		await render(MarkTest, base);
		expect(shapes()).toEqual(['M0,100L100,100L200,50', 'M0,0L100,50L200,0', 'M0,50L100,0L200,100']);
		expect(names()).toEqual([
			'1, Power 0, Weight 100, Price 5',
			'2, Power 10, Weight 50, Price 10',
			'3, Power 5, Weight 0, Price 0'
		]);
	});

	it('has the names, the formats and the series in the texts', async () => {
		await render(MarkTest, {
			...base,
			markProps: {
				data: data.map((row) => ({ ...row, name: row.n })),
				series: 's',
				dimensions: [{ value: 'a', label: 'Power', format: { style: 'unit', unit: 'liter' } }]
			}
		});
		expect(names()).toEqual(['1, one, Power 0 L', '2, one, Power 10 L', '3, two, Power 5 L']);
		expect(table()).toEqual([
			['name', 's', 'Power'],
			['1', 'one', '0 L'],
			['2', 'one', '10 L'],
			['3', 'two', '5 L']
		]);
		expect(texts('[data-legend] li')).toEqual(['one', 'two']);
	});

	it('has the name of each row from the label', async () => {
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, label: (row: { n: string }) => row.n }
		});
		expect(names()[0]).toBe('Uno, Power 0, Weight 100, Price 5');
		expect(table()[2]).toEqual(['Dos', '10', '50', '10']);
	});

	it('makes a gap for a value that is not there', async () => {
		const rows = [
			{ a: 0, b: null, c: 5 },
			{ a: null, b: 50, c: 10 }
		];
		await render(MarkTest, { ...base, markProps: { ...base.markProps, data: rows } });
		// One value between two gaps is a short line.
		expect(shapes()).toEqual(['M-4,100L4,100M196,50L204,50', 'M100,50L200,0']);
		expect(names()[0]).toBe('1, Power 0, Price 5');
		expect(table()[1]).toEqual(['1', '0', '', '5']);
	});

	it('shows the name and the ends of the domain at each axis', async () => {
		await render(MarkTest, { ...base, root: { data: [], margin: undefined }, height: 200 });
		expect(texts('[data-parallel-label]')).toEqual(['Power', 'Weight', 'Price']);
		expect(texts('[data-parallel-tick]')).toEqual(['10', '0', '0', '100', '10', '0']);
		const svg = document.querySelector('svg')!.getBoundingClientRect();
		for (const text of document.querySelectorAll('[data-parallel-axes] text')) {
			const box = text.getBoundingClientRect();
			expect(box.left).toBeGreaterThanOrEqual(svg.left - 1);
			expect(box.right).toBeLessThanOrEqual(svg.right + 1);
			expect(box.top).toBeGreaterThanOrEqual(svg.top - 1);
			expect(box.bottom).toBeLessThanOrEqual(svg.bottom + 1);
		}
	});

	it('makes a round domain from the values, without a domain', async () => {
		await render(MarkTest, {
			...base,
			markProps: { data: [{ a: 3 }, { a: 97 }], dimensions: [{ value: 'a', label: 'A' }] }
		});
		expect(texts('[data-parallel-tick]')).toEqual(['100', '0']);
	});

	it('goes to the next line, and to the next series', async () => {
		await render(MarkTest, { ...base, markProps: { ...base.markProps, series: 's' } });
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toMatch(/^2, one/);
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toMatch(/^3, two/);
	});

	it('finds the nearest line, also between two axes', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 50, y: 99 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['1']);
		await userEvent.hover(svg, { position: { x: 150, y: 27 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['2']);
	});

	it('takes no dimension, and one dimension', async () => {
		const first = await render(MarkTest, { ...base, markProps: { data, dimensions: [] } });
		expect(points()).toHaveLength(0);
		first.unmount();
		await render(MarkTest, { ...base, markProps: { data, dimensions: dimensions.slice(0, 1) } });
		expect(shapes()[0]).toBe('M96,100L104,100');
	});

	markChecks(
		{ ...base, markProps: { ...base.markProps, series: 's' } },
		{
			edges: [
				['no rows', [], 0],
				['one row', data.slice(0, 1), 1],
				['rows without a value', [{ a: null }, { a: NaN, b: null }, {}, { b: 4 }], 1],
				['equal values', [1, 2, 3].map(() => ({ a: 5, b: 5, c: 5 })), 3],
				[
					'huge values, and values out of the domain',
					[
						{ a: 1e300, b: -1e300, c: 1e-300 },
						{ a: -1, b: 2000, c: 11 }
					],
					2
				]
			],
			many: [
				Array.from({ length: 1000 }, (_, i) => ({ a: i % 10, b: i % 97, c: i % 7, s: `${i % 3}` })),
				1000
			]
		}
	);
});
