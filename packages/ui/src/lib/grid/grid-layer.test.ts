import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Test from './grid-layer-test.svelte';

const tap = (element: Element) => {
	const init = { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true };
	element.dispatchEvent(new PointerEvent('pointerdown', init));
	element.dispatchEvent(new PointerEvent('pointerup', init));
	element.dispatchEvent(new PointerEvent('click', init));
};
const body = () => document.body.innerText;

describe('the panels beside the grid', () => {
	it('shows a note and a cut text with a tap, and the grid keeps its width', async () => {
		const { container } = render(Test);
		// The first HTML is a grid too, and the live one takes its place.
		await expect.poll(() => container.querySelector('[data-grid]')).not.toBeNull();
		const grid = container.querySelector<HTMLElement>('[data-grid]')!;
		const cell = (row: number, column: string) =>
			grid.querySelector(`[aria-rowindex="${row}"] [data-column="${column}"]`)!;
		expect(grid.offsetWidth).toBe(300);
		// The modules listen after the first draw.
		await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
		tap(cell(3, 'name'));
		await expect.poll(body).toContain('Ripe on Monday');
		tap(cell(2, 'about'));
		await expect
			.poll(() => document.querySelector('[role="tooltip"]')?.textContent)
			.toContain('too long');
		await expect.poll(body).not.toContain('Ripe on Monday');
		cell(2, 'name').dispatchEvent(
			new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: 50 })
		);
		await expect.poll(() => document.querySelector('[role="menu"]')).not.toBeNull();
		expect(grid.offsetWidth).toBe(300);
	});
});
