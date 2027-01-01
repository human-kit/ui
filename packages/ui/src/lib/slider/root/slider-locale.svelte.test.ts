import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SliderLocaleTest from './slider-locale-test.svelte';

function texts() {
	const input = document.querySelector<HTMLInputElement>('[data-slider-input]');
	const output = document.querySelector('[data-testid="output"]');
	return [input?.getAttribute('aria-valuetext'), output?.textContent?.trim()];
}

describe('Slider, in a LocaleProvider', () => {
	it('formats the value in the locale, and follows a new one', async () => {
		const { rerender } = await render(SliderLocaleTest, { locale: 'de-DE', defaultValue: 1500 });
		expect(texts()).toEqual(['1.500', '1.500']);

		await rerender({ locale: 'en-US', defaultValue: 1500 });
		expect(texts()).toEqual(['1,500', '1,500']);
	});

	it('writes the digits of the locale for a small whole value', async () => {
		await render(SliderLocaleTest, { locale: 'ar-EG', defaultValue: 50 });
		const expected = new Intl.NumberFormat('ar-EG').format(50);
		expect(texts()).toEqual([expected, expected]);
	});
});
