import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LegendNamesTest from './legend-names-test.svelte';

// Two items with one key stop the chart with an error.
it('Chart.Legend: makes one item for a category and a series with one name', async () => {
	await render(LegendNamesTest);
	const names = [...document.querySelectorAll('[data-legend-item]')].map((item) =>
		item.textContent!.trim()
	);
	expect(names).toEqual(['North', 'South']);
});
