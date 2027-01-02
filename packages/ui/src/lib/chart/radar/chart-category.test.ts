import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import {
	broken,
	focusedName,
	hydration,
	names,
	points,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import CategoryTest from './category-test.svelte';

/** The middle of each point of a radar: the start of its circle, plus the radius. */
const centers = (r: number) =>
	shapes().map((d) => {
		const [x, y] = d
			.match(/^M(-?[\d.]+),(-?[\d.]+)/)!
			.slice(1)
			.map(Number);
		return [+(x + r).toFixed(2), y];
	});
const lines = () =>
	[...document.querySelectorAll('[data-radar-line]')].map((line) => [
		line.getAttribute('d'),
		line.getAttribute('fill')
	]);

describe('Chart.Radar', () => {
	it('puts each category at its angle, and each value at its distance from the center', async () => {
		await render(CategoryTest, { options: { labels: false, r: 2 } });
		// The radius is 100, and the categories are at the top, the right, the bottom and the left.
		expect(centers(2)).toEqual([
			[0, -100],
			[50, 0],
			[0, 25],
			[0, 0]
		]);
		expect(lines()).toEqual([['M0,-100L50,0L0,25L0,0Z', 'currentColor']]);
		const rings = [...document.querySelectorAll('[data-ring]')].map((ring) =>
			ring.getAttribute('d')
		);
		expect(rings.at(-1)).toBe('M0,-100L100,0L0,100L-100,0Z');
	});

	it('does not close a shape with a category without a value', async () => {
		const team = (name: string, values: (number | null)[]) =>
			values.map((v, i) => ({ name: 'ABCD'[i], v, team: name }));
		await render(CategoryTest, {
			series: true,
			data: [...team('x', [100, 100, 100, 100]), ...team('y', [100, 100, null, 100])],
			options: { labels: false }
		});
		// The line of the second series goes from D over A to B, and not over C.
		expect(lines()[1]).toEqual(['M0,-100L100,0M-100,0L0,-100', 'none']);
		expect(lines()[0][1]).toBe('currentColor');
	});

	it('moves around a series, and to the same category of the next series', async () => {
		const data = ['x', 'y'].flatMap((team) =>
			['A', 'B', 'C'].map((name, i) => ({ name, v: i + 1, team }))
		);
		await render(CategoryTest, { series: true, data });
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('B, x, 2');
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('B, y, 2');
		expect(texts('[data-legend] li')).toEqual(['x', 'y']);
		expect(table()[1]).toEqual(['A', '1', '1']);
	});

	it('writes the names of the categories around the circle', async () => {
		await render(CategoryTest);
		expect(texts('[data-radar-labels] text')).toEqual(['A', 'B', 'C', 'D']);
		const anchors = [...document.querySelectorAll('[data-radar-labels] text')].map((text) =>
			text.getAttribute('text-anchor')
		);
		expect(anchors).toEqual(['middle', 'start', 'middle', 'end']);
	});
});

describe('Chart.RadialBar', () => {
	it('draws the angle of each value in its own ring', async () => {
		await render(CategoryTest, {
			mark: 'radial-bar',
			options: { inner: 0.2, padding: 0, start: 0, end: 180 }
		});
		// The rings are 20 pixels. The value 100 is the full 180 degrees, and 50 is 90 degrees.
		expect(shapes()[0]).toBe('M0,-100A100,100 0 0 1 0,100L0,80A80,80 0 0 0 0,-80Z');
		expect(shapes()[1]).toBe('M0,-80A80,80 0 0 1 80,0L60,0A60,60 0 0 0 0,-60Z');
	});

	it('is a gauge with one row and a domain', async () => {
		await render(CategoryTest, {
			mark: 'radial-bar',
			data: [{ name: 'Disk', v: 75 }],
			root: { yScale: { domain: [0, 100] } },
			options: { start: -90, end: 90, inner: 0.5, padding: 0 }
		});
		// 75% of a half circle from the left is 45 degrees after the top.
		const at = (r: number) => +(r * Math.SQRT1_2).toFixed(2);
		expect(shapes()[0]).toBe(
			`M-100,0A100,100 0 0 1 ${at(100)},${-at(100)}L${at(50)},${-at(50)}A50,50 0 0 0 -50,0Z`
		);
		expect(document.querySelector('[data-track]')!.getAttribute('d')).toContain('100,0L50,0');
		expect(names()).toEqual(['Disk, 75']);
	});

	it('starts at zero for a value below zero', async () => {
		await render(CategoryTest, {
			mark: 'radial-bar',
			data: [
				{ name: 'A', v: -10 },
				{ name: 'B', v: 10 }
			],
			options: { start: 0, end: 180, inner: 0, padding: 0 }
		});
		expect(shapes()[0]).toMatch(/^M0,-100A100,100 0 0 1 100,0/);
		expect(shapes()[1]).toMatch(/^M50,0A50,50 0 0 1 0,50/);
	});

	it('keeps a negative value only in the table when the domain has no place for it', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(CategoryTest, {
			mark: 'radial-bar',
			data: [
				{ name: 'A', v: 50 },
				{ name: 'B', v: -10 },
				{ name: 'C', v: 0 }
			],
			root: { yScale: { domain: [0, 100] } },
			options: { inner: 0, padding: 0 }
		});
		expect(names()).toEqual(['A, 50', 'C, 0']);
		expect(texts('[data-radial-labels] text')).toEqual(['A', 'C']);
		expect(table().slice(1)).toEqual([
			['A', '50'],
			['B', '-10'],
			['C', '0']
		]);
		// The two bars that stay share the space.
		expect(shapes()[0]).toMatch(/^M0,-100A100,100/);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('C, 0');
		expect(warn.mock.calls.flat().join()).toContain('a negative value has no bar');
		warn.mockRestore();
	});

	it('has all of the ring of a bar under the pointer', async () => {
		await render(CategoryTest, { mark: 'radial-bar', options: { inner: 0, padding: 0 } });
		// The outer ring at the left, where the bar of the domain does not go.
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 90, y: 10 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['A']);
	});
});

