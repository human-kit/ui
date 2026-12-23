import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AxisTest from './axis-test.svelte';

const texts = (selector: string) =>
	[...document.querySelectorAll(selector)].map((element) => element.textContent);

async function settle() {
	// The axes measure their labels after the render, and the margins change after it.
	for (let i = 0; i < 4; i++) await tick();
	await new Promise((resolve) => requestAnimationFrame(resolve));
}

describe('Chart.Axis', () => {
	it('labels the time axis with years, and the names of the points with the full value', async () => {
		render(AxisTest);
		await settle();

		expect(texts('[data-axis="bottom"] [data-tick] text')).toEqual([
			'2015',
			'2016',
			'2017',
			'2018',
			'2019',
			'2020'
		]);
		const names = [...document.querySelectorAll('[data-point]')].map((p) =>
			p.getAttribute('aria-label')
		);
		expect(names[0]).toBe('2015, 1,000');
	});

	it('uses the format of the consumer for the ticks and the names', async () => {
		render(AxisTest, { yFormat: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 } });
		await settle();

		expect(texts('[data-axis="left"] [data-tick] text')[0]).toBe('$0');
		expect(document.querySelector('[data-point]')!.getAttribute('aria-label')).toBe('2015, $1,000');
	});

	const months = Array.from({ length: 10 }, (_, i) => new Date(2024, 9 + i, 1));

	it.each(['bottom', 'top'] as const)(
		'puts a year on a second line, away from the plot: %s',
		async (position) => {
			render(AxisTest, { dates: months, position });
			await settle();
			expect(texts(`[data-axis="${position}"] [data-tick] text`)).toContain('Jan');
			const find = (text: string) =>
				[...document.querySelectorAll(`[data-axis="${position}"] text`)]
					.find((element) => element.textContent === text)!
					.getBoundingClientRect();
			const [month, year] = [find('Jan'), find('2025')];
			const middle = (box: DOMRect) => (box.left + box.right) / 2;
			expect(Math.abs(middle(year) - middle(month))).toBeLessThan(1);
			// Below the month at the bottom, above it at the top, and in the chart.
			const svg = document.querySelector('svg')!.getBoundingClientRect();
			if (position === 'bottom') {
				expect(year.top).toBeGreaterThan(month.top + month.height / 2);
				expect(year.bottom).toBeLessThanOrEqual(svg.bottom + 1);
			} else {
				expect(year.bottom).toBeLessThan(month.bottom - month.height / 2);
				expect(year.top).toBeGreaterThanOrEqual(svg.top - 1);
			}
		}
	);

	it('keeps the year on the line of the month on a vertical axis', async () => {
		render(AxisTest, { dates: months, position: 'left' });
		await settle();
		const labels = [
			...document.querySelectorAll<SVGTextElement>('[data-axis="left"] [data-tick] text')
		];
		const label = labels.find((text) => text.textContent!.includes('2025'))!;
		const width = label.getComputedTextLength();
		label.textContent = 'Jan 2025';
		expect(width).toBeCloseTo(label.getComputedTextLength(), 1);
	});

	it('removes the space of the second line when no tick has one', async () => {
		const screen = render(AxisTest, { dates: months });
		const line = () =>
			Number(
				document
					.querySelector('[data-axis="bottom"]')!
					.getAttribute('transform')!
					.match(/,([\d.]+)/)![1]
			);
		await settle();
		const two = line();
		await screen.rerender({ dates: months.slice(4) });
		await settle();
		expect(line()).toBeGreaterThan(two + 8);
	});

	it('keeps the axes out of the accessibility tree', () => {
		render(AxisTest);
		for (const axis of document.querySelectorAll('[data-axis], [data-grid]')) {
			expect(axis.getAttribute('aria-hidden')).toBe('true');
		}
	});

	it('makes the margins large enough for the labels', async () => {
		render(AxisTest);
		await settle();
		const svg = document.querySelector('svg')!.getBoundingClientRect();
		for (const element of document.querySelectorAll('[data-axis] text')) {
			const box = element.getBoundingClientRect();
			expect(box.left).toBeGreaterThanOrEqual(svg.left - 0.5);
			expect(box.right).toBeLessThanOrEqual(svg.right + 0.5);
			expect(box.top).toBeGreaterThanOrEqual(svg.top - 0.5);
			expect(box.bottom).toBeLessThanOrEqual(svg.bottom + 0.5);
		}
	});

	it('has its labels in the same places in a page from right to left', async () => {
		const places = async (dir: string) => {
			document.documentElement.dir = dir;
			const screen = render(AxisTest);
			await settle();
			const { left } = document.querySelector('[data-plot]')!.getBoundingClientRect();
			const out = [...document.querySelectorAll('[data-axis] text')].map((text) => [
				text.textContent,
				Math.round(text.getBoundingClientRect().left - left)
			]);
			screen.unmount();
			document.documentElement.dir = '';
			return out;
		};
		expect(await places('rtl')).toEqual(await places('ltr'));
	});

	it('measures its labels again after a font loads', async () => {
		render(AxisTest);
		await settle();
		const line = () => document.querySelector('[data-axis="left"]')!.getAttribute('transform')!;
		const place = () => Number(line().match(/[\d.]+/)![0]);
		const before = place();
		// A wider font, as a web font that comes late.
		const plot = document.querySelector<SVGElement>('[data-plot]')!;
		plot.style.fontSize = '30px';
		document.fonts.dispatchEvent(new Event('loadingdone'));
		await settle();
		expect(place()).toBeGreaterThan(before + 10);
	});

	it('puts one grid line on each tick of the y axis', async () => {
		render(AxisTest);
		await settle();
		expect(document.querySelectorAll('[data-grid] line')).toHaveLength(
			document.querySelectorAll('[data-axis="left"] [data-tick]').length
		);
	});
});
