import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AxisTest from './axis-test.svelte';
import BarTest from '../bar/bar-test.svelte';
import MarkTest from '../composition/mark-test.svelte';

const texts = (selector: string) =>
	[...document.querySelectorAll(selector)].map((element) => element.textContent);

async function settle() {
	// The axes measure their labels after the render, and the margins change after it.
	for (let i = 0; i < 4; i++) await tick();
	await new Promise((resolve) => requestAnimationFrame(resolve));
}

describe('Chart.Axis', () => {
	it('labels the time axis with years, and the names of the points with the full value', async () => {
		await render(AxisTest);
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
		await render(AxisTest, {
			yFormat: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }
		});
		await settle();

		expect(texts('[data-axis="left"] [data-tick] text')[0]).toBe('$0');
		expect(document.querySelector('[data-point]')!.getAttribute('aria-label')).toBe('2015, $1,000');
	});

	const months = Array.from({ length: 10 }, (_, i) => new Date(2024, 9 + i, 1));

	it.each(['bottom', 'top'] as const)(
		'puts a year on a second line, away from the plot: %s',
		async (position) => {
			await render(AxisTest, { dates: months, position });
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
		await render(AxisTest, { dates: months, position: 'left' });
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
		const screen = await render(AxisTest, { dates: months });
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

	it('keeps the axes out of the accessibility tree', async () => {
		await render(AxisTest);
		for (const axis of document.querySelectorAll('[data-axis], [data-grid]')) {
			expect(axis.getAttribute('aria-hidden')).toBe('true');
		}
	});

	it('makes the margins large enough for the labels', async () => {
		await render(AxisTest);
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
			const screen = await render(AxisTest);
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
		await render(AxisTest);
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
		await render(AxisTest);
		await settle();
		expect(document.querySelectorAll('[data-grid] line')).toHaveLength(
			document.querySelectorAll('[data-axis="left"] [data-tick]').length
		);
	});

	/** The boxes of the names that the bottom axis shows, from the left. */
	const shown = () =>
		[...document.querySelectorAll('[data-axis="bottom"] [data-tick] text')]
			.filter((text) => getComputedStyle(text).visibility !== 'hidden')
			.map((text) => ({ name: text.textContent, box: text.getBoundingClientRect() }));
	const rowsOf = (names: string[]) =>
		names.map((quarter, i) => ({ quarter, region: 'North', sales: i + 1 }));

	it('shows each name of a category while the names do not touch', async () => {
		const names = ['January', 'February', 'March', 'April'];
		await render(BarTest, { data: rowsOf(names) });
		await settle();
		expect(shown().map(({ name }) => name)).toEqual(names);
		expect(document.querySelector('[data-tick][visibility]')).toBeNull();
	});

	it('shows one of each few names of categories when the names would touch', async () => {
		const names = Array.from({ length: 6 }, (_, i) => `Department ${i + 1}`);
		await render(BarTest, { data: rowsOf(names) });
		await settle();
		const boxes = shown();
		expect(boxes.map(({ name }) => name)).toEqual(['Department 1', 'Department 3', 'Department 5']);
		for (let i = 1; i < boxes.length; i++) {
			expect(boxes[i].box.left - boxes[i - 1].box.right).toBeGreaterThanOrEqual(3.5);
		}
		// Only the axis leaves names out.
		expect(
			[...document.querySelectorAll('[data-point]')].map((p) => p.getAttribute('aria-label'))
		).toEqual(names.map((name, i) => `${name}, North, ${i + 1}`));
	});

	/** An axis of categories alone, at the bottom, or at the left of rows. */
	function categories(names: string[], width: number, position = 'bottom') {
		const vertical = position === 'left';
		const data = names.map((k, i) => ({ k, v: i + 1 }));
		return {
			mark: 'Axis' as const,
			scales: vertical ? { y: 'band' as const } : { x: 'band' as const },
			markProps: { position },
			root: vertical
				? { data, x: 'v', y: 'k', margin: { top: 0, right: 0, bottom: 0, left: 120 } }
				: { data, x: 'k', y: 'v', margin: undefined },
			width,
			height: vertical ? 17 * names.length : 200,
			legend: false
		};
	}
	const departments = Array.from({ length: 6 }, (_, i) => `Department ${i + 1}`);

	/** Puts a style of a consumer on the page. The function that it gives removes it. */
	function css(text: string) {
		const style = document.createElement('style');
		style.textContent = text;
		document.head.append(style);
		return () => style.remove();
	}

	it('shows all of the names again when the axis gets wider', async () => {
		const screen = await render(MarkTest, categories(departments, 300));
		await settle();
		expect(shown().length).toBeLessThan(departments.length);
		await screen.rerender(categories(departments, 900));
		await settle();
		expect(shown().map(({ name }) => name)).toEqual(departments);
	});

	it('takes the smallest step, also with one long name', async () => {
		await render(
			MarkTest,
			categories(['A', 'B', 'C', 'A much longer name', 'E', 'F', 'G', 'H'], 300)
		);
		await settle();
		expect(shown().map(({ name }) => name)).toEqual(['A', 'C', 'E', 'G']);
	});

	it.each([
		[16, 6],
		[24, 3]
	])('thins rows of 17 pixels by the font, not by the line: %ipx', async (font, count) => {
		const remove = css(`[data-axis] { font-size: ${font}px }`);
		await render(MarkTest, categories(departments, 300, 'left'));
		await settle();
		expect(document.querySelectorAll('[data-tick]:not([visibility])')).toHaveLength(count);
		remove();
	});

	it.each(['rotate: -45deg', 'transform: rotate(-45deg)'])(
		'keeps each name that the CSS of the consumer turns: %s',
		async (turn) => {
			const remove = css(`[data-tick] text { ${turn}; transform-box: fill-box }`);
			await render(MarkTest, categories(departments, 300));
			await settle();
			expect(shown()).toHaveLength(departments.length);
			remove();
		}
	);
});
