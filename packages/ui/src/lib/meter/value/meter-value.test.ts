import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MeterTest from '../root/meter-test.svelte';

const value = () => document.querySelector<HTMLElement>('[data-testid="value"]')!;

describe('Meter.Value', () => {
	it('shows the formatted value, and is hidden from the screen reader', async () => {
		const screen = await render(MeterTest);
		expect(value().textContent).toBe('31%');
		expect(value().getAttribute('aria-hidden')).toBe('true');
		await screen.rerender({ value: 62.5 });
		expect(value().textContent).toBe('63%');
	});

	it('gives its state to the children', async () => {
		const screen = await render(MeterTest, { customValue: true, low: 50, optimum: 100, high: 80 });
		expect(value().textContent?.trim()).toBe('31, 31%, critical');
		await screen.rerender({ value: 90 });
		expect(value().textContent?.trim()).toBe('90, 90%, optimum');
		await screen.rerender({ customValue: false });
		expect(value().textContent).toBe('90%');
	});
});
