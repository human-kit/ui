import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';
import Spread from './grid-spread-test.svelte';

const click = (name: string) => userEvent.click(page.getByRole('button', { name, exact: true }));
const rows = () =>
	[...document.querySelectorAll<HTMLElement>('[data-grid-body] [role="row"]')].sort(
		(a, b) => Number(a.ariaRowIndex) - Number(b.ariaRowIndex)
	);
const names = () => rows().map((row) => row.lastElementChild!.textContent);
const selected = () =>
	rows()
		.filter((row) => row.ariaSelected === 'true')
		.map((row) => row.lastElementChild!.textContent);

describe('Grid with a spread of props and no binding', () => {
	it('keeps what the user did when a different prop changes', async () => {
		render(Spread);
		await expect.poll(selected).toEqual(['Order 1']);
		await userEvent.click(page.getByRole('gridcell', { name: 'Order 2' }));
		await expect.poll(selected).toEqual(['Order 1', 'Order 2']);
		await userEvent.keyboard('{ArrowLeft}{Alt>}{ArrowDown}{/Alt}');
		await expect.poll(names).toEqual(['Order 3', 'Order 1', 'Order 2', 'Order 4']);

		await click('Rename');
		await expect.element(page.getByRole('grid', { name: 'Orders!' })).toBeInTheDocument();
		expect(names()).toEqual(['Order 3', 'Order 1', 'Order 2', 'Order 4']);
		expect(selected()).toEqual(['Order 1', 'Order 2']);
	});

	it('takes a new value of the application', async () => {
		render(Spread);
		await userEvent.click(page.getByRole('gridcell', { name: 'Order 2' }));
		await click('Select 3');
		await expect.poll(selected).toEqual(['Order 3']);
	});

	it('keeps the dialog of import open', async () => {
		render(Spread);
		await click('Import');
		await expect.element(page.getByRole('dialog')).toBeInTheDocument();
		page
			.getByText('Rename')
			.element()
			.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		await expect.element(page.getByRole('grid', { includeHidden: true })).toBeInTheDocument();
		await new Promise((done) => setTimeout(done, 100));
		await expect.element(page.getByRole('dialog')).toBeInTheDocument();
	});
});
