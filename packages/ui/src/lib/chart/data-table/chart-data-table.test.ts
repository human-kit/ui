import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import DataTableTest from './data-table-test.svelte';

const box = () => document.querySelector<HTMLElement>('[data-testid="box"]')!;
const table = () => document.querySelector<HTMLElement>('table[data-data-table]')!;

describe('Chart.DataTable', () => {
	it('keeps the table for a screen reader, in the accessibility tree', async () => {
		await render(DataTableTest);
		expect(table().querySelectorAll('tbody tr')).toHaveLength(2);
		expect(table().hasAttribute('aria-hidden')).toBe(false);
		expect(table().closest('[style*="clip-path"]')).not.toBeNull();
	});

	it('does not make a scroll box around the chart scroll when the table is hidden', async () => {
		await render(DataTableTest);
		// The text of the table is wider than the box, and a table is never narrower than its text.
		expect(table().scrollWidth).toBeGreaterThan(200);
		expect(box().scrollWidth).toBeLessThanOrEqual(box().clientWidth);
	});

	it('shows the table on the screen when the visibility is visible', async () => {
		await render(DataTableTest, { visibility: 'visible' });
		expect(table().closest('[style*="clip-path"]')).toBeNull();
		expect(table().getAttribute('data-visibility')).toBe('visible');
	});
});
