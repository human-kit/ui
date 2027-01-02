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
	it('puts the tiles of the children in the tile of their parent', async () => {
		await render(TreeTest, { mark: { padding: 0, header: 20 } });
		expect(shapes()).toEqual([
			// Two halves of 200 × 200. The children divide 200 × 180, below a header of 20 pixels.
			'M0,0h200v200h-200Z',
			'M0,20h120v180h-120Z',
			'M120,20h80v180h-80Z',
			'M200,0h200v200h-200Z',
			'M200,20h200v180h-200Z'
		]);
	});

	it('has a space between the tiles, and no header without labels', async () => {
		await render(TreeTest, { mark: { padding: 4, labels: false } });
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
		const screen = await render(TreeTest, { data });
		await tick();
		expect(visible()).toEqual(['A name']);
		await screen.rerender({ data, mark: { labels: () => 'x' } });
		await tick();
		expect(visible()).toEqual(['x']);
	});
});

describe('Chart.Sunburst geometry', () => {
	it('has one ring for each level, and the children in the angle of their parent', async () => {
		await render(TreeTest, { shape: 'sunburst', mark: { inner: 0.2 } });
		const [europe, france, , asia] = shapes();
		// The radius is 100 and the hole is 20, thus a ring is 40 pixels. Europe is the right half.
		expect(europe).toBe('M0,-60A60,60 0 0 1 0,60L0,20A20,20 0 0 0 0,-20Z');
		expect(asia).toBe('M0,60A60,60 0 0 1 0,-60L0,-20A20,20 0 0 0 0,20Z');
		// France has 30 of 100: 108 degrees.
		const [x, y] = [100 * Math.sin(0.6 * Math.PI), -100 * Math.cos(0.6 * Math.PI)];
		expect(france).toContain(`M0,-100A100,100 0 0 1 ${+x.toFixed(2)},${+y.toFixed(2)}`);
	});

	it('draws one node as a full ring', async () => {
		await render(TreeTest, { shape: 'sunburst', data: [{ id: 'a', sales: 1 }] });
		expect(shapes()[0].match(/A/g)).toHaveLength(4);
		expect(names()).toEqual(['a, 1, 100%']);
	});

	it('keeps the text of the left half upright', async () => {
		await render(TreeTest, { shape: 'sunburst' });
		const turns = [...document.querySelectorAll('[data-slice-label]')].map((text) =>
			Number(text.getAttribute('transform')!.match(/rotate\((.+)\)/)![1])
		);
		for (const turn of turns) expect(Math.abs(turn)).toBeLessThanOrEqual(90);
	});
});

describe('Chart.Icicle geometry', () => {
	it('has one row for each level, and the children below their parent', async () => {
		await render(TreeTest, { shape: 'icicle', mark: { padding: 0 } });
		expect(shapes()).toEqual([
			'M0,0h200v100h-200Z',
			'M0,100h120v100h-120Z',
			'M120,100h80v100h-80Z',
			'M200,0h200v100h-200Z',
			'M200,100h200v100h-200Z'
		]);
	});

	it('goes from left to right when it is horizontal, with a space between the tiles', async () => {
		await render(TreeTest, { shape: 'icicle', mark: { padding: 4, orientation: 'horizontal' } });
		expect(shapes().slice(0, 2)).toEqual(['M2,2h196v96h-196Z', 'M202,2h196v56h-196Z']);
		expect(document.querySelector('[data-mark]')!.getAttribute('data-orientation')).toBe(
			'horizontal'
		);
	});
});

describe('Chart.Pack geometry', () => {
	/** The center and the radius of each circle. */
	const circles = () =>
		shapes().map((d) => {
			const [, x, y, r] = d.match(/^M([-\d.]+),([-\d.]+)a([\d.]+)/)!.map(Number);
			return { x: x + r, y, r };
		});

	it('has an area in proportion to the value, and the children in their parent', async () => {
		await render(TreeTest, { shape: 'pack' });
		const [europe, france, spain, , japan] = circles();
		expect((france.r / spain.r) ** 2).toBeCloseTo(30 / 20, 1);
		expect((japan.r / spain.r) ** 2).toBeCloseTo(50 / 20, 1);
		for (const child of [france, spain]) {
			const away = Math.hypot(child.x - europe.x, child.y - europe.y);
			expect(away + child.r).toBeLessThan(europe.r);
		}
	});

	it('writes the name of a node without children when it fits', async () => {
		await render(TreeTest, { shape: 'pack' });
		await tick();
		expect(visible()).toEqual(['France', 'Spain', 'Japan']);
	});
});

