import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Test from './grid-keep-cells-test.svelte';

const field = (label: string) =>
	document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;

describe('Grid with a new array for the same columns', () => {
	it('keeps the fields, their focus and what the user typed', async () => {
		render(Test);
		const name = field('name 1');
		const note = field('note 1');
		note.value = 'draft';
		await userEvent.click(name);
		await userEvent.keyboard('s');
		await userEvent.keyboard('t');
		await new Promise((resolve) => setTimeout(resolve, 60));
		expect(field('name 1')).toBe(name);
		expect(document.activeElement).toBe(name);
		expect(name.value).toBe('Pearst');
		expect(field('note 1').value).toBe('draft');
		await userEvent.tab();
		expect(document.activeElement).toBe(field('qty 1'));
	});

	it('uses the new widths, classes, titles and order of the columns', async () => {
		const { rerender } = render(Test);
		const name = field('name 2');
		const cell = () => field('name 2').closest<HTMLElement>('[data-column]')!;
		expect(cell().offsetWidth).toBe(100);
		await rerender({ wide: true });
		await expect.poll(() => cell().offsetWidth).toBe(200);
		expect(cell().className).toContain('is-wide');
		expect(cell().className).not.toContain('is-narrow');
		await rerender({ wide: true, order: 'other' });
		await expect.poll(() => cell().getAttribute('aria-colindex')).toBe('2');
		expect(field('name 2')).toBe(name);
		expect(field('qty 2')).toBeNull();
		const ids = [...cell().parentElement!.children].map((d) => d.getAttribute('data-column'));
		expect(ids).toEqual(['note', 'name']);
		expect(
			[...document.querySelectorAll('[role="columnheader"]')].map((d) => d.textContent!.trim())
		).toEqual(['note 2', 'name 2']);
	});
});
