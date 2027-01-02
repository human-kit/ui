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
	random,
	shapes,
	table,
	texts
} from '../../test-utils/chart.js';
import CellTest from './cell-test.svelte';

const steps = () => points().map((cell) => cell.getAttribute('data-step'));
const values = () => points().map((cell) => cell.style.getPropertyValue('--value'));
/** The left, the top, the width and the height of a cell without round corners. */
const box = (d: string) =>
	d
		.match(/^M(.+),(.+)h(.+)v(.+)h/)!
		.slice(1)
		.map(Number);

describe('Chart.Cell geometry', () => {
	it('puts a cell in the bands of its x and y values', async () => {
		await render(CellTest);
		// Three columns of 100 pixels and two rows of 50 pixels.
		expect(shapes()).toEqual([
			'M0,0h100v50h-100Z',
			'M100,0h100v50h-100Z',
			'M200,0h100v50h-100Z',
			'M0,50h100v50h-100Z',
			'M200,50h100v50h-100Z'
		]);
	});

	it('keeps the padding of the scales between the cells', async () => {
		await render(CellTest, { padding: 0.2 });
		expect(shapes()[0]).toBe('M10,5h80v40h-80Z');
	});

	it('rounds the corners, and never more than half of a cell', async () => {
		const screen = await render(CellTest, { cell: { radius: 10 } });
		expect(shapes()[0]).toBe(
			'M10,0h80a10,10 0 0 1 10,10v30a10,10 0 0 1 -10,10h-80a10,10 0 0 1 -10,-10v-30a10,10 0 0 1 10,-10Z'
		);
		await screen.rerender({ cell: { radius: 999 } });
		expect(shapes()[0]).toContain('a25,25 ');
	});

	it('gives each value its place in the domain and its step', async () => {
		await render(CellTest);
		expect(values()).toEqual(['0', '0.25', '0.5', '0.75', '1']);
		expect(steps()).toEqual(['0', '1', '2', '3', '4']);
	});

	it('uses the domain and the limits of the steps from the consumer', async () => {
		await render(CellTest, { cell: { domain: [-100, 100], steps: [0, 60] } });
		expect(values()).toEqual(['0.5', '0.625', '0.75', '0.875', '1']);
		expect(steps()).toEqual(['1', '1', '1', '2', '2']);
	});

	it('reverses the places with a reversed domain', async () => {
		await render(CellTest, { cell: { domain: [100, 0] } });
		expect(values()).toEqual(['1', '0.75', '0.5', '0.25', '0']);
		expect(steps()).toEqual(['4', '3', '2', '1', '0']);
	});

	it('fills the plot without a gap and without an overlap, for all sizes', async () => {
		const next = random(7);
		for (let run = 0; run < 12; run++) {
			const [columns, rows] = [1 + Math.floor(next() * 20), 1 + Math.floor(next() * 9)];
			const [width, height] = [120 + next() * 700, 60 + next() * 300];
			const data = Array.from({ length: columns * rows }, (_, i) => ({
				hour: `h${i % columns}`,
				day: `d${Math.floor(i / columns)}`,
				visits: next() * 1000 - 500
			}));
			const screen = await render(CellTest, { data, width, height });
			const boxes = shapes().map(box);
			expect(boxes).toHaveLength(columns * rows);
			const area = boxes.reduce((sum, [, , w, h]) => sum + w * h, 0);
			// Each side is round to 0.01 pixels.
			expect(Math.abs(area - width * height)).toBeLessThan(
				0.02 * (width * rows + height * columns)
			);
			for (const [x, y, w, h] of boxes) {
				expect(x).toBeGreaterThanOrEqual(-0.01);
				expect(y).toBeGreaterThanOrEqual(-0.01);
				expect(x + w).toBeLessThanOrEqual(width + 0.02);
				expect(y + h).toBeLessThanOrEqual(height + 0.02);
			}
			expect(new Set(boxes.map(([x, y]) => `${x},${y}`)).size).toBe(columns * rows);
			screen.unmount();
		}
	});
});

