import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { chartPng, chartSvg } from './index.js';
import ExportTest from './export-test.svelte';

const all = (selector: string) => [...document.querySelectorAll(selector)];
const figure = () => document.querySelector<HTMLElement>('[data-chart]')!;

describe('the place of a series', () => {
	it('is on the group of the series and on its legend item', () => {
		render(ExportTest);
		for (const selector of ['g[data-series="South"]', 'li[data-series="South"]']) {
			expect(document.querySelector(selector)!.getAttribute('data-series-index')).toBe('1');
		}
	});
});

describe('highlight', () => {
	it('mutes the points of the other categories', async () => {
		const screen = await render(ExportTest, { highlight: ['A long name of March'] });
		expect(all('[data-bar][data-muted]')).toHaveLength(4);
		expect(all('[data-bar]:not([data-muted])')).toHaveLength(2);
		await screen.rerender({ highlight: [] });
		expect(all('[data-muted]')).toHaveLength(0);
	});

	it('takes the categories from the y axis on horizontal bars', () => {
		render(ExportTest, { highlight: ['A long name of March'], horizontal: true });
		expect(all('[data-bar]:not([data-muted])')).toHaveLength(2);
	});
});

describe('Chart.Axis skipOverlap', () => {
	const shown = () => all('[data-tick] > text:not([visibility="hidden"])') as SVGTextElement[];

	it('hides the labels that would cover each other', async () => {
		render(ExportTest, { skipOverlap: true });
		await expect.poll(() => shown().length).toBeLessThan(3);
		const boxes = shown().map((text) => text.getBoundingClientRect());
		boxes.slice(1).forEach((box, i) => expect(box.left).toBeGreaterThanOrEqual(boxes[i]!.right));
	});

	it('shows all of the labels by default', async () => {
		render(ExportTest);
		await expect.poll(() => shown().length).toBe(3);
	});
});

describe('chart images', () => {
	it('gives an SVG with the title, the legend, the colors and the background', () => {
		render(ExportTest);
		const source = chartSvg(figure());
		const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
		expect(doc.querySelector('parsererror')).toBeNull();
		const texts = [...doc.querySelectorAll('text')].map((t) => t.textContent);
		expect(texts).toEqual(expect.arrayContaining(['Sales by month', 'North', 'South']));
		expect(doc.querySelector('rect')!.getAttribute('fill')).toBe('rgb(1, 2, 3)');
		const bar = doc.querySelector('g[fill], rect[style*="fill"], path[style*="fill"]')!;
		expect(bar).not.toBeNull();
		expect(source).toContain('rgb(200, 100, 50)');
		// Nothing of the page stays: the image has no tab stops.
		expect(source).not.toContain('tabindex');
		expect(source).not.toContain('data-');
	});

	it('gives a PNG of the size of the chart, two times as large', async () => {
		render(ExportTest);
		const svg = new DOMParser().parseFromString(chartSvg(figure()), 'image/svg+xml');
		const png = await chartPng(figure());
		expect(png.type).toBe('image/png');
		const image = await createImageBitmap(png);
		expect(image.width).toBe(Number(svg.documentElement.getAttribute('width')) * 2);
	});

	it('says that it needs a plot', () => {
		expect(() => chartSvg(document.body.appendChild(document.createElement('div')))).toThrow(
			'Chart.Plot'
		);
	});
});
