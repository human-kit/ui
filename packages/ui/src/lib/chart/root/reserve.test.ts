import { flushSync, tick, type ComponentProps } from 'svelte';
import { afterEach, describe, expect, it, onTestFinished } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ChartContext } from './context.js';
import ReserveTest from './reserve-test.svelte';

const line = (side: string) => document.querySelector(`[data-axis="${side}"] [data-axis-line]`)!;
const xRange = () => ['x1', 'x2'].map((end) => Number(line('bottom').getAttribute(end)));

/** A chart, and the context of its root. */
async function chart(props: Omit<ComponentProps<typeof ReserveTest>, 'onstart'>) {
	let context!: ChartContext;
	const screen = await render(ReserveTest, {
		props: { ...props, onstart: (ctx) => (context = ctx) }
	});
	flushSync();
	await tick();
	return { context, screen };
}

let box: HTMLElement | null = null;
afterEach(() => box?.remove());

describe('the space around the plot', () => {
	it('does not turn the plot around when the labels are wider than the chart', async () => {
		await chart({ width: 120, tickText: () => 'one hundred thousand units' });
		const [from, to] = xRange();
		expect(to).toBe(from);
		// No mark goes back over the labels of the left axis.
		const path = document.querySelector('[data-mark] path')!.getAttribute('d')!;
		const xs = [...path.matchAll(/[ML](-?[\d.]+)/g)].map((match) => Number(match[1]));
		expect(Math.min(...xs)).toBeGreaterThanOrEqual(from);
	});

	// The height of the text decides whether the bottom margin moves too, and with it the side axes.
	// It is not the same with the fonts of each system, thus this has the two cases.
	it.each(['16px', '18px'])(
		'uses the measures of all of the axes together at the start, with text of %s',
		async (size) => {
			const css = document.head.appendChild(document.createElement('style'));
			css.textContent = `[data-chart] text { font-size: ${size} }`;
			onTestFinished(() => css.remove());
			const moves: string[] = [];
			const observer = new MutationObserver((records) => {
				for (const { target, attributeName } of records) {
					if (target === line('bottom')) moves.push(attributeName!);
					else if ((target as Element).matches('[data-axis-line]')) moves.push('other');
				}
			});
			observer.observe(document.body, { subtree: true, attributes: true });
			await chart({ width: 600, tickText: (value) => `${value} units` });
			await tick();
			observer.disconnect();
			// The left axis moves the start of the line, and the right axis its end: in one pass, thus
			// with no other move between them, and neither of the two moves again.
			const start = moves.lastIndexOf('x1');
			expect([moves[start + 1], moves.lastIndexOf('x2')], moves.join()).toEqual(['x2', start + 1]);
		}
	);

	it('does not turn the plot around with a margin larger than the chart', async () => {
		const { context } = await chart({ width: 300 });
		const part = context.reserve({ top: 150, right: 400, bottom: 150 });
		flushSync();
		const [from, to] = xRange();
		expect(to).toBe(from);
		const [bottom, top] = ['y1', 'y2'].map((end) => Number(line('left').getAttribute(end)));
		expect(bottom).toBe(top);
		part.unregister();
		flushSync();
		expect(xRange()[1]).toBeGreaterThan(200);
	});

	it('does not round the noise of a measure up to one more pixel', async () => {
		const { context } = await chart({ width: 600 });
		const part = context.reserve({ right: 60 });
		// The box of 60 px of a browser that keeps its boxes in short floats.
		part.update({ right: 60.00003 });
		flushSync();
		expect(xRange()[1]).toBe(540);
		// A real part of a pixel needs its pixel.
		part.update({ right: 60.02 });
		flushSync();
		expect(xRange()[1]).toBe(539);
		part.unregister();
	});

	it('forgets the needs of the last width when the width changes', async () => {
		const { context, screen } = await chart({ width: 600 });
		const part = context.reserve({ right: 60 });
		// The need flips more often than a chart that settles: from then on it only grows.
		for (let i = 0; i < 8; i++) part.update({ right: i % 2 ? 60 : 200 });
		part.update({ right: 60 });
		flushSync();
		expect(xRange()[1]).toBe(400);
		// The new width comes in the same pass, thus before the next microtask.
		void screen.rerender({ width: 500 });
		flushSync();
		part.update({ right: 60 });
		flushSync();
		expect(xRange()[1]).toBe(440);
		part.unregister();
	});

	// The root starts with a width of 320 px, and finds the width of its box in the same pass. In a
	// wide box, the last label of a plot of 320 px seems to have much space after it.
	it.each([260, 900])('comes from a measure of the plot in a box of %i px', async (size) => {
		// Only the last label asks for space. No other need changes, thus nothing measures again.
		const xText = (x: unknown) => (x === 10 ? 'ten thousand units' : `${x}`);
		const props = { vertical: false, xText };
		box = document.createElement('div');
		box.style.width = `${size}px`;
		document.body.append(box);
		const screen = await render(ReserveTest, { target: box, props });
		flushSync();
		await tick();
		const measured = xRange();
		const width = document.querySelector('[data-chart]')!.clientWidth;
		screen.unmount();
		await chart({ ...props, width });
		expect(measured).toEqual(xRange());
		expect(width - measured[1]).toBeGreaterThan(20);
	});
});
