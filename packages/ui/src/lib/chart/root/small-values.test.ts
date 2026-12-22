import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ValuesTest from './values-test.svelte';

const names = () =>
	[...document.querySelectorAll('[data-point]')].map((p) => p.getAttribute('aria-label')!);
const labels = (axis: string) =>
	[...document.querySelectorAll(`[data-axis="${axis}"] [data-tick] text`)].map(
		(text) => text.textContent!
	);
const cells = () => [...document.querySelectorAll('tbody td')].map((td) => td.textContent!);

describe('Chart: the names of very small and very close values', () => {
	const data = (values: number[]) => values.map((v, i) => ({ k: i + 1, v }));

	it('gives each point its value, in the name and in the data table', () => {
		render(ValuesTest, { data: data([0.0001, 0.00025, 0.0003]) });
		expect(names()).toEqual(['X 1, Y 0.0001', 'X 2, Y 0.00025', 'X 3, Y 0.0003']);
		expect(cells()).toEqual(['0.0001', '0.00025', '0.0003']);
	});

	it.each([1e-2, 1e-4, 1e-6, 1e-8, 1e-12])('agrees with the axis for values near %s', (size) => {
		render(ValuesTest, { data: data([size, 2 * size, 3 * size]) });
		// Each value of the data is also a tick, thus the two texts are the same number.
		const ticks = labels('left').map(Number);
		for (const [i, name] of names().entries()) {
			const value = Number(name.split('Y ')[1]);
			expect(value).toBeCloseTo((i + 1) * size, 18);
			expect(ticks.some((tick) => Math.abs(tick - value) < size / 1e6)).toBe(true);
		}
	});

	it('tells apart large values with a small difference', () => {
		render(ValuesTest, {
			data: data([1000.0001, 1000.0002, 1000.0003]),
			yScale: { zero: false }
		});
		expect(cells()).toEqual(['1,000.0001', '1,000.0002', '1,000.0003']);
	});

	it('names one small value on an axis with no length', () => {
		render(ValuesTest, { mark: 'Dot', data: [{ k: 0.00025, v: 5 }] });
		expect(names()).toEqual(['X 0.00025, Y 5']);
		expect(labels('bottom')).toEqual(['0.00025']);
	});

	it('writes the other values as before: three decimals at most', () => {
		render(ValuesTest, { data: data([0.12345, 0.5, 0.98765]) });
		expect(cells()).toEqual(['0.123', '0.5', '0.988']);
		document.body.innerHTML = '';
		render(ValuesTest, { data: data([1234.56789, 2, 1500]) });
		expect(cells()).toEqual(['1,234.568', '2', '1,500']);
	});
});
