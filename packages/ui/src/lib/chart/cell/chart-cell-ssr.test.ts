// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import CellTest from './cell-test.svelte';

describe('Chart.Cell SSR', () => {
	it('makes the cells, the names, the legend and the table on the server', () => {
		const { body } = render(CellTest, { props: { cell: { labels: true } } });

		expect(body).toContain('aria-label="10, Mon, Visits 25"');
		expect(body).toContain('d="M100,0h100v50h-100Z"');
		expect(body.match(/tabindex="0"/g)).toHaveLength(1);
		expect(body.match(/data-cell-label=""/g)).toHaveLength(5);
		expect(body).toContain('0 – 20');
		expect(body.match(/<tbody>[\s\S]*<\/tbody>/)![0].match(/<tr/g)).toHaveLength(2);
		expect(body).not.toMatch(/NaN|undefined/);
	});
});