describe('Chart.Tree geometry', () => {
	/** The center of each node. */
	const spots = () =>
		points().map((p) => {
			const [, x, y, r] = p
				.getAttribute('d')!
				.match(/^M([-\d.]+),([-\d.]+)a([\d.]+)/)!
				.map(Number);
			return [x + r, y];
		});

	it('puts the children side by side, and a parent in the middle of them', async () => {
		await render(TreeTest, { shape: 'tree', mark: { labels: false, r: 3 } });
		// Three nodes without children in 200 pixels. The two levels are at the edges of the plot.
		expect(spots().map(([x]) => x)).toEqual([5, 395, 395, 5, 395]);
		const third = 200 / 3;
		[third, third / 2, third * 1.5, third * 2.5, third * 2.5].forEach((y, i) =>
			expect(spots()[i][1]).toBeCloseTo(y, 1)
		);
		expect(document.querySelectorAll('[data-tree-links] path')).toHaveLength(2);
	});

	it('goes down when it is vertical', async () => {
		await render(TreeTest, {
			shape: 'tree',
			mark: { labels: false, r: 3, orientation: 'vertical' }
		});
		expect(spots().map(([, y]) => y)).toEqual([5, 195, 195, 5, 195]);
	});

	it('needs no values: then it has only names, in the order of the data', async () => {
		await render(TreeTest, { shape: 'tree', mark: { value: undefined } });
		expect(names()).toEqual([
			'Europe',
			'Europe / France',
			'Europe / Spain',
			'Asia',
			'Asia / Japan'
		]);
		expect(table()[1]).toEqual(['Europe']);
		const data = [
			{ id: 'boss' },
			{ id: 'one', up: 'boss' },
			{ id: 'two', up: 'boss' },
			{ id: 'three', up: 'two' },
			{ id: 'four', up: 'two' }
		];
		await render(TreeTest, { shape: 'tree', data, mark: { value: undefined } });
		expect(names().slice(5)).toEqual([
			'boss',
			'boss / one',
			'boss / two',
			'boss / two / three',
			'boss / two / four'
		]);
	});

	it('gives the last level the space of its longest name, and cuts a very long one', async () => {
		const tree = (name: string) => [{ id: 'a' }, { id: 'b', up: 'a', name }, { id: 'c', up: 'a' }];
		const label = () => document.querySelectorAll('[data-tree-labels] text')[1];
		const screen = await render(TreeTest, {
			shape: 'tree',
			data: tree('Conservation dept'),
			mark: { value: undefined }
		});
		const plot = document.querySelector('svg')!.getBoundingClientRect();
		await expect.poll(() => label().textContent).toBe('Conservation dept');
		expect(label().getAttribute('visibility')).toBeNull();
		expect(label().getBoundingClientRect().right).toBeLessThanOrEqual(plot.right);
		// A short name leaves the width to the links.
		await screen.rerender({ data: tree('Shop') });
		await expect.poll(() => spots()[1][0]).toBeGreaterThan(340);
		await screen.rerender({ data: tree('Conservation and restoration of paintings') });
		await expect.poll(() => label().textContent).toMatch(/^Conservation and.*…$/);
		expect(label().getAttribute('visibility')).toBeNull();
		expect(label().getBoundingClientRect().right).toBeLessThanOrEqual(plot.right);
		expect(names()[1]).toBe('a / Conservation and restoration of paintings');
	});

	it.each(['horizontal', 'vertical'] as const)(
		'keeps the %s labels in the plot',
		async (orientation) => {
			await render(TreeTest, { shape: 'tree', mark: { orientation } });
			const plot = document.querySelector('svg')!.getBoundingClientRect();
			const shown = [...document.querySelectorAll('[data-tree-labels] text:not([visibility])')];
			expect(shown).toHaveLength(5);
			for (const label of shown) {
				const box = label.getBoundingClientRect();
				expect(box.left).toBeGreaterThanOrEqual(plot.left);
				expect(box.right).toBeLessThanOrEqual(plot.right);
				expect(box.top).toBeGreaterThanOrEqual(plot.top - 1);
				expect(box.bottom).toBeLessThanOrEqual(plot.bottom + 1);
			}
		}
	);
});

/** A position on the node of France. */
const FRANCE = {
	treemap: { x: 100, y: 60 },
	sunburst: { x: 280, y: 90 },
	icicle: { x: 60, y: 150 },
	pack: undefined,
	tree: undefined
};

describe.each(['treemap', 'sunburst', 'icicle', 'pack', 'tree'] as const)('a %s', (shape) => {
	it('has the path, the value and the share in each name', async () => {
		await render(TreeTest, { shape });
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
		await render(TreeTest, { shape });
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
		expect(document.activeElement!.textContent).toBe('After');
	});

	it('shows the deepest node under the pointer in the tooltip', async () => {
		await render(TreeTest, { shape });
		const svg = document.querySelector('svg')!;
		const [box, plot] = [points()[1], svg].map((element) => element.getBoundingClientRect());
		const position = FRANCE[shape] ?? {
			x: box.left + box.width / 2 - plot.left,
			y: box.top + box.height / 2 - plot.top
		};
		await userEvent.hover(svg, { position });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Europe / France']);
		expect(texts('[data-tooltip-value]')).toEqual(['30', '30%']);
	});

	it('lists the top level in the legend, and each node in the table', async () => {
		await render(TreeTest, { shape, mark: { valueLabel: 'Sales' } });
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
	])('draws %s', async (_name, data, count) => {
		await render(TreeTest, { shape, data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it('warns about a duplicate key and about a loop', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(TreeTest, {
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

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(TreeTest, { shape, width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('keeps the focus on a node by its key after an update', async () => {
		const screen = await render(TreeTest, { shape });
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

	it('draws 1,000 nodes', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({
			id: `${i}`,
			up: i < 20 ? null : `${i % 20}`,
			sales: 1 + (i % 7)
		}));
		await render(TreeTest, { shape, data });
		expect(points()).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(TreeTest, { shape });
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
