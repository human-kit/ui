import { flushSync, tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import XTest from './x-test.svelte';

const plot = () => document.querySelector<SVGSVGElement>('svg[data-plot]')!;
const text = () =>
	document.querySelector('[data-tooltip]')?.textContent?.trim().replace(/\s+/g, ' ') ?? null;

/** Sends a pointer event at a position in the plot, and waits for the box. */
async function send(type: string, x: number, y: number, pointerType = 'mouse') {
	const { left, top } = plot().getBoundingClientRect();
	const init = { bubbles: true, clientX: left + x, clientY: top + y, pointerType };
	plot().dispatchEvent(new PointerEvent(type, init));
	flushSync();
	await tick();
}

// The points of A are at (0, 182), (200, 184) and (400, 0). The ones of C and B are near.
describe('Chart.Tooltip after Escape', () => {
	it('stays closed at the same point, and opens at another one', async () => {
		render(XTest, { mode: 'point' });
		await userEvent.keyboard('{Tab}');
		await send('pointermove', 200, 184);
		expect(text()).toBe('20 A 80');
		await userEvent.keyboard('{Escape}');
		expect(text()).toBeNull();
		await send('pointermove', 202, 183);
		await send('pointermove', 199, 180);
		expect(text()).toBeNull();
		await send('pointermove', 395, 4);
		expect(text()).toBe('30 A 1,000');
	});

	it('opens at the same point after the pointer leaves the point or the plot', async () => {
		render(XTest, { mode: 'point' });
		await userEvent.keyboard('{Tab}');
		for (const leave of [
			() => send('pointermove', 200, 40),
			async () => {
				await send('pointerleave', 200, 210);
				await send('pointerenter', 200, 199);
			}
		]) {
			await send('pointermove', 200, 184);
			await userEvent.keyboard('{Escape}');
			expect(text()).toBeNull();
			await leave();
			expect(text()).toBeNull();
			await send('pointermove', 200, 184);
			expect(text()).toBe('20 A 80');
		}
	});

	it('opens for a new tap at the same point', async () => {
		render(XTest, { mode: 'point' });
		await userEvent.keyboard('{Tab}');
		const tap = async () => {
			for (const type of ['enter', 'down', 'up', 'leave']) {
				await send(`pointer${type}`, 200, 184, 'touch');
			}
		};
		await tap();
		expect(text()).toBe('20 A 80');
		await userEvent.keyboard('{Escape}');
		expect(text()).toBeNull();
		await tap();
		expect(text()).toBe('20 A 80');
	});

	it('stays closed at the same x with mode="x", at each height', async () => {
		render(XTest);
		await userEvent.keyboard('{Tab}');
		await send('pointermove', 20, 5);
		expect(text()).toBe('10 A 90 B 10');
		await userEvent.keyboard('{Escape}');
		// The nearest point is now another one, but the box would be the same.
		await send('pointermove', 20, 199);
		expect(text()).toBeNull();
		await send('pointermove', 220, 199);
		expect(text()).toBe('20 A 80 C 50');
		await send('pointermove', 20, 199);
		expect(text()).toBe('10 A 90 B 10');
	});

	it('shows the next point of the keyboard', async () => {
		render(XTest, { mode: 'point' });
		await userEvent.keyboard('{Tab}');
		await send('pointermove', 200, 184);
		await userEvent.keyboard('{Escape}');
		await userEvent.keyboard('{ArrowRight}');
		expect(text()).toBe('20 A 80');
		await userEvent.keyboard('{ArrowRight}');
		expect(text()).toBe('30 A 1,000');
	});
});
