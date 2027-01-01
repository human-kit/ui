import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import OwnData from './own-data.svelte';
import '../../../lib/docs/chart-demos.css';

// Each mark starts its series at the first color, and the legend counts the series of all marks.
it('gives each line of the own-data demo the color of its legend item', async () => {
	await render(OwnData);
	const style = (selector: string) => getComputedStyle(document.querySelector(selector)!);
	const colors = ['Closed', 'Target'].map((name) => {
		const line = style(`[data-mark] [data-series="${name}"]`).color;
		// The swatch has its color as a background.
		expect(style(`[data-legend] [data-series="${name}"] [data-swatch]`).backgroundColor).toBe(line);
		return line;
	});
	expect(colors[0]).not.toBe(colors[1]);
});
