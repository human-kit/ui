import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { texts } from '../../test-utils/chart.js';
import MarkTest from '../composition/mark-test.svelte';
import GeoTest from '../geo/geo-test.svelte';

/** Puts a finger on a position in the plot, and gives the key of the tooltip. */
async function tap(x: number, y: number) {
	const plot = document.querySelector('svg[data-plot]')!;
	const { left, top } = plot.getBoundingClientRect();
	plot.dispatchEvent(
		new PointerEvent('pointerdown', {
			bubbles: true,
			clientX: left + x,
			clientY: top + y,
			pointerType: 'touch'
		})
	);
	await tick();
	return texts('[data-tooltip-key]')[0];
}

const data = [{ k: 'a', v: 10 }];
const square = (x: number, y: number, size: number) => ({
	type: 'Polygon' as const,
	coordinates: [
		[
			[x, y],
			[x, y + size],
			[x + size, y + size],
			[x + size, y],
			[x, y]
		]
	]
});

describe('a finger near a mark that is thinner than it', () => {
	it.each([
		// A ring from 80 to 100 pixels from the center, which is at 100,100.
		['RadialBar', { inner: 0.8, padding: 0, labels: false }],
		['PolarArea', { labels: false, grid: false }]
	] as const)('finds it up to 12 pixels away, and no more: %s', async (mark, markProps) => {
		const margin = { top: 15, right: 15, bottom: 15, left: 15 };
		await render(MarkTest, {
			mark,
			markProps,
			root: { data, x: 'k', y: 'v', yScale: { domain: [0, 10] }, margin },
			scales: { x: 'band' },
			width: 230,
			height: 230
		});
		// The plot is 200 pixels in the middle of 230.
		expect(await tap(115 + 90, 115)).toBe('a');
		expect(await tap(115 + 109, 115)).toBe('a');
		expect(await tap(115 + 90, 115 - 90)).toBeUndefined();
		if (mark === 'RadialBar') {
			expect(await tap(115 + 71, 115)).toBe('a');
			expect(await tap(115 + 60, 115)).toBeUndefined();
		}
	});

	it('finds a small region of a map, and not the sea near a large one', async () => {
		const feature = (id: string, geometry: ReturnType<typeof square>) => ({
			type: 'Feature' as const,
			id,
			properties: { name: id, v: 1 },
			geometry
		});
		// One degree is one pixel, and the top left corner of the plot is at 0,100.
		const features = [feature('large', square(0, 0, 100)), feature('small', square(180, 40, 20))];
		await render(GeoTest, { features });
		expect(await tap(190, 50)).toMatch(/small/i);
		expect(await tap(172, 50)).toMatch(/small/i);
		expect(await tap(160, 50)).toBeUndefined();
		expect(await tap(106, 50)).toBeUndefined();
		expect(await tap(50, 50)).toMatch(/large/i);
	});
});
