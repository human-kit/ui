import { tick } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import PlacementTest from './placement-test.svelte';

type Box = { left: number; top: number; right: number; bottom: number };
type Mode = 'mouse' | 'touch' | 'keyboard';

// The highest points are the first, the middle and the last, and the lowest are next to them.
const PEAKS = [100, 0, 60, 100, 60, 0, 100];
// A card with the padding of a page, as a demo or a panel has.
const CARD = 'overflow: hidden; margin: 24px; padding: 16px; border: 1px solid';
/** Half of the end of a finger, in pixels. */
const FINGER = 20;

const points = () => [...document.querySelectorAll<SVGElement>('[data-point]')];
const tooltip = () => document.querySelector<HTMLElement>('[data-tooltip]')!;
const plot = () => document.querySelector<SVGSVGElement>('svg[data-plot]')!;
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** The middle of the end of the value of a point: the top of a bar, the middle of a dot. */
function anchorOf(point: Element, mark: string) {
	const box = point.getBoundingClientRect();
	return {
		x: mark === 'horizontal' ? box.right - 2 : (box.left + box.right) / 2,
		y: mark === 'bar' ? box.top + 2 : (box.top + box.bottom) / 2
	};
}

function press(type: string, x: number, y: number, pointerType: string) {
	plot().dispatchEvent(
		new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerType })
	);
}

/** Opens the tooltip on a point. It gives the box that the finger hides. */
async function open(index: number, mode: Mode, mark: string): Promise<Box | null> {
	if (mode === 'keyboard') {
		if (!index) points()[0].focus();
		await userEvent.keyboard(index ? '{ArrowRight}' : '{Home}');
		await tick();
		return null;
	}
	const { x, y } = anchorOf(points()[index], mark);
	press(mode === 'touch' ? 'pointerdown' : 'pointermove', x, y, mode);
	await tick();
	if (mode === 'mouse') return null;
	return { left: x - FINGER, top: y - FINGER, right: x + FINGER, bottom: y + FINGER };
}

const overlap = (a: Box, b: Box) =>
	Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
	Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;

/** The boxes that can hide a part of the tooltip: the window and each ancestor that clips. */
function clips(): Box[] {
	const { clientWidth, clientHeight } = document.documentElement;
	const out: Box[] = [{ left: 0, top: 0, right: clientWidth, bottom: clientHeight }];
	for (let node = tooltip().parentElement; node; node = node.parentElement) {
		if (node === document.body || getComputedStyle(node).overflow === 'visible') continue;
		const box = node.getBoundingClientRect();
		const [left, top] = [box.left + node.clientLeft, box.top + node.clientTop];
		out.push({ left, top, right: left + node.clientWidth, bottom: top + node.clientHeight });
	}
	return out;
}

/** Whether a side of the point has room for the tooltip out of the finger, with some to spare. */
function hasRoom(busy: Box): boolean {
	const { width, height } = tooltip().getBoundingClientRect();
	const figure = document.querySelector('figure')!.getBoundingClientRect();
	const all = clips();
	const left = Math.max(figure.left, ...all.map((clip) => clip.left));
	const right = Math.min(figure.right, ...all.map((clip) => clip.right));
	const top = Math.max(...all.map((clip) => clip.top));
	const bottom = Math.min(...all.map((clip) => clip.bottom));
	return (
		Math.max(busy.left - left, right - busy.right) > width + 16 ||
		Math.max(busy.top - top, bottom - busy.bottom) > height + 16
	);
}

/** What is wrong with the place of the tooltip, as text, or an empty text. */
function wrong(point: Element, finger: Box | null): string {
	const box = tooltip().getBoundingClientRect();
	const out: string[] = [];
	for (const clip of clips()) {
		if (box.left < clip.left - 0.5) out.push(`cut ${clip.left - box.left} at the left`);
		if (box.top < clip.top - 0.5) out.push(`cut ${clip.top - box.top} at the top`);
		if (box.right > clip.right + 0.5) out.push(`cut ${box.right - clip.right} at the right`);
		if (box.bottom > clip.bottom + 0.5) out.push(`cut ${box.bottom - clip.bottom} at the bottom`);
	}
	const shape = point.getBoundingClientRect();
	const busy = {
		left: Math.min(shape.left, finger?.left ?? Infinity),
		top: Math.min(shape.top, finger?.top ?? Infinity),
		right: Math.max(shape.right, finger?.right ?? -Infinity),
		// The hand below the finger.
		bottom: Math.max(shape.bottom, (finger?.bottom ?? -Infinity) + 28)
	};
	// Only without room on any side can it cover the point.
	if (hasRoom(busy)) {
		if (overlap(box, shape)) out.push('covers the point');
		if (finger && overlap(box, finger)) out.push('is under the finger');
	}
	return out.join(', ');
}

