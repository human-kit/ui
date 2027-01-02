import { expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TitleTest from './title-test.svelte';

/** The text of the element that names another one. */
const nameOf = (selector: string) => {
	const id = document.querySelector(selector)!.getAttribute('aria-labelledby');
	return id && document.getElementById(id)?.textContent;
};

it('names the plot and the data table with the title', async () => {
	await render(TitleTest);
	expect(nameOf('[data-plot]')).toBe('Sales');
	expect(nameOf('table')).toBe('Sales');
});

it('names them also when the title has an id of its own, which can change', async () => {
	const { rerender } = await render(TitleTest, { id: 'mine' });
	expect(document.querySelector('figcaption')!.id).toBe('mine');
	expect(nameOf('[data-plot]')).toBe('Sales');
	expect(nameOf('table')).toBe('Sales');

	await rerender({ id: 'other' });
	expect(nameOf('[data-plot]')).toBe('Sales');
	await rerender({ id: undefined });
	expect(nameOf('[data-plot]')).toBe('Sales');
	await rerender({ shown: false });
	expect(document.querySelector('[data-plot]')!.hasAttribute('aria-labelledby')).toBe(false);
});
