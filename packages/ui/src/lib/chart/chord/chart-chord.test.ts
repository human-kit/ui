import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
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
import ChordTest from './chord-test.svelte';

const shapesOf = (group: string) =>
	[...document.querySelectorAll(`[data-${group}] [data-point]`)].map((p) => p.getAttribute('d'));

/** A circle with a radius of 100 pixels, and a ring of 10 pixels. */
const EXACT = { nodeWidth: 10, padding: 0, labels: false };

describe('Chart.Chord', () => {
	it('draws an arc for each node and a ribbon for each link', async () => {
		// 12 units on the circle, thus a unit is 30 degrees: North 4, South 5 and West 3 units.
		await render(ChordTest, { chord: EXACT });
		expect(document.querySelector('[data-mark="chord"]')!.getAttribute('transform')).toBe(
			'translate(200,100)'
		);
		// 0 to 120 degrees, 120 to 270 degrees and 270 to 360 degrees.
		expect(shapesOf('nodes')).toEqual([
			'M0,-100A100,100 0 0 1 86.6,50L77.94,45A90,90 0 0 0 0,-90Z',
			'M86.6,50A100,100 0 0 1 -100,0L-90,0A90,90 0 0 0 77.94,45Z',
			'M-100,0A100,100 0 0 1 0,-100L0,-90A90,90 0 0 0 -90,0Z'
		]);
		// North to South: from 30 to 120 degrees, and from 120 to 210 degrees.
		expect(shapesOf('links')[0]).toBe(
			'M45,-77.94A90,90 0 0 1 77.94,45Q0,0 77.94,45A90,90 0 0 1 -45,77.94Q0,0 45,-77.94Z'
		);
	});

	it('has the two amounts in the name of a node, and the two nodes in the name of a link', async () => {
		await render(ChordTest, { chord: { valueLabel: 'People' } });
		expect(names().sort()).toEqual([
			'North → South, People 3',
			'North, Out 3, In 1',
			'South → West, People 2',
			'South, Out 2, In 3',
			'West → North, People 1',
			'West, Out 1, In 2'
		]);
		expect(table()).toEqual([
			['from', 'to', 'People'],
			['North', 'South', '3'],
			['South', 'West', '2'],
			['West', 'North', '1']
		]);
	});

	it('uses the names of the amounts from `valueLabels`', async () => {
		await render(ChordTest, { chord: { valueLabels: { out: 'Salidas', in: 'Entradas' } } });
		expect(names()).toContain('North, Salidas 3, Entradas 1');
	});

	it('goes around the circle and along the links with the arrow keys', async () => {
		await render(ChordTest, {
			data: [
				{ from: 'North', to: 'South', people: 3 },
				{ from: 'North', to: 'West', people: 2 }
			]
		});
		await userEvent.keyboard('{Tab}');
		expect(focusedName()).toBe('North, Out 5, In 0');
		for (const [key, name] of [
			['{ArrowLeft}', 'North, Out 5, In 0'],
			['{ArrowUp}', 'North, Out 5, In 0'],
			['{ArrowRight}', 'South, Out 0, In 3'],
			['{ArrowRight}', 'West, Out 0, In 2'],
			['{ArrowRight}', 'West, Out 0, In 2'],
			['{ArrowDown}', 'North → West, 2'],
			['{ArrowDown}', 'West, Out 0, In 2'],
			['{ArrowDown}', 'North → West, 2'],
			['{ArrowUp}', 'North, Out 5, In 0'],
			['{ArrowDown}', 'North → West, 2'],
			['{ArrowRight}', 'North → South, 3'],
			['{ArrowRight}', 'North → South, 3'],
			['{ArrowDown}', 'South, Out 0, In 3'],
			['{Home}', 'North, Out 5, In 0']
		]) {
			await userEvent.keyboard(key);
			expect(focusedName(), key).toBe(name);
			expect(points().filter((p) => p.getAttribute('tabindex') === '0')).toHaveLength(1);
		}
	});

	it('shows the node or the ribbon under the pointer in the tooltip', async () => {
		await render(ChordTest, { chord: EXACT });
		const svg = document.querySelector('svg')!;
		// The ring at 45 degrees, then a position near the ring at 75 degrees, which is in the ribbon
		// from North to South only. Then the ribbon from South to West, at 240 degrees.
		const at = (r: number, degrees: number) => ({
			x: 200 + r * Math.sin((degrees * Math.PI) / 180),
			y: 100 - r * Math.cos((degrees * Math.PI) / 180)
		});
		await userEvent.hover(svg, { position: at(95, 45) });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['North']);
		expect(texts('[data-tooltip-value]')).toEqual(['Out 3', 'In 1']);
		await userEvent.hover(svg, { position: at(75, 75) });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['North → South']);
		await userEvent.hover(svg, { position: at(75, 240) });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['South → West']);
	});

	it('finds a thin ribbon near the pointer', async () => {
		// With gaps of 40 pixels, the thin ribbon is the vertical line in the center. Below the
		// center, the nearest thick ribbon starts at 157 degrees.
		await render(ChordTest, {
			chord: { ...EXACT, padding: 40 },
			data: [
				{ from: 'a', to: 'b', people: 1000 },
				{ from: 'c', to: 'd', people: 1000 },
				{ from: 'a', to: 'c', people: 0.01 }
			]
		});
		const svg = document.querySelector('svg')!;
		await userEvent.hover(svg, { position: { x: 204, y: 180 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['a → c']);
	});

	it('finds a wide ribbon far from its edges', async () => {
		// The one ribbon fills the circle.
		await render(ChordTest, { chord: EXACT, data: [{ from: 'a', to: 'b', people: 5 }] });
		const svg = document.querySelector('svg')!;
		for (const [x, y] of [
			[260, 100],
			[140, 100],
			[200, 60]
		]) {
			await userEvent.unhover(svg);
			await userEvent.hover(svg, { position: { x, y } });
			await expect
				.poll(() => texts('[data-tooltip-key]'), { message: `${x},${y}` })
				.toEqual(['a → b']);
		}
	});

	it('finds the ribbon that is on top of the other ones', async () => {
		await render(ChordTest, {
			chord: EXACT,
			// The first link puts the nodes in the order a, b, c and d, thus the two wide ribbons cross.
			data: [
				{ from: 'a', to: 'b', people: 0.01 },
				{ from: 'a', to: 'c', people: 5 },
				{ from: 'b', to: 'd', people: 5 }
			]
		});
		const svg = document.querySelector('svg')!;
		const over = document.elementFromPoint(
			svg.getBoundingClientRect().left + 203,
			svg.getBoundingClientRect().top + 102
		)!;
		// The two ribbons have this position, and the browser draws the last one on top.
		const at = new DOMPoint(3, 2);
		const ribbons = [
			...document.querySelectorAll<SVGPathElement>('[data-links] [data-point]')
		].filter((ribbon) => ribbon.isPointInFill(at));
		expect(ribbons).toHaveLength(2);
		expect(over).toBe(ribbons[1]);
		await userEvent.hover(svg, { position: { x: 203, y: 102 } });
		await expect.poll(() => texts('[data-tooltip-key]')).toHaveLength(1);
		expect(over.getAttribute('aria-label')).toContain(texts('[data-tooltip-key]')[0]);
	});

	it('puts the tooltip of a ribbon at the middle of its curve', async () => {
		await render(ChordTest, { chord: EXACT });
		await userEvent.keyboard('{Tab}{ArrowDown}');
		expect(focusedName()).toContain('North → South');
		await expect.poll(() => texts('[data-tooltip-key]')).toEqual(['North → South']);
		// The ends are at 30 to 120 degrees and at 120 to 210 degrees. The curve between their middles
		// has its control point at the center, thus its middle is at a quarter of their sum.
		const tooltip = document.querySelector<HTMLElement>('[data-tooltip]')!;
		expect(parseFloat(tooltip.style.left)).toBeCloseTo(227.6, 0);
		expect(parseFloat(tooltip.style.top)).toBeCloseTo(115.9 - 8, 0);
	});

	it('puts each label on its side of the circle', async () => {
		await render(ChordTest);
		const labels = [...document.querySelectorAll('[data-node-labels] text')];
		// The middles of the arcs are at 60, 195 and 315 degrees, before the gaps.
		expect(labels.map((text) => [text.textContent, text.getAttribute('text-anchor')])).toEqual([
			['North', 'start'],
			['South', 'end'],
			['West', 'end']
		]);
	});

	it('gives the two amounts to a label function', async () => {
		await render(ChordTest, {
			chord: { labels: ({ name, out, in: into }) => `${name} ${out - into}` }
		});
		expect(texts('[data-node-labels] text')).toEqual(['North 2', 'South -1', 'West -1']);
	});

	it.each([
		['no rows', [], 0],
		['one link', [{ from: 'a', to: 'b', people: 1 }], 3],
		['a link of a node with itself', [{ from: 'a', to: 'a', people: 1 }], 2],
		[
			'a loop',
			[
				{ from: 'a', to: 'b', people: 1 },
				{ from: 'b', to: 'a', people: 1 }
			],
			4
		],
		[
			'rows without an amount or a node',
			[
				{ from: 'a', to: 'b', people: 0 },
				{ from: 'a', to: 'b', people: -1 },
				{ from: 'a', to: 'b', people: null },
				{ from: 'a', to: 'b', people: NaN },
				{ from: 'a', people: 1 },
				{ to: 'a', people: 1 }
			],
			0
		],
		['two links with the same nodes', Array(2).fill({ from: 'a', to: 'b', people: 1 }), 4],
		[
			'huge and tiny amounts',
			[
				{ from: 'a', to: 'b', people: 1.7e308 },
				{ from: 'a', to: 'c', people: 1e-300 }
			],
			5
		]
	])('draws %s', async (_name, data, count) => {
		await render(ChordTest, { data });
		expect(points()).toHaveLength(count);
		expect(broken()).toEqual([]);
	});

	it.each([0, 1, 16])('has no broken geometry at %d pixels', async (size) => {
		await render(ChordTest, { width: size, height: size });
		expect(broken()).toEqual([]);
	});

	it('keeps the focus on a node after an update', async () => {
		const screen = await render(ChordTest);
		points()
			.find((p) => p.getAttribute('aria-label') === 'West, Out 1, In 2')!
			.focus();
		await screen.rerender({ data: [{ from: 'West', to: 'East', people: 10 }] });
		await tick();
		expect(focusedName()).toBe('West, Out 10, In 0');
	});

	it('draws 1,000 links', async () => {
		const data = Array.from({ length: 1000 }, (_, i) => ({
			from: `n${i % 40}`,
			to: `n${i % 37}`,
			people: 1 + (i % 9)
		}));
		await render(ChordTest, { data });
		expect(points()).toHaveLength(1040);
		expect(broken()).toEqual([]);
	});

	it('has no accessibility violation', async () => {
		await render(ChordTest);
		expect(await axeViolations()).toBe('');
	});

	it('does not let a long press select the labels', async () => {
		// A finger that stays on a chord selects the word that is near it, and the system shows its handles.
		await render(ChordTest);
		const group = document.querySelector('[data-node-labels]')!;
		expect(group.querySelector('text')).not.toBeNull();
		// WebKit has the prefixed name only.
		const style = getComputedStyle(group);
		expect(style.userSelect ?? style.webkitUserSelect).toBe('none');
	});

	it('makes the circle smaller for a long name of a node', async () => {
		const data = [
			{ from: 'North', to: 'South', people: 3 },
			{ from: 'South', to: 'Western region', people: 2 },
			{ from: 'Western region', to: 'North', people: 1 }
		];
		await render(ChordTest, { data, width: 300, height: 300 });
		for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
		const svg = document.querySelector('svg')!.getBoundingClientRect();
		const all = [...document.querySelectorAll('[data-node-labels] text')];
		expect(all.map((text) => text.getAttribute('visibility'))).toEqual(all.map(() => null));
		for (const text of all) {
			// Not the box of the element: a browser can make it larger than the text.
			const { x, width } = (text as SVGTextElement).getBBox();
			const left = (text as SVGTextElement).getScreenCTM()!.e + x - svg.left;
			expect(left, text.textContent!).toBeGreaterThanOrEqual(-0.5);
			expect(left + width, text.textContent!).toBeLessThanOrEqual(svg.width + 0.5);
		}
	});

	it('hydrates the server markup without a warning', async () => {
		const result = await hydration('src/lib/chart/chord/chord-test.svelte', ChordTest);
		expect(result.warnings).toEqual([]);
		expect(result.kept).toBe(true);
		expect(result.server).toContain('North → South, 3');
		expect(result.difference).toBe('');
	}, 120_000);
});
