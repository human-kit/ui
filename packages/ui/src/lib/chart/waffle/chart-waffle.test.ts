import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { focusedName, names, points, shapes, table, texts } from '../../test-utils/chart.js';
import { markChecks } from '../../test-utils/chart-mark.js';
import MarkTest from '../composition/mark-test.svelte';

const data = [
	{ k: 'a', v: 25 },
	{ k: 'b', v: 60 },
	{ k: 'c', v: 15 }
];
const base = {
	mark: 'Waffle' as const,
	scales: { x: 'band' as const },
	root: { data, x: 'k', y: 'v' },
	width: 100,
	height: 100
};
const cells = (d: string) => d.match(/M/g)?.length ?? 0;

describe('Chart.Waffle', () => {
	it('gives each part its cells, along the rows from the top', async () => {
		await render(MarkTest, base);
		expect(shapes().map(cells)).toEqual([25, 60, 15]);
		// The cells are 10 pixels with 2 pixels of space. The second part starts in the third row.
		expect(shapes()[0].startsWith('M1,1h8v8h-8ZM11,1h8v8h-8Z')).toBe(true);
		expect(shapes()[1].startsWith('M51,21h8v8h-8Z')).toBe(true);
		expect(shapes()[2].endsWith('M91,91h8v8h-8Z')).toBe(true);
	});

	it('has the exact share in the name and the table, also when the cells are not exact', async () => {
		const rows = [
			{ k: 'a', v: 1 },
			{ k: 'b', v: 999 }
		];
		await render(MarkTest, { ...base, root: { ...base.root, data: rows } });
		expect(names()).toEqual(['a, 1, 0.1%', 'b, 999, 99.9%']);
		// The small part has one cell, thus a user can see it.
		expect(shapes().map(cells)).toEqual([1, 99]);
		expect(table()).toEqual([
			['k', 'v', '%'],
			['a', '1', '0.1%'],
			['b', '999', '99.9%']
		]);
		expect(texts('[data-legend] li')).toEqual(['a', 'b']);
	});

	it('uses the columns and the rows of the consumer, and square cells', async () => {
		await render(MarkTest, {
			...base,
			width: 200,
			markProps: { columns: 5, rows: 2, gap: 0 },
			root: { ...base.root, data: data.slice(0, 1) }
		});
		// Five columns in 200 pixels: the cells are 40 pixels, and the grid is in the middle.
		expect(shapes()[0].startsWith('M0,10h40v40h-40Z')).toBe(true);
		expect(cells(shapes()[0])).toBe(10);
	});

	it('goes to the next part with each arrow', async () => {
		await render(MarkTest, base);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('b, 60, 60%');
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedName()).toBe('c, 15, 15%');
		await userEvent.keyboard('{Home}');
		expect(focusedName()).toBe('a, 25, 25%');
	});

	it('finds the part of the cell under the pointer', async () => {
		await render(MarkTest, base);
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 45, y: 25 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['a']);
		await userEvent.hover(svg, { position: { x: 55, y: 25 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['b']);
	});

	it.each([0, -3, NaN, 2.7])('takes %d columns', async (columns) => {
		await render(MarkTest, { ...base, markProps: { columns, gap: 50 } });
		expect(points()).toHaveLength(3);
		expect(shapes().join()).not.toMatch(/NaN|-\d+v/);
	});

	markChecks(base, {
		edges: [
			['no rows', [], 0],
			['one row', [{ k: 'a', v: 3 }], 1],
			['zeros', data.map((row) => ({ ...row, v: 0 })), 3],
			[
				'rows without a value, and negative values',
				[{ k: 'a', v: null }, { k: 'b', v: NaN }, { k: 'c', v: -4 }, { v: 4 }, { k: 'd', v: 4 }],
				1
			],
			[
				'huge and tiny values',
				[
					{ k: 'a', v: 1e300 },
					{ k: 'b', v: 1e-300 }
				],
				2
			]
		],
		many: [Array.from({ length: 1000 }, (_, i) => ({ k: `${i}`, v: 1 + (i % 7) })), 1000]
	});
});