describe('Chart.Cell data', () => {
	it.each([
		['no rows', [], 0],
		['one row', [{ hour: '9', day: 'Mon', visits: 3 }], 1],
		[
			'rows without a value',
			[
				{ hour: '9', day: 'Mon', visits: null },
				{ hour: '10', day: 'Mon' },
				{ hour: '11', day: 'Mon', visits: NaN },
				{ hour: '12', day: 'Mon', visits: Infinity },
				{ day: 'Mon', visits: 4 },
				{ hour: '9', day: 'Tue', visits: 0 }
			],
			1
		],
		['equal values', ['a', 'b', 'c'].map((hour) => ({ hour, day: 'Mon', visits: 7 })), 3],
		['zeros', ['a', 'b'].map((hour) => ({ hour, day: 'Mon', visits: 0 })), 2],
		[
			'huge and tiny values',
			[1e300, -1e300, 1e-300, 5e-324, 0].map((visits, i) => ({ hour: `${i}`, day: 'Mon', visits })),
			5
		]
	])('draws %s', async (_name, data, count) => {
		await render(CellTest, { data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
		for (const value of values()) {
			expect(+value).toBeGreaterThanOrEqual(0);
			expect(+value).toBeLessThanOrEqual(1);
		}
	});

	it('puts equal values in the middle of the scale', async () => {
		await render(CellTest, { data: [{ hour: '9', day: 'Mon', visits: 7 }] });
		expect(values()).toEqual(['0.5']);
		expect(texts('[data-color-legend] li')).toEqual(['7']);
	});

	it('uses numbers as categories', async () => {
		const data = [22, 23, 0].map((hour) => ({ hour, day: 'Mon', visits: hour }));
		await render(CellTest, { data });
		expect(names()).toEqual(['22, Mon, Visits 22', '23, Mon, Visits 23', '0, Mon, Visits 0']);
		expect(shapes().map((d) => box(d)[0])).toEqual([0, 100, 200]);
	});

	it('warns about two rows for one cell, and keeps the two cells', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const row = { hour: '9', day: 'Mon', visits: 1 };
		await render(CellTest, { data: [row, { ...row, visits: 2 }] });
		expect(points()).toHaveLength(2);
		expect(warn.mock.calls.flat().join()).toContain('the same x and y values');
		warn.mockRestore();
	});

	it('warns about a scale without bands', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(CellTest, { root: { xScale: undefined } });
		expect(warn.mock.calls.flat().join()).toContain('Chart.Cell: a cell needs two band scales');
		warn.mockRestore();
	});

	it.each([
		[0, 0],
		[1, 1],
		[16, 16]
	])('has no broken geometry at %d × %d pixels', async (width, height) => {
		await render(CellTest, { width, height, root: { margin: undefined }, cell: { radius: 4 } });
		expect(broken()).toEqual([]);
		expect(points()).toHaveLength(5);
	});

	it('keeps the element and the focus of a row by its key after an update', async () => {
		const row = (hour: string, visits: number) => ({ hour, day: 'Mon', visits, id: hour });
		const root = { key: 'id' as const };
		const screen = await render(CellTest, {
			data: [row('9', 1), row('10', 2), row('11', 3)],
			root
		});
		points()[1].focus();
		const element = document.activeElement;
		await screen.rerender({ data: [row('8', 5), row('9', 1), row('10', 20)], root });
		await tick();
		expect(document.activeElement).toBe(element);
		expect(focusedName()).toBe('10, Mon, Visits 20');
		// The row of the focus goes away: the focus stays in the chart.
		await screen.rerender({ data: [row('8', 5)], root });
		await tick();
		expect(points()).toHaveLength(1);
		expect(points()[0].getAttribute('tabindex')).toBe('0');
	});

	it('follows the size of its container', async () => {
		const screen = await render(CellTest, { root: { width: undefined, style: 'width: 240px' } });
		await expect.poll(() => shapes()[0]).toBe('M0,0h80v50h-80Z');
		await screen.rerender({ root: { width: undefined, style: 'width: 120px' } });
		await expect.poll(() => shapes()[0]).toBe('M0,0h40v50h-40Z');
	});
});

