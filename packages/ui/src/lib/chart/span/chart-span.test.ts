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
import SpanTest from './span-test.svelte';

const box = (d: string) =>
	d
		.match(/^M(.+),(.+)h(.+)v(.+)h/)!
		.slice(1)
		.map(Number);
const directions = () => points().map((span) => span.getAttribute('data-direction'));

describe('Chart.Span geometry', () => {
	it('draws each span from its start to its end', async () => {
		await render(SpanTest);
		expect(shapes()).toEqual([
			'M0,60h100v40h-100Z',
			'M100,0h100v60h-100Z',
			'M200,0h100v75h-100Z',
			'M300,75h100v0h-100Z'
		]);
		expect(directions()).toEqual(['up', 'up', 'down', 'same']);
	});

	it('draws horizontal spans for categories on the y axis', async () => {
		await render(SpanTest, { horizontal: true });
		expect(shapes()).toEqual([
			'M0,0h160v25h-160Z',
			'M160,25h240v25h-240Z',
			'M100,50h300v25h-300Z',
			'M100,75h0v25h0Z'
		]);
	});

	it('draws dates on a time scale, also over a change of daylight saving time', async () => {
		const day = (d: number) => new Date(2026, 2, d);
		const data = [
			{ task: 'Plan', from: day(1), to: day(5) },
			{ task: 'Build', from: day(5), to: day(29) },
			{ task: 'Plan', from: day(29), to: day(41) }
		];
		await render(SpanTest, { data, horizontal: true, time: true });
		const [first, last] = [+day(1), +day(41)];
		const at = (d: number) => ((+day(d) - first) / (last - first)) * 400;
		const boxes = shapes().map(box);
		expect(boxes[0][0]).toBeCloseTo(0, 1);
		expect(boxes[1][0]).toBeCloseTo(at(5), 1);
		expect(boxes[1][2]).toBeCloseTo(at(29) - at(5), 1);
		// Two spans of one category are in one band.
		expect(boxes[2][1]).toBe(boxes[0][1]);
		expect(names()[0]).toBe('Plan, Mar 1, 2026 – Mar 5, 2026');
	});

	it('uses a part of the band with size', async () => {
		await render(SpanTest, { span: { size: 0.5 } });
		expect(shapes()[0]).toBe('M25,60h50v40h-50Z');
	});

	it('joins the end of each span to the next category, also between two series', async () => {
		const series = (row: { task?: string }) => (row.task === 'B' ? 'one' : 'two');
		for (const more of [{}, { series }]) {
			const screen = await render(SpanTest, { span: { connectors: true, size: 0.5, ...more } });
			const path = document.querySelector('[data-connectors]')!;
			expect(path.getAttribute('d')).toBe('M75,60H125M175,0H225M275,75H325');
			expect(path.getAttribute('aria-hidden')).toBe('true');
			screen.unmount();
		}
	});

	it('shows the type of a span in an attribute', async () => {
		await render(SpanTest, {
			span: { category: (row) => (row.task === 'D' ? 'Total' : undefined) }
		});
		expect(points().map((span) => span.getAttribute('data-category'))).toEqual([
			null,
			null,
			null,
			'Total'
		]);
	});

	it('stays in a domain from the consumer', async () => {
		await render(SpanTest, { root: { yScale: { domain: [20, 50] } } });
		for (const [, y, , h] of shapes().map(box)) {
			expect(y).toBeGreaterThanOrEqual(0);
			expect(y + h).toBeLessThanOrEqual(100);
		}
	});

	it('has the length of the difference of its two values, for all data', async () => {
		const next = random(11);
		const data = Array.from({ length: 60 }, (_, i) => ({
			task: `t${i}`,
			from: next() * 200 - 100,
			to: next() * 200 - 100
		}));
		await render(SpanTest, {
			data,
			root: { yScale: { domain: [-100, 100] } },
			height: 200,
			width: 600
		});
		shapes()
			.map(box)
			.forEach(([x, y, w, h], i) => {
				expect(h).toBeCloseTo(Math.abs(data[i].to - data[i].from), 1);
				expect(y).toBeCloseTo(100 - Math.max(data[i].to, data[i].from), 1);
				expect([x, w]).toEqual([i * 10, 10]);
			});
	});
});

