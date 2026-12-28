import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TableTest from './grid-test.svelte';

describe('Grid.EmptyState', () => {
	it('renders a single semantic row when the body is empty', async () => {
		render(TableTest, { rows: [] });
		expect(document.querySelectorAll('[data-grid-body] [role="row"][data-empty]').length).toBe(1);
	});

	it('puts the message in the middle of the space of the rows', async () => {
		render(TableTest, { rows: [] });
		await new Promise((resolve) => requestAnimationFrame(resolve));
		const cell = document.querySelector<HTMLElement>('[data-grid-body] [role="gridcell"]')!;
		const range = document.createRange();
		range.selectNodeContents(cell);
		const text = range.getBoundingClientRect();
		const grid = document.querySelector('[data-grid]')!.getBoundingClientRect();
		expect(text.x + text.width / 2).toBeCloseTo(grid.x + grid.width / 2, -1);
		const box = cell.getBoundingClientRect();
		expect(text.y + text.height / 2).toBeCloseTo(box.y + box.height / 2, -1);
	});
});
