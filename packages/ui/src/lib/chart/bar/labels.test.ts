import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LabelsTest from './labels-test.svelte';

const settle = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 50)));
const texts = (selector: string) =>
	[...document.querySelectorAll(selector)].map((element) => element.textContent?.trim());
const bars = () => [...document.querySelectorAll<SVGGraphicsElement>('[data-bar]')];
const labels = () => [...document.querySelectorAll<SVGTextElement>('[data-bar-label]')];

describe('A band axis', () => {
	it('names each band that has room for one line of text', async () => {
		await render(LabelsTest);
		// Six bands in about 100 pixels: each one is taller than a line of text.
		expect(texts('[data-axis="left"] [data-tick] text')).toEqual([
			'Current',
			'30 days',
			'60 days',
			'90 days',
			'120 days',
			'Older'
		]);
	});
});

describe('Chart.Bar radius', () => {
	it('keeps square bars by default', async () => {
		await render(LabelsTest);
		expect(bars().every((bar) => bar.tagName === 'rect')).toBe(true);
	});

	it('rounds the end of each bar and keeps the corners at zero square', async () => {
		await render(LabelsTest, { radius: 4 });
		const [first, , negative] = bars();
		expect(first.tagName).toBe('path');
		// A positive bar starts at zero, on the left, with a straight edge.
		expect(first.getAttribute('d')).toMatch(/^M[\d.]+,[\d.]+h[\d.]+a4,4 0 0 1/);
		// A negative bar starts at zero, on the right, and its round end is on the left.
		expect(negative.getAttribute('d')).toMatch(/a4,4 0 0 0/);
	});

	it('keeps the names of the points', async () => {
		await render(LabelsTest, { radius: 4 });
		expect(bars()[0].getAttribute('aria-label')).toBe('Current, 40');
	});
});

describe('Chart.Bar labels', () => {
	it('writes the value of each bar after its end', async () => {
		await render(LabelsTest, { labels: true });
		await settle();
		expect(labels().map((label) => label.textContent)).toEqual([
			'40',
			'20',
			'-10',
			'30',
			'5',
			'15'
		]);
		const bar = bars()[0].getBBox();
		const label = labels()[0];
		expect(Number(label.getAttribute('x'))).toBeCloseTo(bar.x + bar.width + 4, 3);
		expect(label.getAttribute('text-anchor')).toBe('start');
	});

	it('makes room for the labels inside the chart', async () => {
		await render(LabelsTest, { labels: true });
		await settle();
		const svg = document.querySelector('svg')!.getBoundingClientRect();
		for (const label of labels()) {
			expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(svg.right + 0.5);
		}
	});

	it('puts the label of a negative bar before the bar when there is room, else after zero', async () => {
		await render(LabelsTest, { labels: true });
		await settle();
		const negative = labels()[2];
		const bar = bars()[2].getBBox();
		const before = negative.getAttribute('text-anchor') === 'end';
		// `getBBox` has the precision of a short float.
		const x = Number(negative.getAttribute('x'));
		expect(x).toBeCloseTo(before ? bar.x - 4 : bar.x + bar.width + 4, 3);
	});

	it('writes the text of a function', async () => {
		await render(LabelsTest, { labels: (point) => `${point.x} USD` });
		await settle();
		expect(labels()[0].textContent).toBe('40 USD');
	});

	it('has the labels in the same places in a page from right to left', async () => {
		const places = async (dir: string) => {
			document.documentElement.dir = dir;
			const screen = await render(LabelsTest, { labels: true });
			await settle();
			const { left } = document.querySelector('[data-plot]')!.getBoundingClientRect();
			const out = labels().map((label) => Math.round(label.getBoundingClientRect().left - left));
			screen.unmount();
			document.documentElement.dir = '';
			return out;
		};
		expect(await places('rtl')).toEqual(await places('ltr'));
	});

	it('hides the labels from assistive technology', async () => {
		await render(LabelsTest, { labels: true });
		expect(document.querySelector('[data-bar-labels]')!.getAttribute('aria-hidden')).toBe('true');
	});

	it('puts the label of a vertical bar above it, and of a negative one below it', async () => {
		await render(LabelsTest, { labels: true, vertical: true });
		await settle();
		const [up, , down] = labels();
		expect(Number(up.getAttribute('y'))).toBeCloseTo(bars()[0].getBBox().y - 4, 1);
		const bar = bars()[2].getBBox();
		expect(Number(down.getAttribute('y'))).toBeCloseTo(bar.y + bar.height + 4, 1);
	});

	it('has no labels in a stacked layout, and draws the bars', async () => {
		const { rerender } = await render(LabelsTest, { labels: true, layout: 'stacked' });
		await settle();
		expect(labels()).toHaveLength(0);
		expect(bars()).toHaveLength(6);

		await rerender({ layout: 'grouped' });
		await settle();
		expect(labels()).toHaveLength(6);
		await rerender({ layout: 'stacked' });
		await settle();
		expect(labels()).toHaveLength(0);
		expect(bars()).toHaveLength(6);
	});

	it.each([true, false])('makes room for labels that come later: vertical %s', async (vertical) => {
		const text = () => 'USD 1,000';
		/** The place of the plot: the ends of the longest bar. */
		const place = () => JSON.stringify(bars()[0].getBBox());
		const { rerender } = await render(LabelsTest, { vertical });
		await settle();
		const without = place();

		await rerender({ labels: text });
		await settle();
		const svg = document.querySelector('svg')!.getBoundingClientRect();
		for (const label of labels()) {
			const box = label.getBoundingClientRect();
			expect(box.top).toBeGreaterThanOrEqual(svg.top - 0.5);
			expect(box.right).toBeLessThanOrEqual(svg.right + 0.5);
		}
		// The bars take the space again when the labels go.
		await rerender({ labels: false });
		await settle();
		expect(place()).toBe(without);
	});
});