describe('Chart.Span data', () => {
	it.each([
		['no rows', [], 0],
		['one row', [{ task: 'A', from: 1, to: 2 }], 1],
		[
			'rows without an end',
			[
				{ task: 'A', from: null, to: 2 },
				{ task: 'B', from: 1 },
				{ task: 'C', from: NaN, to: 1 },
				{ from: 1, to: 2 },
				{ task: 'E', from: 0, to: 0 }
			],
			1
		],
		['negative values', [{ task: 'A', from: -5, to: -1 }], 1],
		[
			'huge values',
			[
				{ task: 'A', from: -1e300, to: 1e300 },
				{ task: 'B', from: 1e-300, to: 0 }
			],
			2
		],
		[
			'duplicates',
			[
				{ task: 'A', from: 1, to: 2 },
				{ task: 'A', from: 1, to: 2 }
			],
			2
		]
	])('draws %s', async (_name, data, count) => {
		await render(SpanTest, { data, span: { connectors: true, radius: 3 } });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(SpanTest, {
			width: size,
			height: size,
			root: { margin: undefined },
			span: { radius: 2 }
		});
		expect(broken()).toEqual([]);
	});

	it('warns about a scale without bands', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(SpanTest, { root: { xScale: {} } });
		expect(warn.mock.calls.flat().join()).toContain('Chart.Span: the x scale has no bands');
		warn.mockRestore();
	});

	it('keeps the focus on a row by its key after an update', async () => {
		const row = (id: string, to: number) => ({ id, task: id, from: 0, to });
		const span = { key: 'id' as const };
		const screen = await render(SpanTest, { data: [row('a', 1), row('b', 2)], span });
		points()[1].focus();
		await screen.rerender({ data: [row('z', 9), row('a', 1), row('b', 5)], span });
		await tick();
		expect(focusedName()).toBe('b, 0 – 5');
	});
});

describe('Chart.Span with the keyboard and the other parts', () => {
	it('moves along the categories', async () => {
		const screen = await render(SpanTest);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedName()).toBe('B, 40 – 100');
		screen.unmount();
		await render(SpanTest, { horizontal: true });
		points()[0].focus();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		expect(focusedName()).toBe('C, 100 – 25');
		await userEvent.keyboard('{ArrowUp}{Home}{ArrowUp}');
		expect(focusedName()).toBe('A, 0 – 40');
	});

	it('uses the label, the value label and the labels of the axes', async () => {
		await render(SpanTest, {
			root: { xLabel: 'Task' },
			span: { valueLabel: 'Change', label: (row) => `+${+row.to! - +row.from!}` }
		});
		expect(names()[0]).toBe('Task A, Change +40');
		expect(table().slice(0, 2)).toEqual([
			['Task', 'Change'],
			['A', '+40']
		]);
	});

	it('shows the series in the names, the legend and the table', async () => {
		const data = [
			{ task: 'A', from: 0, to: 1, team: 'Red' },
			{ task: 'B', from: 1, to: 2, team: 'Blue' }
		];
		await render(SpanTest, { data, span: { series: 'team' } });
		expect(names()).toEqual(['A, Red, 0 – 1', 'B, Blue, 1 – 2']);
		expect(texts('[data-legend] li')).toEqual(['Red', 'Blue']);
		expect(table()).toEqual([
			['task', 'team', 'from – to'],
			['A', 'Red', '0 – 1'],
			['B', 'Blue', '1 – 2']
		]);
	});

	it('shows the span under the pointer in the tooltip', async () => {
		await render(SpanTest);
		await userEvent.hover(document.querySelector('svg')!, { position: { x: 150, y: 20 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['B']);
		expect(texts('[data-tooltip-value]')).toEqual(['40 – 100']);
	});

	it('selects a span, and marks its row in the table', async () => {
		await render(SpanTest);
		points()[2].focus();
		await userEvent.keyboard('{Enter}');
		const rows = [...document.querySelectorAll('tbody tr')];
		expect(rows.map((row) => row.getAttribute('aria-current'))).toEqual([null, null, 'true', null]);
	});

	it('draws 1,000 spans', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({ task: `${i}`, from: i, to: i + 5 }));
		await render(SpanTest, { data });
		expect(points()).toHaveLength(1000);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(SpanTest, { span: { connectors: true } });
		expect(await axeViolations()).toBe('');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/span/span-test.svelte', SpanTest);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.server).toContain('d="M100,0h100v60h-100Z"');
		expect(result.difference).toBe('');
	}, 120_000);
});
