import { tick } from 'svelte';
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
import TreeTest from './tree-test.svelte';

const NAMES = [
	'Europe, 50, 50%',
	'Europe / France, 30, 30%',
	'Europe / Spain, 20, 20%',
	'Asia, 50, 50%',
	'Asia / Japan, 50, 50%'
];
const visible = () =>
	[...document.querySelectorAll('[data-plot] text')]
		.filter((text) => text.getAttribute('visibility') !== 'hidden')
		.map((text) => text.textContent);

describe('Chart.Treemap geometry', () => {
	it('puts the tiles of the children in the tile of their parent', () => {
		render(TreeTest, { mark: { padding: 0, header: 20 } });
		expect(shapes()).toEqual([
			// Two halves of 200 × 200. The children divide 200 × 180, below a header of 20 pixels.
			'M0,0h200v200h-200Z',
			'M0,20h120v180h-120Z',
			'M120,20h80v180h-80Z',
			'M200,0h200v200h-200Z',
			'M200,20h200v180h-200Z'
		]);
	});

	it('has a space between the tiles, and no header without labels', () => {
		render(TreeTest, { mark: { padding: 4, labels: false } });
		expect(shapes()[0]).toBe('M2,2h196v196h-196Z');
		// The tile of the parent, less a half padding for its own edge and one for the child.
		expect(shapes()[4]).toBe('M206,6h188v188h-188Z');
		expect(document.querySelector('[data-tile-labels]')).toBeNull();
	});

	it('shows only the labels that fit', async () => {
		const data = [
			{ id: 'A name', sales: 100 },
			{ id: 'A very long name for a tile this small', sales: 3 }
		];
		const screen = render(TreeTest, { data });
		await tick();
		expect(visible()).toEqual(['A name']);
		await screen.rerender({ data, mark: { labels: () => 'x' } });
		await tick();
		expect(visible()).toEqual(['x']);
	});
});

describe('Chart.Sunburst geometry', () => {
	it('has one ring for each level, and the children in the angle of their parent', () => {
		render(TreeTest, { shape: 'sunburst', mark: { inner: 0.2 } });
		const [europe, france, , asia] = shapes();
		// The radius is 100 and the hole is 20, thus a ring is 40 pixels. Europe is the right half.
		expect(europe).toBe('M0,-60A60,60 0 0 1 0,60L0,20A20,20 0 0 0 0,-20Z');
		expect(asia).toBe('M0,60A60,60 0 0 1 0,-60L0,-20A20,20 0 0 0 0,20Z');
		// France has 30 of 100: 108 degrees.
		const [x, y] = [100 * Math.sin(0.6 * Math.PI), -100 * Math.cos(0.6 * Math.PI)];
		expect(france).toContain(`M0,-100A100,100 0 0 1 ${+x.toFixed(2)},${+y.toFixed(2)}`);
	});

	it('draws one node as a full ring', () => {
		render(TreeTest, { shape: 'sunburst', data: [{ id: 'a', sales: 1 }] });
		expect(shapes()[0].match(/A/g)).toHaveLength(4);
		expect(names()).toEqual(['a, 1, 100%']);
	});

	it('keeps the text of the left half upright', () => {
		render(TreeTest, { shape: 'sunburst' });
		const turns = [...document.querySelectorAll('[data-slice-label]')].map((text) =>
			Number(text.getAttribute('transform')!.match(/rotate\((.+)\)/)![1])
		);
		for (const turn of turns) expect(Math.abs(turn)).toBeLessThanOrEqual(90);
	});
});

