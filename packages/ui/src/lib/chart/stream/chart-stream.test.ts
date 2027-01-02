import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, names, points, shapes, table, texts } from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ t: 0, v: 2, s: 'one' },
	{ t: 0, v: 6, s: 'two' },
	{ t: 10, v: 4, s: 'one' },
	{ t: 10, v: 4, s: 'two' },
	{ t: 20, v: 2, s: 'one' },
	{ t: 20, v: 2, s: 'two' }
];
const base = {
	mark: 'Stream' as const,
	markProps: { data, x: 't', y: 'v', series: 's', offset: 'center' },
	root: { data: [], x: 't', yScale: { domain: [-5, 5], nice: false } }
};
const layers = () =>
	[...document.querySelectorAll('[data-stream-layer]')].map((path) => path.getAttribute('d'));

describe('Chart.Stream', () => {
	it('draws one layer for each series around the middle, with the first one at the top', async () => {
		// A unit is 10 pixels: 8, 8 and 4 units around 50 pixels.
		await render(MarkTest, base);
		expect(layers()).toEqual([
			'M0,10L100,10L200,30L200,50L100,50L0,30Z',
			'M0,30L100,50L200,50L200,70L100,90L0,90Z'
		]);
		expect(shapes()[0]).toBe('M-3,20a3,3 0 1 0 6,0a3,3 0 1 0 -6,0Z');
	});

	it('has the values in the names and the table, not the places in the stack', async () => {
		await render(MarkTest, base);
		expect(names().slice(0, 2)).toEqual(['0, one, 2', '10, one, 4']);
		expect(table()).toEqual([
			['t', 'one', 'two'],
			['0', '2', '6'],
			['10', '4', '4'],
			['20', '2', '2']
		]);
		expect(texts('[data-legend] li')).toEqual(['one', 'two']);
	});

	it('goes in time with the horizontal arrows, and down to the next layer', async () => {
		await render(MarkTest, base);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}{ArrowDown}');
		expect(focusedName()).toBe('10, two, 4');
	});

	it('finds the layer under the pointer, also far from its places', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 45, y: 35 } });
		await expect.poll(() => texts('[data-tooltip-value]')).toEqual(['one 2']);
		await userEvent.hover(svg, { position: { x: 60, y: 80 } });
		await expect.poll(() => texts('[data-tooltip-value]')).toEqual(['two 4']);
	});

	it('has no thickness where a series has no row, and no point there', async () => {
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, data: data.filter((row) => row.t !== 10 || row.s !== 'one') }
		});
		expect(points()).toHaveLength(5);
		expect(layers()[0]).toBe('M0,10L100,30L200,30L200,50L100,30L0,30Z');
	});

	it('puts the places in order, whatever the order of the rows', async () => {
		const first = await render(MarkTest, base);
		const before = layers();
		first.unmount();
		await render(MarkTest, {
			...base,
			markProps: { ...base.markProps, data: [...data].reverse() }
		});
		// The last series is now the first one.
		expect(points()[0].getAttribute('aria-label')).toBe('0, two, 6');
		expect(layers()).toHaveLength(before.length);
		expect(names().slice(0, 3)).toEqual(['0, two, 6', '10, two, 4', '20, two, 2']);
	});

	it('takes categories, and dates across a change of the clock', async () => {
		const first = await render(MarkTest, {
			...base,
			scales: { x: 'band' },
			markProps: { ...base.markProps, data: data.map((row) => ({ ...row, t: `m${row.t}` })) }
		});
		expect(names()[1]).toBe('m10, one, 4');
		first.unmount();
		const days = data.map((row) => ({ ...row, t: new Date(Date.UTC(2026, 2, 28 + row.t / 10)) }));
		await render(MarkTest, {
			...base,
			scales: { x: 'time' },
			markProps: { ...base.markProps, data: days }
		});
		expect(layers()[0]).toBe('M0,10L100,10L200,30L200,50L100,50L0,30Z');
	});

	markChecks(
		{ ...base, markProps: { ...base.markProps, offset: 'wiggle' }, root: { data: [] } },
		{
			edges: [
				['no rows', [], 0],
				['one row', [{ t: 1, v: 3, s: 'one' }], 1],
				['zeros', data.map((row) => ({ ...row, v: 0 })), 6],
				[
					'rows without a value, and negative values',
					[
						{ t: 0, v: null, s: 'one' },
						{ t: 1, v: NaN, s: 'one' },
						{ t: 2, v: -4, s: 'one' },
						{ v: 4, s: 'one' },
						{ t: 3, v: 4, s: 'one' }
					],
					1
				],
				[
					'two rows of a series at one place',
					[
						{ t: 0, v: 1, s: 'one' },
						{ t: 0, v: 2, s: 'one' }
					],
					2
				],
				[
					'huge and tiny values',
					[
						{ t: 0, v: 1e300, s: 'one' },
						{ t: 1, v: 1e-300, s: 'one' }
					],
					2
				]
			],
			many: [
				Array.from({ length: 2000 }, (_, i) => ({
					t: Math.floor(i / 4),
					v: (i * 7) % 11,
					s: `${i % 4}`
				})),
				2000
			]
		}
	);
});
