import { flushSync, tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import XPlacesTest from './x-places-test.svelte';
import XTest from './x-test.svelte';

const plot = () => document.querySelector<SVGSVGElement>('svg[data-plot]')!;
const box = () => document.querySelector<HTMLElement>('[data-tooltip]');
const rule = () => document.querySelector<SVGLineElement>('[data-tooltip-rule]');
const key = () => box()?.querySelector('[data-tooltip-key]')?.textContent;
const rows = () =>
	[...(box()?.querySelectorAll('[data-tooltip-value]') ?? [])].map((row) =>
		row.textContent!.trim().replace(/\s+/g, ' ')
	);
const output = (name: string) => document.querySelector(`[data-${name}-series]`)!.textContent;

/** Sends a pointer event at a position in the plot, and waits for the box. */
async function send(type: string, x: number, y: number, pointerType = 'mouse') {
	const { left, top } = plot().getBoundingClientRect();
	const init = { bubbles: true, clientX: left + x, clientY: top + y, pointerType };
	plot().dispatchEvent(
		type === 'click' ? new MouseEvent(type, { ...init, detail: 1 }) : new PointerEvent(type, init)
	);
	flushSync();
	await tick();
	await new Promise((done) => requestAnimationFrame(done));
}

describe('Chart.Tooltip mode="x"', () => {
	it('shows all of the series at the nearest x, at any height', async () => {
		await render(XTest);
		for (const y of [2, 100, 198]) {
			await send('pointermove', 390, y);
			expect(key()).toBe('30');
			expect(rows()).toEqual(['A 1,000', 'B 20']);
		}
		// Far from each point: 90 pixels to the side.
		await send('pointermove', 290, 30);
		expect(key()).toBe('20');
	});

	it('asks only for the places of points that can be in the nearest row', async () => {
		const onPlace = vi.fn();
		await render(XPlacesTest, { onPlace });
		onPlace.mockClear();
		// Near the start of 1,000 points: the ones after it are farther and farther away.
		await send('pointermove', 20, 100);
		expect(key()).toBe('31');
		expect(onPlace.mock.calls.length).toBeLessThan(60);
	});

	it('leaves out a series without a value at that x', async () => {
		await render(XTest);
		await send('pointermove', 210, 100);
		expect(rows()).toEqual(['A 80', 'C 50']);
	});

	it('draws a rule at the x, behind the marks and without pointer events', async () => {
		await render(XTest);
		expect(rule()).toBeNull();
		await send('pointermove', 220, 100);
		expect(plot().firstElementChild).toBe(rule());
		expect(['x1', 'x2', 'y1', 'y2'].map((name) => Number(rule()!.getAttribute(name)))).toEqual([
			200, 200, 200, 0
		]);
		expect(getComputedStyle(rule()!).pointerEvents).toBe('none');
		await send('pointermove', 390, 100);
		expect(document.querySelectorAll('[data-tooltip-rule]')).toHaveLength(1);
		expect(rule()!.getAttribute('x1')).toBe('400');
		await send('pointerleave', 390, 100);
		expect(rule()).toBeNull();
	});

	it('draws the rule over the fills of an area, and behind the last points', async () => {
		await render(XTest, { mark: 'Area' });
		await send('pointermove', 220, 100);
		const follows = (a: Element, b: Element) =>
			!!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
		const areas = [...plot().querySelectorAll('[data-area]')];
		expect(areas).toHaveLength(3);
		for (const area of areas) expect(follows(area, rule()!)).toBe(true);
		expect(follows(rule()!, [...plot().querySelectorAll('[data-point]')].at(-1)!)).toBe(true);
	});

	it('puts the box beside the rule, at one height, and does not cover the rule', async () => {
		await render(XTest);
		await send('pointermove', 5, 150);
		const [at, first] = [plot().getBoundingClientRect(), box()!.getBoundingClientRect()];
		expect(first.left).toBeCloseTo(at.left + 8, 0);
		expect(first.top).toBeCloseTo(at.top, 0);
		// Another height of the pointer, with the same x: nothing moves.
		await send('pointermove', 5, 20);
		expect(box()!.getBoundingClientRect().toJSON()).toEqual(first.toJSON());
		// Without room on the right, it goes to the left.
		await send('pointermove', 398, 150);
		const last = box()!.getBoundingClientRect();
		expect(last.right).toBeCloseTo(at.left + 392, 0);
		expect(last.top).toBeCloseTo(at.top, 0);
	});

	it('aligns the values at the end', async () => {
		await render(XTest);
		await send('pointermove', 398, 100);
		const ends = [...box()!.querySelectorAll('[data-tooltip-value]')].map((row) => {
			const range = document.createRange();
			range.setStartAfter(row.lastElementChild!);
			range.setEndAfter(row.lastChild!);
			return range.getBoundingClientRect().right;
		});
		expect(ends[0]).toBeCloseTo(ends[1], 0);
		expect(
			getComputedStyle(box()!.querySelector('[data-tooltip-value]')!).fontVariantNumeric
		).toContain('tabular-nums');
	});

	it('does not write the focus, and a click selects the nearest point in 40 pixels', async () => {
		await render(XTest);
		await send('pointermove', 200, 195);
		expect(output('focused')).toBe('none');
		await send('click', 200, 120);
		expect(output('selected')).toBe('none');
		// 80 of 1,000 is 16 pixels from the bottom of the plot.
		await send('click', 200, 182);
		expect(output('selected')).toBe('A');
	});

	it('shows the series at the x of the focused point, and marks its row', async () => {
		await render(XTest);
		await userEvent.keyboard('{Tab}');
		expect(key()).toBe('10');
		expect(rows()).toEqual(['A 90', 'B 10']);
		const active = () =>
			[...box()!.querySelectorAll('[data-active]')].map((row) => row.getAttribute('data-series'));
		expect(active()).toEqual(['A']);
		await userEvent.keyboard('{ArrowDown}');
		expect(active()).toEqual(['B']);
		expect(rule()!.getAttribute('x1')).toBe('0');
		await userEvent.keyboard('{ArrowRight}');
		// B has no point at 20.
		expect(key()).toBe('30');
		await userEvent.keyboard('{Escape}');
		expect([box(), rule()]).toEqual([null, null]);
	});

	it('has the order of the legend, which is the one of a stack from the top down', async () => {
		await render(XTest, { mark: 'Bar' });
		await send('pointermove', 300, 5);
		expect(key()).toBe('two');
		expect(rows()).toEqual(['A 20', 'B 21']);
		const tops = [...document.querySelectorAll('[data-series] [data-point]')]
			.filter((point) => point.getAttribute('aria-label')!.includes('two'))
			.map((point) => point.getBoundingClientRect().top);
		expect(tops[0]).toBeLessThan(tops[1]);
	});

	it('has no rule for bars, and keeps the column free', async () => {
		await render(XTest, { mark: 'Bar' });
		await send('pointermove', 100, 5);
		expect(rule()).toBeNull();
		expect(box()!.getBoundingClientRect().left).toBeCloseTo(
			plot().getBoundingClientRect().left + 208,
			0
		);
	});

	it('goes along y for horizontal bars, and keeps the bar free', async () => {
		await render(XTest, { mark: 'Bar', horizontal: true });
		await send('pointermove', 390, 10);
		expect(key()).toBe('one');
		expect(rows()).toEqual(['A 10', 'B 11']);
		expect(rule()).toBeNull();
		const at = plot().getBoundingClientRect();
		expect(box()!.getBoundingClientRect().top).toBeCloseTo(at.top + 108, 0);
		await send('pointermove', 390, 190);
		expect(key()).toBe('two');
	});

	it('names the value of one series without a name', async () => {
		const data = [{ k: 1, s: '', v: 5 }];
		const screen = await render(XTest, { names: false, data, label: 'Price' });
		await send('pointermove', 100, 5);
		expect(rows()).toEqual(['Price 5']);
		await screen.rerender({ label: undefined });
		expect(rows()).toEqual(['5']);
	});

	it.each(['Dot', 'Arc'] as const)(
		'keeps the nearest point for a mark of points: %s',
		async (mark) => {
			await render(XTest, { mark });
			await send('pointermove', 100, 100);
			if (mark === 'Dot') {
				expect(box()).toBeNull();
				await send('pointermove', 200, 182);
				expect(rows()).toEqual(['A 80']);
			} else {
				// The point of a slice has its share on a second line.
				expect(rows()).toEqual(['A 20', '66.7%']);
			}
			expect(rule()).toBeNull();
		}
	);

	it('gives the points and the nearest one to a content of your own', async () => {
		const screen = await render(XTest, { custom: true });
		await send('pointermove', 5, 5);
		expect(box()!.textContent!.trim()).toBe('A: A 90, B 10');
		await send('pointermove', 5, 199);
		expect(box()!.textContent!.trim()).toBe('B: A 90, B 10');
		await screen.rerender({ mode: 'point' });
		await send('pointermove', 5, 199);
		expect(box()!.textContent!.trim()).toBe('B: B 10');
	});

	it('keeps the box when a finger slides, away from the finger', async () => {
		await render(XTest);
		await send('pointerdown', 5, 60, 'touch');
		expect(rows()).toEqual(['A 90', 'B 10']);
		expect(getComputedStyle(plot()).touchAction).toBe('pan-y pinch-zoom');
		await send('pointermove', 190, 5, 'touch');
		await send('pointerleave', 190, 5, 'touch');
		expect(key()).toBe('20');
		// The finger hides 24 pixels to its side.
		expect(box()!.getBoundingClientRect().left).toBeGreaterThanOrEqual(
			plot().getBoundingClientRect().left + 190 + 24
		);
	});

	it('stays closed at the same x after Escape, at each height', async () => {
		await render(XTest);
		await send('pointermove', 20, 5);
		expect(rows()).toEqual(['A 90', 'B 10']);
		await userEvent.keyboard('{Escape}');
		// The nearest point is now another one, but the box would be the same.
		await send('pointermove', 20, 199);
		expect(box()).toBeNull();
		await send('pointermove', 220, 199);
		expect(key()).toBe('20');
		await send('pointermove', 20, 199);
		expect(key()).toBe('10');
	});

	it('closes when the points go', async () => {
		const screen = await render(XTest);
		await send('pointermove', 5, 5);
		await screen.rerender({ data: [] });
		expect([box(), rule()]).toEqual([null, null]);
		await send('pointermove', 5, 5);
		expect(box()).toBeNull();
	});
});

// The rule of an area is in the group of a series, between the elements that the mark keeps.
describe('Chart.Tooltip mode="x" on an area, with the box open', () => {
	const DATA = ['A', 'B'].flatMap((s, j) =>
		[10, 20, 30, 40].map((k, i) => ({ k, s, v: 20 + 10 * ((i + j) % 3) }))
	);
	const points = () => [...plot().querySelectorAll<SVGCircleElement>('circle[data-point]')];
	const names = () => points().map((p) => p.getAttribute('aria-label'));
	const place = (p: Element) => [Number(p.getAttribute('cx')), Number(p.getAttribute('cy'))];
	const right = (selector: string) =>
		[...plot().querySelectorAll<SVGPathElement>(selector)].map((path) => {
			const { x, width } = path.getBBox();
			return Math.round(x + width);
		});

	it.each(['mouse', 'touch'])('selects the point of a %s click', async (pointerType) => {
		await render(XTest, { mark: 'Area', data: DATA });
		const [elements, before] = [points(), names()];
		// The third point of B, in the group that has the rule.
		for (const i of [6, 5]) {
			const [x, y] = place(elements[i]);
			await send('pointerdown', x, y, pointerType);
			await send('pointerup', x, y, pointerType);
			await send('click', x, y, pointerType);
			expect(rule()).not.toBeNull();
			expect(points()).toEqual(elements);
			expect(names()).toEqual(before);
			expect([...plot().querySelectorAll('[data-selected]')]).toEqual([elements[i]]);
		}
		expect(plot().querySelectorAll('path[data-point], path[id], path[tabindex]')).toHaveLength(0);
	});

	it('moves the focus and its ring to the next point with the keyboard', async () => {
		await render(XTest, { mark: 'Area', data: DATA });
		const elements = points();
		await userEvent.keyboard('{Tab}{ArrowDown}');
		for (const i of [5, 6, 7]) {
			await userEvent.keyboard('{ArrowRight}');
			await tick();
			expect(rule()).not.toBeNull();
			expect(points()).toEqual(elements);
			expect(document.activeElement).toBe(elements[i]);
			expect(elements[i].getAttribute('data-focus-visible')).toBe('true');
			expect(elements[i].getAttribute('r')).toBe('4');
			expect([...plot().querySelectorAll('[tabindex="0"]')]).toEqual([elements[i]]);
		}
		expect(plot().querySelectorAll('path[tabindex]')).toHaveLength(0);
	});

	it('draws the line with its area at a new size', async () => {
		const screen = await render(XTest, { mark: 'Area', data: DATA });
		const elements = points();
		await send('pointerdown', ...(place(elements[5]) as [number, number]), 'touch');
		for (const width of [600, 300]) {
			await screen.rerender({ width });
			await expect.poll(() => right('path[data-area]')).toEqual([width, width]);
			expect(right('path[data-line]')).toEqual([width, width]);
			expect(points()).toEqual(elements);
			expect(place(elements[7])[0]).toBe(width);
			expect(rule()!.hasAttribute('d')).toBe(false);
			// The rule stays between the fill and the line of the last series.
			expect(rule()!.previousElementSibling!.hasAttribute('data-area')).toBe(true);
			expect(rule()!.nextElementSibling!.hasAttribute('data-line')).toBe(true);
		}
	});

	it('takes new data, and leaves the groups as before when it closes', async () => {
		const screen = await render(XTest, { mark: 'Area', data: DATA });
		const groups = () =>
			[...plot().querySelectorAll('[data-mark="area"] > g')].map((g) =>
				[...g.children].map((child) => child.tagName)
			);
		const [before, elements, oldNames] = [groups(), points(), names()];
		await send('pointermove', ...(place(elements[5]) as [number, number]));
		// A new x at the end of each series, and then it goes away again.
		const more = [...DATA, { k: 50, s: 'A', v: 30 }, { k: 50, s: 'B', v: 20 }];
		await screen.rerender({ data: more });
		expect(rule()).not.toBeNull();
		expect(points()).toHaveLength(10);
		expect(points().filter((_, i) => i % 5 < 4)).toEqual(elements);
		expect(names().slice(5)).toEqual([...oldNames.slice(4), '50, B, 20']);
		await screen.rerender({ data: DATA });
		expect(points()).toEqual(elements);
		expect(names()).toEqual(oldNames);
		await send('pointerleave', 0, 0);
		expect(rule()).toBeNull();
		expect(groups()).toEqual(before);
	});
});