describe.each(['treemap', 'sunburst'] as const)('a %s', (shape) => {
	it('has the path, the value and the share in each name', () => {
		render(TreeTest, { shape });
		expect(names()).toEqual(NAMES);
		expect(points().map((p) => p.getAttribute('data-depth'))).toEqual(['0', '1', '1', '0', '1']);
		expect(points().map((p) => p.getAttribute('data-category'))).toEqual([
			'Europe',
			'Europe',
			'Europe',
			'Asia',
			'Asia'
		]);
	});

	it('moves in the hierarchy with the arrow keys, with one tab stop', async () => {
		render(TreeTest, { shape });
		await userEvent.keyboard('{Tab}');
		expect(focusedName()).toBe(NAMES[0]);
		const path: [string, number][] = [
			['{ArrowUp}', 0],
			['{ArrowDown}', 1],
			['{ArrowRight}', 2],
			['{ArrowRight}', 2],
			['{ArrowDown}', 2],
			['{ArrowUp}', 0],
			['{ArrowRight}', 3],
			['{ArrowDown}', 4],
			['{Home}', 0],
			['{End}', 4]
		];
		for (const [key, name] of path) {
			await userEvent.keyboard(key);
			expect(focusedName()).toBe(NAMES[name]);
			expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		}
		await userEvent.keyboard('{Enter}');
		expect(points()[4].getAttribute('aria-current')).toBe('true');
		await userEvent.keyboard('{Tab}');
		expect(points().includes(document.activeElement as SVGPathElement)).toBe(false);
	});

	it('shows the deepest node under the pointer in the tooltip', async () => {
		render(TreeTest, { shape });
		// In the ring of the children at the right for the sunburst, and in France for the treemap.
		const position = shape === 'treemap' ? { x: 100, y: 60 } : { x: 280, y: 90 };
		await userEvent.hover(document.querySelector('svg')!, { position });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Europe / France']);
		expect(texts('[data-tooltip-value]')).toEqual(['30', '30%']);
	});

	it('lists the top level in the legend, and each node in the table', () => {
		render(TreeTest, { shape, mark: { valueLabel: 'Sales' } });
		expect(texts('[data-legend] li')).toEqual(['Europe', 'Asia']);
		const rows = table();
		expect(rows[0].slice(1)).toEqual(['Sales', '%']);
		expect(rows[2]).toEqual(['Europe / France', '30', '30%']);
		expect(rows).toHaveLength(6);
	});

	it.each([
		['no rows', [], 0],
		['one row', [{ id: 'a', sales: 1 }], 1],
		[
			'a total of zero',
			[
				{ id: 'a', sales: 0 },
				{ id: 'b', sales: 0 }
			],
			2
		],
		['missing values', [{ id: 'a' }, { id: 'b', sales: NaN }, { id: 'c', sales: null }], 0],
		[
			'negative values',
			[
				{ id: 'a', sales: -1 },
				{ id: 'b', sales: 1 }
			],
			1
		],
		[
			'huge and tiny values',
			[
				{ id: 'a', sales: 1.7e308 },
				{ id: 'b', sales: 1e-300 }
			],
			2
		],
		[
			'equal values',
			[
				{ id: 'a', sales: 5 },
				{ id: 'b', sales: 5 }
			],
			2
		]
	])('draws %s', (_name, data, count) => {
		render(TreeTest, { shape, data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it('warns about a duplicate key and about a loop', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(TreeTest, {
			shape,
			data: [
				{ id: 'a', sales: 1 },
				{ id: 'a', sales: 2 },
				{ id: 'b', up: 'c', sales: 2 },
				{ id: 'c', up: 'b', sales: 2 }
			]
		});
		const messages = warn.mock.calls.flat().join();
		expect(messages).toContain('two rows have the same key');
		expect(messages).toContain('2 rows are not in the chart');
		expect(points()).toHaveLength(2);
		warn.mockRestore();
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', (size) => {
		render(TreeTest, { shape, width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('keeps the focus on a node by its key after an update', async () => {
		const screen = render(TreeTest, { shape });
		points()[2].focus();
		await screen.rerender({
			shape,
			data: [
				{ id: 'as', name: 'Asia', sales: 90 },
				{ id: 'eu', name: 'Europe' },
				{ id: 'es', up: 'eu', name: 'Spain', sales: 10 }
			]
		});
		await tick();
		expect(focusedName()).toBe('Europe / Spain, 10, 10%');
	});

	it('draws 1,000 nodes', () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({
			id: `${i}`,
			up: i < 20 ? null : `${i % 20}`,
			sales: 1 + (i % 7)
		}));
		render(TreeTest, { shape, data });
		expect(points()).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		render(TreeTest, { shape });
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/treemap/tree-test.svelte', TreeTest, { shape });
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.server).toContain('Europe / France, 30, 30%');
		expect(result.difference).toBe('');
	}, 120_000);
});
