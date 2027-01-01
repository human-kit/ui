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
	table,
	texts
} from '../../test-utils/chart.js';
import SankeyTest from './sankey-test.svelte';

const shapesOf = (group: string) =>
	[...document.querySelectorAll(`[data-${group}] [data-point]`)].map((p) => p.getAttribute('d'));

describe('Chart.Sankey', () => {
	it('draws the nodes with the height of their flow, and a band for each link', async () => {
		await render(SankeyTest, { sankey: { nodeWidth: 10, padding: 0 } });
		// 100 units on 200 pixels, in three columns of 10 pixels at 0, 195 and 390.
		expect(shapesOf('nodes')).toEqual([
			'M0,0h10v120h-10Z',
			'M0,120h10v80h-10Z',
			'M195,0h10v200h-10Z',
			'M390,0h10v140h-10Z',
			'M390,140h10v60h-10Z'
		]);
		expect(shapesOf('links')).toEqual([
			'M10,0C102.5,0 102.5,0 195,0V120C102.5,120 102.5,120 10,120Z',
			'M10,120C102.5,120 102.5,120 195,120V200C102.5,200 102.5,200 10,200Z',
			'M205,0C297.5,0 297.5,0 390,0V140C297.5,140 297.5,140 205,140Z',
			'M205,140C297.5,140 297.5,140 390,140V200C297.5,200 297.5,200 205,200Z'
		]);
	});

	it('has the two nodes and the amount in the name of a link', async () => {
		await render(SankeyTest, { sankey: { valueLabel: 'Energy' } });
		expect(names().sort()).toEqual([
			'Gas → Power, Energy 60',
			'Gas, Energy 60',
			'Homes, Energy 70',
			'Power → Homes, Energy 70',
			'Power → Trains, Energy 30',
			'Power, Energy 100',
			'Sun → Power, Energy 40',
			'Sun, Energy 40',
			'Trains, Energy 30'
		]);
		expect(table()).toEqual([
			['from', 'to', 'Energy'],
			['Gas', 'Power', '60'],
			['Sun', 'Power', '40'],
			['Power', 'Homes', '70'],
			['Power', 'Trains', '30']
		]);
	});

	it('follows the flow with the arrow keys, with one tab stop', async () => {
		await render(SankeyTest);
		await userEvent.keyboard('{Tab}');
		expect(focusedName()).toBe('Gas, 60');
		for (const [key, name] of [
			['{ArrowLeft}', 'Gas, 60'],
			['{ArrowDown}', 'Sun, 40'],
			['{ArrowDown}', 'Sun, 40'],
			['{ArrowRight}', 'Sun → Power, 40'],
			['{ArrowRight}', 'Power, 100'],
			['{ArrowRight}', 'Power → Homes, 70'],
			['{ArrowDown}', 'Power → Trains, 30'],
			['{ArrowDown}', 'Power → Trains, 30'],
			['{ArrowRight}', 'Trains, 30'],
			['{ArrowUp}', 'Homes, 70'],
			['{ArrowLeft}', 'Power → Homes, 70'],
			['{ArrowLeft}', 'Power, 100'],
			['{ArrowLeft}', 'Gas → Power, 60'],
			['{Home}', 'Gas, 60']
		]) {
			await userEvent.keyboard(key);
			expect(focusedName(), key).toBe(name);
			expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		}
	});

	it('shows the node or the band under the pointer in the tooltip', async () => {
		await render(SankeyTest, { sankey: { nodeWidth: 10, padding: 0 } });
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 100, y: 180 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Sun → Power']);
		await userEvent.hover(svg, { position: { x: 200, y: 30 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['Power']);
	});

	it('shows the band that the user sees when two bands cover the pointer', async () => {
		// The link from a to c skips a column, thus it goes under the link from b to c.
		await render(SankeyTest, {
			data: [
				{ from: 'a', to: 'b', amount: 10 },
				{ from: 'b', to: 'c', amount: 10 },
				{ from: 'a', to: 'c', amount: 10 }
			],
			sankey: { nodeWidth: 10, padding: 0 }
		});
		const svg = document.querySelector('svg')!;
		const bands = [...document.querySelectorAll<SVGPathElement>('[data-links] [data-point]')];
		// The first place, away from the nodes, where more than one band is.
		let place: [number, number, SVGPathElement[]] | undefined;
		for (let y = 1; y < 200 && !place; y += 2) {
			for (let x = 250; x < 350 && !place; x += 2) {
				// Three pixels from every edge, thus a rounding of the shape does not change the place.
				const covering = bands.filter((band) =>
					[
						[0, 0],
						[3, 0],
						[-3, 0],
						[0, 3],
						[0, -3]
					].every(([dx, dy]) => band.isPointInFill(new DOMPoint(x + dx, y + dy)))
				);
				if (covering.length > 1) place = [x, y, covering];
			}
		}
		expect(place, 'two bands cover one place').toBeDefined();
		const [x, y, covering] = place!;
		// A band that is later in the document is drawn over the others.
		const top = covering.at(-1)!.getAttribute('aria-label')!.split(',')[0];
		await userEvent.hover(svg, { position: { x, y } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual([top]);
	});

	it('puts the text of the last column before its node', async () => {
		await render(SankeyTest);
		const labels = [...document.querySelectorAll('[data-node-labels] text')];
		expect(labels.map((text) => [text.textContent, text.getAttribute('text-anchor')])).toEqual([
			['Gas', 'start'],
			['Sun', 'start'],
			['Power', 'start'],
			['Homes', 'end'],
			['Trains', 'end']
		]);
	});

	it('warns about a loop, and draws the other links', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		await render(SankeyTest, {
			data: [
				{ from: 'a', to: 'b', amount: 1 },
				{ from: 'b', to: 'a', amount: 1 }
			]
		});
		expect(warn.mock.calls.flat().join()).toContain('Chart.Sankey: 1 links are not in the chart');
		expect(points()).toHaveLength(3);
		warn.mockRestore();
	});

	it.each([
		['no rows', [], 0],
		['one link', [{ from: 'a', to: 'b', amount: 1 }], 3],
		[
			'rows without an amount or a node',
			[
				{ from: 'a', to: 'b', amount: 0 },
				{ from: 'a', to: 'b', amount: -1 },
				{ from: 'a', to: 'b', amount: null },
				{ from: 'a', to: 'b', amount: NaN },
				{ from: 'a', amount: 1 },
				{ to: 'a', amount: 1 }
			],
			0
		],
		['two links with the same nodes', Array(2).fill({ from: 'a', to: 'b', amount: 1 }), 4],
		[
			'huge and tiny amounts',
			[
				{ from: 'a', to: 'b', amount: 1.7e308 },
				{ from: 'a', to: 'c', amount: 1e-300 }
			],
			5
		]
	])('draws %s', async (_name, data, count) => {
		await render(SankeyTest, { data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(SankeyTest, { width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('keeps the focus on a node after an update', async () => {
		const screen = await render(SankeyTest);
		points()
			.find((p) => p.getAttribute('aria-label') === 'Homes, 70')!
			.focus();
		await screen.rerender({
			data: [
				{ from: 'Sun', to: 'Power', amount: 10 },
				{ from: 'Power', to: 'Homes', amount: 10 }
			]
		});
		await tick();
		expect(focusedName()).toBe('Homes, 10');
	});

	it('draws 1,000 links', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({
			from: `a${i % 40}`,
			to: `b${i % 37}`,
			amount: 1 + (i % 9)
		}));
		await render(SankeyTest, { data });
		expect(points()).toHaveLength(1077);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(SankeyTest);
		expect(await axeViolations()).toBe('');
	});

	it('does not let a long press select the labels', async () => {
		// A finger that stays on a sankey selects the word that is near it, and the system shows its handles.
		await render(SankeyTest);
		const group = document.querySelector('[data-node-labels]')!;
		expect(group.querySelector('text')).not.toBeNull();
		// WebKit has the prefixed name only.
		const style = getComputedStyle(group);
		expect(style.userSelect ?? style.webkitUserSelect).toBe('none');
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/sankey/sankey-test.svelte', SankeyTest);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.server).toContain('Gas → Power, 60');
		expect(result.difference).toBe('');
	}, 120_000);
});
