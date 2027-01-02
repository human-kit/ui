import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { names, texts } from '../../test-utils/chart.js';
import PartsTest from '../area/parts-test.svelte';
import MarkTest from '../composition/mark-test.svelte';

const points = () => [...document.querySelectorAll<SVGCircleElement>('[data-point]')];
const tooltip = () => document.querySelector<HTMLElement>('[data-tooltip]');
const position = () => [parseFloat(tooltip()!.style.left), parseFloat(tooltip()!.style.top)];

/** Moves the pointer to a position in the plot, in pixels from its top left corner. */
async function hoverAt(x: number, y: number) {
	await userEvent.hover(document.querySelector('svg')!, { position: { x, y } });
	await tick();
}

describe('Chart.Tooltip', () => {
	it('stays at the point when it does not follow the pointer', async () => {
		await render(PartsTest);
		const point = points()[4];
		const [cx, cy] = [Number(point.getAttribute('cx')), Number(point.getAttribute('cy'))];
		await hoverAt(cx + 20, cy + 10);
		expect(position()[0]).toBeCloseTo(cx, 0);
	});

	it('moves with the pointer when it follows it', async () => {
		await render(PartsTest, { follow: true });
		const point = points()[4];
		const [cx, cy] = [Number(point.getAttribute('cx')), Number(point.getAttribute('cy'))];
		// The place of the pointer in the plot, from the event: the runner shows the page at a smaller
		// size, and Firefox and WebKit then put the pointer up to one pixel from the place asked for.
		const plot = document.querySelector('svg')!;
		let at = NaN;
		plot.addEventListener('pointermove', (event) => {
			at = event.clientX - plot.getBoundingClientRect().left;
		});
		await hoverAt(cx + 20, cy + 10);
		expect(Math.abs(at - (cx + 20))).toBeLessThan(2);
		expect(position()[0]).toBeCloseTo(at, 1);
		// The title is above the plot, in the figure that the tooltip is positioned in.
		const above =
			document.querySelector('svg')!.getBoundingClientRect().top -
			document.querySelector('figure')!.getBoundingClientRect().top;
		// Only along: at the height of the point, not of the pointer.
		expect(position()[1]).toBeCloseTo(above + cy - 8, 0);

		const before = at;
		await hoverAt(cx + 24, cy + 10);
		expect(at).toBeGreaterThan(before + 2);
		expect(position()[0]).toBeCloseTo(at, 1);
	});

	it('follows the pointer past the edges of the figure, in the width of the page', async () => {
		await render(PartsTest, { follow: true, wide: true });
		const figure = document.querySelector('figure')!.getBoundingClientRect();
		const point = points()[5];
		await hoverAt(Number(point.getAttribute('cx')), Number(point.getAttribute('cy')));
		const box = tooltip()!.getBoundingClientRect();
		// Wider than the figure, centred on the pointer near its right edge: it goes past the edge.
		expect(box.right).toBeGreaterThan(figure.right);
		expect(box.right).toBeLessThanOrEqual(document.documentElement.clientWidth + 0.5);
	});

	it('follows the pointer only as far as the box that cuts it', async () => {
		const { container } = await render(PartsTest, { follow: true, wide: true });
		container.style.cssText = 'overflow: hidden; width: 320px; padding: 0 10px';
		const clip = container.getBoundingClientRect();
		const point = points()[5];
		await hoverAt(Number(point.getAttribute('cx')), Number(point.getAttribute('cy')));
		expect(tooltip()!.getBoundingClientRect().right).toBeLessThanOrEqual(clip.right + 0.5);
	});

	it('keeps the tooltip of the focused point at the point when it follows the pointer', async () => {
		await render(PartsTest, { follow: true });
		// The pointer was in the plot and left it: the focus has no pointer to follow.
		await hoverAt(10, 10);
		await userEvent.unhover(document.querySelector('svg')!);
		await userEvent.hover(document.querySelector('figcaption')!);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		const point = points()[1];
		expect(position()[0]).toBeCloseTo(Number(point.getAttribute('cx')), 0);
	});

	it('goes with the keyboard from the point of a pointer that rests, and comes back to it', async () => {
		await render(PartsTest);
		const at = (i: number) => Number(points()[i].getAttribute('cx'));
		const cy = Number(points()[0].getAttribute('cy'));
		points()[0].focus();
		await hoverAt(at(0), cy);
		expect(position()[0]).toBeCloseTo(at(0), 0);

		await userEvent.keyboard('{ArrowRight}');
		await userEvent.keyboard('{ArrowRight}');
		expect(points()[2].hasAttribute('data-focus-visible')).toBe(true);
		expect(position()[0]).toBeCloseTo(at(2), 0);

		await hoverAt(at(0) + 2, cy);
		expect(position()[0]).toBeCloseTo(at(0), 0);
		await userEvent.hover(document.querySelector('figcaption')!);
		// Without the pointer, the tooltip is at the focused point again.
		expect(position()[0]).toBeCloseTo(at(2), 0);
	});

	it('closes when the focus goes from a point to another element in the plot', async () => {
		await render(PartsTest);
		const svg = document.querySelector('svg')!;
		const box = document.createElementNS(svg.namespaceURI, 'foreignObject');
		box.setAttribute('width', '40');
		box.setAttribute('height', '20');
		const button = document.createElement('button');
		box.append(button);
		svg.append(box);
		points()[0].focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(tooltip()).not.toBeNull();

		button.focus();
		await tick();
		expect(points()[1].hasAttribute('data-focused')).toBe(false);
		expect(points()[1].hasAttribute('data-focus-visible')).toBe(false);
		await expect.poll(() => tooltip()).toBeNull();
	});

	it('stays in its place while an animation of transform closes it', async () => {
		const style = document.createElement('style');
		style.textContent = `
			@keyframes out { to { transform: scale(0.9) } }
			[data-tooltip][data-exiting] { animation: out 400ms }
		`;
		document.head.append(style);
		try {
			await render(PartsTest);
			points()[0].focus();
			await userEvent.keyboard('{ArrowRight}');
			const open = tooltip()!.getBoundingClientRect();
			await userEvent.keyboard('{Escape}');
			const closing = tooltip()!.getBoundingClientRect();
			expect(closing.left + closing.width / 2).toBeCloseTo(open.left + open.width / 2, 0);
			expect(closing.bottom).toBeLessThanOrEqual(open.bottom + 0.5);
		} finally {
			style.remove();
		}
	});

	it('comes back when the user goes to a point while it closes', async () => {
		const style = document.createElement('style');
		style.textContent = `
			@keyframes out { to { opacity: 0 } }
			[data-tooltip][data-exiting] { animation: out 200ms }
		`;
		document.head.append(style);
		try {
			await render(PartsTest);
			points()[0].focus();
			await userEvent.keyboard('{ArrowRight}');
			await userEvent.keyboard('{Escape}');
			expect(tooltip()!.hasAttribute('data-exiting')).toBe(true);
			await userEvent.keyboard('{ArrowRight}');
			expect(tooltip()!.hasAttribute('data-exiting')).toBe(false);
			// Longer than the animation that would have removed it.
			await new Promise((resolve) => setTimeout(resolve, 300));
			expect(tooltip()!.textContent).toContain('Mar');
		} finally {
			style.remove();
		}
	});

	it('marks the opening for CSS, and closes after the animation of the closing', async () => {
		const style = document.createElement('style');
		style.textContent = `
			@keyframes out { to { opacity: 0 } }
			[data-tooltip][data-exiting] { animation: out 200ms }
		`;
		document.head.append(style);
		try {
			await render(PartsTest);
			points()[0].focus();
			await userEvent.keyboard('{ArrowRight}');
			// No animation opens it, thus the attribute of the opening goes at once.
			await new Promise((resolve) => setTimeout(resolve, 0));
			expect(tooltip()!.hasAttribute('data-entering')).toBe(false);

			await userEvent.keyboard('{Escape}');
			expect(tooltip()!.hasAttribute('data-exiting')).toBe(true);
			await expect.poll(() => tooltip(), { timeout: 1000 }).toBeNull();
		} finally {
			style.remove();
		}
	});
});