describe('Chart.Funnel', () => {
	it('goes from the width of each stage to the width of the next one', async () => {
		await render(CategoryTest, { mark: 'funnel', options: { padding: 0 } });
		expect(shapes()).toEqual([
			'M0,0H200L150,50H50Z',
			'M50,50H150L125,100H75Z',
			'M75,100H125L100,150H100Z',
			'M100,150H100L100,200H100Z'
		]);
	});

	it('keeps the width of a stage with the bar shape', async () => {
		await render(CategoryTest, { mark: 'funnel', options: { padding: 10, shape: 'bar' } });
		expect(shapes()[1]).toBe('M50,55H150L150,95H50Z');
	});

	it('has the part of the first stage in the names, the table and the tooltip', async () => {
		await render(CategoryTest, { mark: 'funnel' });
		expect(names()).toEqual(['A, 100, 100%', 'B, 50, 50%', 'C, 25, 25%', 'D, 0, 0%']);
		expect(table()[2]).toEqual(['B', '50', '50%']);
		expect(texts('[data-funnel-labels] text')).toEqual(['A 100', 'B 50', 'C 25', 'D 0']);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 5, y: 120 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['C']);
	});

	it('moves to the next stage with the vertical arrows also', async () => {
		await render(CategoryTest, { mark: 'funnel' });
		points()[0].focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('B, 50, 50%');
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('C, 25, 25%');
	});

	it('warns about a negative value, and draws no stage for it', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(CategoryTest, {
			mark: 'funnel',
			data: [
				{ name: 'A', v: 1 },
				{ name: 'B', v: -1 }
			]
		});
		expect(points()).toHaveLength(1);
		expect(warn.mock.calls.flat().join()).toContain('Chart.Funnel: a negative value');
		warn.mockRestore();
	});
});

describe.each(['radar', 'radial-bar', 'funnel'] as const)('a %s', (mark) => {
	it.each([
		['no rows', [], 0],
		['one row', [{ name: 'A', v: 1 }], 1],
		[
			'zeros',
			[
				{ name: 'A', v: 0 },
				{ name: 'B', v: 0 }
			],
			2
		],
		['missing values', [{ name: 'A', v: null }, { name: 'B', v: NaN }, { name: 'C' }], 0],
		[
			'equal values',
			[
				{ name: 'A', v: 5 },
				{ name: 'B', v: 5 },
				{ name: 'C', v: 5 }
			],
			3
		],
		[
			'huge and tiny values',
			[
				{ name: 'A', v: 1e300 },
				{ name: 'B', v: 1e-300 }
			],
			2
		],
		[
			'duplicates',
			[
				{ name: 'A', v: 1 },
				{ name: 'A', v: 2 }
			],
			2
		]
	])('draws %s', async (_name, data, count) => {
		await render(CategoryTest, { mark, data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(CategoryTest, { mark, width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('updates with the data', async () => {
		const screen = await render(CategoryTest, { mark });
		await screen.rerender({ mark, data: [{ name: 'Z', v: 7 }] });
		expect(names()[0]).toMatch(/^Z, 7/);
	});

	it('draws 1,000 rows', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({ name: `${i}`, v: i }));
		await render(CategoryTest, { mark, data });
		expect(points()).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(CategoryTest, { mark });
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/radar/category-test.svelte', CategoryTest, {
			mark
		});
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
	}, 120_000);
});
