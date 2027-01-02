import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ZoomTest from './zoom-test.svelte';

const points = () => [...document.querySelectorAll<SVGElement>('[data-point]')];
const tooltip = () => document.querySelector('[data-tooltip]:not([data-exiting])')!;
const middleOf = (element: Element) => {
	const { left, top, width, height } = element.getBoundingClientRect();
	return { clientX: left + width / 2, clientY: top + height / 2 };
};

const PAGES = [
	['the page as it is', {}, 1],
	['zoom', { box: 'zoom: 2' }, 2],
	['a small scale', { box: 'transform: scale(0.5); transform-origin: 0 0' }, 0.5],
	['a large scale', { box: 'scale: 1.5; transform-origin: 0 0' }, 1.5]
] as const;

describe('Chart: the pointer in a page that CSS scales', () => {
	it.each(PAGES)('finds and selects the point under it: %s', async (_, props) => {
		await render(ZoomTest, props);
		for (const index of [1, 7]) {
			const at = { bubbles: true, ...middleOf(points()[index]) };
			points()[index].dispatchEvent(new PointerEvent('pointermove', at));
			await tick();
			expect(tooltip().querySelector('[data-tooltip-key]')!.textContent).toBe(`${index}`);
			points()[index].dispatchEvent(new PointerEvent('pointerup', at));
			points()[index].dispatchEvent(new MouseEvent('click', { ...at, detail: 1 }));
			await tick();
			expect(document.querySelector('output')!.textContent).toBe(`${index}`);
		}
	});

	it.each(PAGES)('has the tooltip above its point: %s', async (_, props, size) => {
		await render(ZoomTest, props);
		points()[4].focus();
		await expect.poll(() => tooltip()).not.toBeNull();
		const at = middleOf(points()[4]);
		expect(Math.abs(middleOf(tooltip()).clientX - at.clientX)).toBeLessThan(1);
		// The space between the two is 8 pixels of the chart.
		const space = at.clientY - tooltip().getBoundingClientRect().bottom;
		expect(Math.abs(space - 8 * size)).toBeLessThan(1);
	});

	it.each([
		['in proportion', 'width: 240px; height: 120px'],
		['with space at its sides', 'width: 240px; height: 60px']
	])('finds the point in an SVG that CSS makes larger: %s', async (_, plot) => {
		for (const mode of ['point', 'x'] as const) {
			const { unmount } = await render(ZoomTest, { plot, mode });
			for (const index of [1, 7]) {
				const at = middleOf(points()[index]);
				points()[index].dispatchEvent(new PointerEvent('pointermove', { bubbles: true, ...at }));
				await tick();
				expect(tooltip().querySelector('[data-tooltip-key]')!.textContent).toBe(`${index}`);
			}
			await unmount();
		}
	});
});