/** The lines of the tooltip of the first point, which the keyboard opens. */
async function linesOfFirst() {
	await userEvent.tab();
	await expect.poll(tooltip).not.toBeNull();
	return texts('[data-tooltip-value]');
}

describe('Chart.Tooltip values', () => {
	const rows = [
		{ k: 'a', v: 40 },
		{ k: 'b', v: 10 }
	];

	it.each([
		['Arc', '80%'],
		['Waffle', '80%'],
		// A funnel gives the share of the first stage.
		['Funnel', '100%']
	] as const)('has the share of a point of %s, as its name has', async (mark, share) => {
		await render(MarkTest, { mark, scales: { x: 'band' }, root: { data: rows, x: 'k', y: 'v' } });
		expect(await linesOfFirst()).toEqual(['40', share]);
	});

	const parts = [
		{ k: 'a', s: 'one', v: 15 },
		{ k: 'a', s: 'two', v: 45 }
	];
	const mosaic = (valueLabel?: string) => ({
		mark: 'Mosaic' as const,
		scales: { x: 'band' as const },
		markProps: { data: parts, x: 'k', y: 'v', series: 's', valueLabel },
		root: { data: [] }
	});

	it('names the series of a mark that gives its own texts', async () => {
		await render(MarkTest, mosaic());
		expect(await linesOfFirst()).toEqual(['one 15', '25%']);
		expect(texts('[data-tooltip-series]')).toEqual(['one']);
	});

	it('gives the series a line of its own when the first value has a label', async () => {
		await render(MarkTest, mosaic('People'));
		expect(await linesOfFirst()).toEqual(['one', 'People 15', '25%']);
	});
});

describe('a small part of a mark', () => {
	const data = [
		{ k: 'a', v: 99_999 },
		{ k: 'b', v: 1 }
	];
	const root = { data, x: 'k', y: 'v' };

	it.each(['Waffle', 'Funnel'] as const)('does not read 0%% on %s', async (mark) => {
		await render(MarkTest, { mark, scales: { x: 'band' }, root });
		expect(names()[1]).toBe('b, 1, 0.001%');
	});

	it('does not read 0% on Mosaic', async () => {
		const markProps = { data, x: () => 'all', y: 'v', series: 'k' };
		await render(MarkTest, {
			mark: 'Mosaic',
			scales: { x: 'band' },
			root: { data: [] },
			markProps
		});
		expect(names()[1]).toContain('0.001%');
	});

	it('does not read 0% on Treemap', async () => {
		const markProps = { data, key: 'k', value: 'v' };
		await render(MarkTest, { mark: 'Treemap', root: { data: [] }, markProps });
		expect(names()[1]).toBe('b, 1, 0.001%');
	});

	it('does not read 0 for a small value that has no scale', async () => {
		const markProps = { data: [{ k: 'a', v: 0.0004 }], key: 'k', value: 'v' };
		await render(MarkTest, { mark: 'Treemap', root: { data: [] }, markProps });
		expect(names()[0]).toBe('a, 0.0004, 100%');
	});
});