afterEach(() => page.viewport(1280, 720));

describe('the place of Chart.Tooltip', () => {
	for (const width of [360, 390, 1280]) {
		for (const mode of ['mouse', 'touch', 'keyboard'] as const) {
			for (const mark of ['line', 'bar', 'horizontal'] as const) {
				it(`shows all of it at each ${mark} point, by ${mode}, at ${width} px`, async () => {
					await page.viewport(width, 720);
					const problems: string[] = [];
					for (const dir of ['ltr', 'rtl'] as const) {
						// The last one is wider than half of the chart on a phone.
						for (const size of [60, 100, 190]) {
							const { unmount } = await render(PlacementTest, {
								values: PEAKS,
								mark,
								dir,
								tooltip: size,
								box: CARD
							});
							await frame();
							for (let i = 0; i < PEAKS.length; i++) {
								const finger = await open(i, mode, mark);
								const first = tooltip().getBoundingClientRect();
								const problem = wrong(points()[i], finger);
								if (problem) problems.push(`${dir} ${size} px, point ${i}: ${problem}`);
								// The first frame has the final place.
								await frame();
								const last = tooltip().getBoundingClientRect();
								if (Math.abs(first.left - last.left) + Math.abs(first.top - last.top) > 0.5)
									problems.push(`${dir} ${size} px, point ${i}: moves after the first frame`);
							}
							unmount();
						}
					}
					expect(problems).toEqual([]);
				});
			}
		}
	}

	it('is above the point when there is room', async () => {
		await render(PlacementTest, { values: [50, 50, 50], box: CARD });
		await frame();
		await open(1, 'mouse', 'line');
		const point = anchorOf(points()[1], 'line');
		const box = tooltip().getBoundingClientRect();
		expect(box.bottom).toBeCloseTo(point.y - 8, 0);
		expect((box.left + box.right) / 2).toBeCloseTo(point.x, 0);
	});

	// Firefox and WebKit give the corner of the plot as the place of a shape without a size, thus the
	// attributes say where it is.
	it.each(['area', 'bar'] as const)('is above a shape without a size: %s', async (mark) => {
		// Different heights: the place of a shape has a rounding error, and it must not count.
		for (const low of [-50, -43, -37, -29, -23, -17, -13]) {
			const { unmount } = await render(PlacementTest, {
				values: [50, 0, 60],
				mark,
				low,
				tooltip: 30,
				box: CARD
			});
			await frame();
			const { left, top } = plot().getBoundingClientRect();
			const at = (name: string) => Number(points()[1].getAttribute(name));
			const x = left + (mark === 'area' ? at('cx') : at('x') + at('width') / 2);
			const y = top + (mark === 'area' ? at('cy') : at('y'));
			press('pointermove', x, y, 'mouse');
			await tick();
			const box = tooltip().getBoundingClientRect();
			expect(y - box.bottom, `from ${low}`).toBeCloseTo(8, 0);
			expect((box.left + box.right) / 2, `from ${low}`).toBeCloseTo(x, 0);
			unmount();
		}
	});

	it('is above a horizontal bar, and below the end of a negative one', async () => {
		const { unmount } = await render(PlacementTest, {
			values: [40, 60],
			mark: 'horizontal',
			box: CARD
		});
		await frame();
		await open(1, 'mouse', 'horizontal');
		let bar = points()[1].getBoundingClientRect();
		expect(tooltip().getBoundingClientRect().bottom).toBeCloseTo(bar.top - 8, 0);
		unmount();

		await render(PlacementTest, { values: [60, -40, 60], low: -100, mark: 'bar', box: CARD });
		await frame();
		await open(1, 'mouse', 'bar');
		bar = points()[1].getBoundingClientRect();
		expect(tooltip().getBoundingClientRect().top).toBeCloseTo(bar.bottom + 8, 0);
	});

	it('starts above again each time that it opens', async () => {
		// The second point has room above, but not enough to come back from another side.
		await render(PlacementTest, { values: [100, 70, 60], title: false, box: CARD });
		await frame();
		await open(0, 'mouse', 'line');
		expect(tooltip().getBoundingClientRect().bottom).toBeGreaterThan(
			anchorOf(points()[0], 'line').y
		);
		press('pointerleave', 0, 0, 'mouse');
		await expect.poll(() => tooltip()).toBeNull();
		await open(1, 'mouse', 'line');
		expect(tooltip().getBoundingClientRect().bottom).toBeLessThan(anchorOf(points()[1], 'line').y);
	});

	it('goes past the top of the figure when nothing cuts it there', async () => {
		await render(PlacementTest, {
			values: [100, 100, 100],
			title: false,
			box: 'padding-top: 80px'
		});
		await frame();
		await open(1, 'mouse', 'line');
		const box = tooltip().getBoundingClientRect();
		expect(box.bottom).toBeCloseTo(anchorOf(points()[1], 'line').y - 8, 0);
		expect(box.top).toBeLessThan(document.querySelector('figure')!.getBoundingClientRect().top);
	});

	it('stays in the part of the chart that a scrolled box shows', async () => {
		await render(PlacementTest, {
			values: [100, 80, 60, 40, 100, 100, 100],
			mark: 'bar',
			box: 'overflow: auto; height: 150px; width: 300px'
		});
		await frame();
		const box = document.querySelector<HTMLElement>('[data-box]')!;
		box.scrollTop = 60;
		await frame();
		await open(1, 'mouse', 'bar');
		expect(wrong(points()[1], null)).toBe('');
	});

	it('stays in the window when the page scrolled', async () => {
		await render(PlacementTest, { values: PEAKS, box: 'padding: 400px 0 900px' });
		await frame();
		window.scrollTo(0, plot().getBoundingClientRect().top + window.scrollY - 10);
		try {
			await frame();
			for (const index of [0, 3, 6]) {
				await open(index, 'mouse', 'line');
				expect(wrong(points()[index], null)).toBe('');
			}
		} finally {
			window.scrollTo(0, 0);
		}
	});

	it('covers the point only when no side has room, and shows all of it', async () => {
		await render(PlacementTest, {
			values: [50, 50, 50],
			tooltip: 180,
			title: false,
			box: 'overflow: hidden; width: 200px; height: 80px'
		});
		await frame();
		const box = document.querySelector<HTMLElement>('[data-box]')!;
		box.scrollTop = 70;
		await open(1, 'mouse', 'line');
		expect(wrong(points()[1], null)).toBe('');
	});

	it('chooses the side of a point with the size of its own tooltip', async () => {
		// The second point has room above for its tooltip, but not for the one of the first point.
		const values = [10, 75, 10];
		await render(PlacementTest, { values, heights: [120], title: false, box: CARD });
		await frame();
		await open(0, 'mouse', 'line');
		await frame();
		await open(1, 'mouse', 'line');
		// Also before the browser reports the new size.
		const above = () => tooltip().getBoundingClientRect().bottom - anchorOf(points()[1], 'line').y;
		expect(above()).toBeCloseTo(-8, 0);
		await frame();
		expect(above()).toBeCloseTo(-8, 0);
	});

	it('keeps its side while the pointer moves along points at the limit', async () => {
		// The heights of the points are a few pixels around the height that has just enough room.
		const values = Array.from({ length: 24 }, (_, i) => 83 + ((i * 7) % 5) * 1.5);
		await render(PlacementTest, { values, tooltip: 40, title: false, box: CARD });
		await frame();
		const sides: string[] = [];
		for (let i = 0; i < values.length; i++) {
			await open(i, 'mouse', 'line');
			const box = tooltip().getBoundingClientRect();
			const { y } = anchorOf(points()[i], 'line');
			const side = box.bottom < y ? 'above' : box.top > y ? 'below' : 'side';
			if (sides.at(-1) !== side) sides.push(side);
		}
		// One change at most: from above to the side that has room for all of them.
		expect(sides.length).toBeLessThanOrEqual(2);
	});

	it('is in its place in the frame of a point with wider content', async () => {
		await page.viewport(390, 720);
		await render(PlacementTest, { values: PEAKS, tooltip: 40, grow: 30, box: CARD });
		await frame();
		for (let i = 0; i < PEAKS.length; i++) {
			await open(i, 'mouse', 'line');
			await frame();
			expect(wrong(points()[i], null)).toBe('');
		}
	});

	it('stays away from the finger that drags, when it follows it', async () => {
		await page.viewport(360, 720);
		await render(PlacementTest, { values: PEAKS, mark: 'bar', follow: true, box: CARD });
		await frame();
		const area = plot().getBoundingClientRect();
		press('pointerdown', area.left + 20, area.top + 60, 'touch');
		for (let x = area.left + 20; x < area.right - 20; x += 6) {
			press('pointermove', x, area.top + 60, 'touch');
			await tick();
			if (!tooltip()) continue;
			const finger = {
				left: x - FINGER,
				top: area.top + 60 - FINGER,
				right: x + FINGER,
				bottom: area.top + 60 + FINGER
			};
			expect(overlap(tooltip().getBoundingClientRect(), finger)).toBe(false);
		}
	});
});
