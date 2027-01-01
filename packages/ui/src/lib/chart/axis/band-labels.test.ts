import { flushSync } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import BandLabelsTest from './band-labels-test.svelte';

const WATERFALL = ['Sales', 'Other', 'Refunds', 'Net', 'Salaries', 'Rent', 'Profit'];
const MONTHS = [
	['January', 'February', 'March', 'April', 'May', 'June'],
	['July', 'August', 'September', 'October', 'November', 'December']
].flat();

const labels = () => [
	...document.querySelectorAll<SVGTextElement>('[data-axis="bottom"] [data-tick] text')
];
const texts = () => labels().map((label) => label.textContent);
const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * The smallest space between two labels that are next to each other, in pixels. The box of a text
 * is a little wider than its length in some browsers.
 */
function space(): number {
	const boxes = labels()
		.map((label) => label.getBoundingClientRect())
		.sort((a, b) => a.left - b.left);
	return Math.min(...boxes.slice(1).map((box, i) => box.left - boxes[i].right));
}

afterEach(() => page.viewport(1280, 720));

describe('the category labels of Chart.Axis', () => {
	for (const width of [320, 360, 390, 768, 1280]) {
		it(`do not touch at ${width} px, from the first frame`, async () => {
			await page.viewport(width, 720);
			for (const categories of [WATERFALL, MONTHS]) {
				for (const dir of ['ltr', 'rtl'] as const) {
					const { unmount } = await render(BandLabelsTest, { categories, dir });
					flushSync();
					const first = texts();
					expect(space()).toBeGreaterThan(1);
					expect(first[0]).toBe(categories[0]);
					await frame();
					expect(texts()).toEqual(first);
					unmount();
				}
			}
		});
	}

	it('shows every label that has room, also with one long label among short ones', async () => {
		await render(BandLabelsTest, { categories: ['A', 'B', 'A long name', 'C', 'D'] });
		await page.viewport(400, 720);
		await frame();
		expect(texts()).toEqual(['A', 'B', 'A long name', 'C', 'D']);
	});

	it('gives the same labels at a width from a resize in the two directions', async () => {
		await render(BandLabelsTest, { categories: MONTHS });
		const seen = new Map<number, string>();
		const widths = [1200, 700, 480, 340];
		for (const width of [...widths, ...widths.toReversed()]) {
			await page.viewport(width, 720);
			await frame();
			await frame();
			expect(space()).toBeGreaterThan(1);
			const now = texts().join();
			expect(seen.get(width) ?? now).toBe(now);
			seen.set(width, now);
		}
		expect(texts()).toEqual(MONTHS);
	});

	it('measures no label again for a resize or new values', async () => {
		await page.viewport(390, 720);
		const { rerender } = await render(BandLabelsTest, { categories: MONTHS });
		await frame();
		const shown = texts().length;
		const read = vi.spyOn(SVGTextContentElement.prototype, 'getComputedTextLength');
		try {
			await rerender({ categories: MONTHS, value: 20 });
			await frame();
			// Only the first label, to see that the font is the same.
			expect(read.mock.calls.length).toBeLessThanOrEqual(2);
			expect(texts().length).toBe(shown);
		} finally {
			read.mockRestore();
		}
	});

	it('takes new labels, another size of the text, and a chart that was hidden', async () => {
		await page.viewport(390, 720);
		const { rerender } = await render(BandLabelsTest, { categories: WATERFALL, hidden: true });
		await frame();
		await rerender({ categories: WATERFALL, hidden: false });
		await frame();
		await frame();
		expect(space()).toBeGreaterThan(1);
		expect(texts().length).toBeLessThan(WATERFALL.length);

		const short = ['S1', 'O2', 'R3', 'N4', 'S5', 'R6', 'P7'];
		await rerender({ categories: short, hidden: false });
		await frame();
		expect(texts()).toEqual(short);

		// The size of the text changes at a breakpoint, thus the width of the chart changes too.
		await rerender({ categories: short, hidden: false, fontSize: 30 });
		await page.viewport(380, 720);
		await frame();
		await frame();
		expect(space()).toBeGreaterThan(1);
		expect(texts().length).toBeLessThan(short.length);
	});

	it('has the same ticks on two axes with two sizes of text, and in the grid', async () => {
		await page.viewport(390, 720);
		const { rerender } = await render(BandLabelsTest, { categories: WATERFALL, two: true });
		await frame();
		const count = (selector: string) => document.querySelectorAll(selector).length;
		expect(count('[data-axis="bottom"] [data-tick]')).toBeLessThan(WATERFALL.length);
		expect(count('[data-axis="top"] [data-tick]')).toBe(count('[data-axis="bottom"] [data-tick]'));
		expect(count('[data-grid="x"] line')).toBe(count('[data-axis="bottom"] [data-tick]'));

		await rerender({ categories: MONTHS, two: true });
		await frame();
		expect(space()).toBeGreaterThan(1);
		expect(count('[data-grid="x"] line')).toBe(count('[data-axis="bottom"] [data-tick]'));
	});

	it('leaves the categories of a vertical axis as they are', async () => {
		await page.viewport(390, 720);
		await render(BandLabelsTest, { categories: WATERFALL, horizontal: true });
		await frame();
		expect(document.querySelectorAll('[data-axis="left"] [data-tick]')).toHaveLength(7);
	});
});
