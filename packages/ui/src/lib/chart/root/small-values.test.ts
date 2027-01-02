import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ValuesTest from './values-test.svelte';

const names = () =>
	[...document.querySelectorAll('[data-point]')].map((p) => p.getAttribute('aria-label')!);
const labels = (axis: string) =>
	[...document.querySelectorAll(`[data-axis="${axis}"] [data-tick] text`)].map(
		(text) => text.textContent!
	);
const cells = () => [...document.querySelectorAll('tbody td')].map((td) => td.textContent!);

/** The text of the value in the tooltip of each point, by the keyboard. */
async function boxes() {
	document.querySelector<SVGElement>('[data-point][tabindex="0"]')!.focus();
	const out: string[] = [];
	for (const [i] of names().entries()) {
		await userEvent.keyboard(i ? '{ArrowRight}' : '{ArrowLeft}');
		out.push(document.querySelector('[data-tooltip-value]')!.textContent!.trim().slice(2));
	}
	return out;
}

describe('Chart: the names of very small and very close values', () => {
	const data = (values: number[]) => values.map((v, i) => ({ k: i + 1, v }));

	it('gives each point its value, in the name and in the data table', async () => {
		await render(ValuesTest, { data: data([0.0001, 0.00025, 0.0003]) });
		expect(names()).toEqual(['X 1, Y 0.0001', 'X 2, Y 0.00025', 'X 3, Y 0.0003']);
		expect(cells()).toEqual(['0.0001', '0.00025', '0.0003']);
	});

	it.each([1e-2, 1e-4, 1e-6, 1e-8, 1e-12])(
		'agrees with the axis for values near %s',
		async (size) => {
			await render(ValuesTest, { data: data([size, 2 * size, 3 * size]) });
			// Each value of the data is also a tick, thus the two texts are the same number.
			const ticks = labels('left').map(Number);
			for (const [i, name] of names().entries()) {
				const value = Number(name.split('Y ')[1]);
				expect(value).toBeCloseTo((i + 1) * size, 18);
				expect(ticks.some((tick) => Math.abs(tick - value) < size / 1e6)).toBe(true);
			}
		}
	);

	it('tells apart large values with a small difference', async () => {
		await render(ValuesTest, {
			data: data([1000.0001, 1000.0002, 1000.0003]),
			yScale: { zero: false }
		});
		expect(cells()).toEqual(['1,000.0001', '1,000.0002', '1,000.0003']);
	});

	it('shows values that differ only by the error of a calculation', async () => {
		await render(ValuesTest, { data: data([0.3, 0.1 + 0.2, 0.3]), yScale: { zero: false } });
		expect(names()).toEqual(['X 1, Y 0.3', 'X 2, Y 0.3', 'X 3, Y 0.3']);
		expect(labels('left')).toEqual(['0.3']);
	});

	it('names one small value on an axis with no length', async () => {
		await render(ValuesTest, { mark: 'Dot', data: [{ k: 0.00025, v: 5 }] });
		expect(names()).toEqual(['X 0.00025, Y 5']);
		expect(labels('bottom')).toEqual(['0.00025']);
	});

	it('shows a small value next to large ones in the box, the table and the name', async () => {
		await render(ValuesTest, { data: data([1000, 0.0004, -0.00012345, 0.05126, 0]) });
		const texts = ['1,000', '0.0004', '-0.000123', '0.0513', '0'];
		expect(cells()).toEqual(texts);
		expect(names()).toEqual(texts.map((text, i) => `X ${i + 1}, Y ${text}`));
		expect(await boxes()).toEqual(texts);
		// The ticks keep the precision of their step.
		expect(labels('left')).toEqual(['-200', '0', '200', '400', '600', '800', '1,000']);
	});

	it('uses the format of the consumer for a small value too', async () => {
		await render(ValuesTest, { data: data([1000, 0.0004]), yFormat: { maximumFractionDigits: 1 } });
		expect(cells()).toEqual(['1,000', '0']);
		document.body.innerHTML = '';
		await render(ValuesTest, { data: data([1000, 0.0004]), yFormat: (v) => `${v} kg` });
		expect(cells()).toEqual(['1000 kg', '0.0004 kg']);
	});

	it('writes zero for the rest of a calculation', async () => {
		// This is 5.55e-17: less than the error of a number near 1.
		const rest = 0.1 + 0.2 - 0.3;
		await render(ValuesTest, { data: data([1, rest, -rest, -0]) });
		expect(cells()).toEqual(['1', '0', '0', '0']);
	});

	it('writes the other values as before: three decimals at most', async () => {
		await render(ValuesTest, { data: data([0.12345, 0.5, 0.98765]) });
		expect(cells()).toEqual(['0.123', '0.5', '0.988']);
		document.body.innerHTML = '';
		await render(ValuesTest, { data: data([1234.56789, 2, 1500]) });
		expect(cells()).toEqual(['1,234.568', '2', '1,500']);
	});
});