describe('Chart.Cell keyboard and names', () => {
	it('names each cell with its x value, its y value and its value', async () => {
		await render(CellTest, {
			root: { xLabel: 'Hour', yLabel: 'Day' },
			cell: { valueFormat: { style: 'percent' } }
		});
		expect(names()[1]).toBe('Hour 10, Day Mon, Visits 2,500%');
	});

	it('uses the label from the consumer', async () => {
		await render(CellTest, { cell: { label: (row) => `${row.day} at ${row.hour}` } });
		expect(names()[0]).toBe('Mon at 9, Visits 0');
	});

	it('is one tab stop', async () => {
		await render(CellTest);
		expect(points().filter((cell) => cell.getAttribute('tabindex') === '0')).toHaveLength(1);
		await userEvent.keyboard('{Tab}');
		expect(focusedName()).toBe('9, Mon, Visits 0');
		await userEvent.keyboard('{Tab}');
		expect(points()).not.toContain(document.activeElement);
	});

	it('moves in the grid with the arrows, and goes over a cell that has no value', async () => {
		await render(CellTest);
		points()[0].focus();
		const path: (string | null)[] = [];
		for (const key of [
			'ArrowRight',
			'ArrowDown',
			'ArrowRight',
			'ArrowRight',
			'ArrowUp',
			'Home',
			'End'
		]) {
			await userEvent.keyboard(`{${key}}`);
			path.push(focusedName());
		}
		expect(path).toEqual([
			'10, Mon, Visits 25',
			// The column 10 has no cell on Tuesday: the nearest column gets the focus.
			'9, Tue, Visits 75',
			'11, Tue, Visits 100',
			'11, Tue, Visits 100',
			'11, Mon, Visits 50',
			'9, Mon, Visits 0',
			'11, Mon, Visits 50'
		]);
	});

	it('puts the rows in the order of the scale, not in the order of the data', async () => {
		const data = [
			{ hour: '9', day: 'Mon', visits: 1 },
			{ hour: '9', day: 'Tue', visits: 2 },
			{ hour: '10', day: 'Tue', visits: 3 },
			{ hour: '10', day: 'Mon', visits: 4 }
		];
		await render(CellTest, { data });
		expect(names()).toEqual([
			'9, Mon, Visits 1',
			'10, Mon, Visits 4',
			'9, Tue, Visits 2',
			'10, Tue, Visits 3'
		]);
	});

	it('selects a cell with Enter, and marks its cell in the table', async () => {
		const onSelect = vi.fn();
		await render(CellTest, { onSelect });
		points()[1].focus();
		await userEvent.keyboard('{Enter}');
		expect(onSelect.mock.calls[0][0].datum).toMatchObject({ hour: '10', visits: 25 });
		expect(points()[1].getAttribute('aria-current')).toBe('true');
		expect(document.querySelector('td[aria-current="true"]')!.textContent).toBe('25');
		await userEvent.keyboard(' ');
		expect(document.querySelector('[aria-current="true"]')).toBeNull();
	});

	it('has no accessibility violation', async () => {
		await render(CellTest);
		expect(await axeViolations()).toBe('');
	});
});

describe('Chart.Cell with the other parts', () => {
	it('shows the cell under the pointer in the tooltip', async () => {
		await render(CellTest);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 150, y: 20 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['10, Mon']);
		expect(texts('[data-tooltip-value]')).toEqual(['Visits 25']);
	});

	it('makes a table with a row per y value and a column per x value', async () => {
		await render(CellTest, { root: { yLabel: 'Day' } });
		expect(table()).toEqual([
			['Day', '9', '10', '11'],
			['Mon', '0', '25', '50'],
			['Tue', '75', '', '100']
		]);
	});

	it('shows the steps in the color legend, and no series legend', async () => {
		await render(CellTest, { cell: { steps: 2 } });
		expect(texts('[data-color-legend] li')).toEqual(['0 – 49', '50 – 100']);
		const items = [...document.querySelectorAll<HTMLElement>('[data-color-legend] li')];
		expect(items.map((item) => item.style.getPropertyValue('--value'))).toEqual(['0.245', '0.75']);
		expect(document.querySelector('[data-legend]')).toBeNull();
	});

	it('shows the labels when the longest one fits, and hides all of them when it does not', async () => {
		const screen = await render(CellTest, { cell: { labels: true } });
		const group = () => document.querySelector('[data-cell-labels]')!;
		expect(texts('[data-cell-label]')).toEqual(['0', '25', '50', '75', '100']);
		expect(group().getAttribute('visibility')).toBeNull();
		expect(group().getAttribute('aria-hidden')).toBe('true');
		await screen.rerender({
			cell: { labels: (_: unknown, v: number) => `${v} visits in all of the hour` }
		});
		await expect.poll(() => group().getAttribute('visibility')).toBe('hidden');
	});

	it('keeps two charts on one page apart', async () => {
		await render(CellTest, { id: 'one' });
		await render(CellTest, { id: 'two', title: 'Other' });
		const ids = points().map((cell) => cell.id);
		expect(new Set(ids).size).toBe(10);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(document.activeElement).toBe(points()[1]);
		expect(points()[5].getAttribute('tabindex')).toBe('0');
	});

	it('keeps the places in a right-to-left page', async () => {
		document.documentElement.dir = 'rtl';
		try {
			await render(CellTest);
			expect(shapes()[0]).toBe('M0,0h100v50h-100Z');
		} finally {
			document.documentElement.removeAttribute('dir');
		}
	});

	it('draws 1,000 cells, and updates them', async () => {
		const make = (offset: number) =>
			Array.from({ length: 1000 }, (_, i) => ({
				hour: `${i % 50}`,
				day: `${Math.floor(i / 50)}`,
				visits: (i * 37 + offset) % 101
			}));
		const screen = await render(CellTest, { data: make(0), width: 800, height: 400 });
		expect(points()).toHaveLength(1000);
		const first = points()[0];
		await screen.rerender({ data: make(50) });
		expect(points()[0]).toBe(first);
		expect(names()[0]).toBe('0, 0, Visits 50');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/cell/cell-test.svelte', CellTest, {
			cell: { labels: true }
		});
		expect(result.warnings).toEqual([]);
		expect(result.count).toBe(5);
		expect(result.kept).toBe(true);
		expect(result.difference).toBe('');
	}, 120_000);
});
