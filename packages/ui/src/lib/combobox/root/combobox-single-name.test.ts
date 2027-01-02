import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxSingleNameTest from './combobox-single-name-test.svelte';

const fruits = [
	{ id: 'f1', name: 'Apple' },
	{ id: 'f2', name: 'Banana' }
];

describe('The name in the input, after the parent changes the value of a closed list', () => {
	it('is the name of an option that was in the list', async () => {
		const screen = await render(ComboBoxSingleNameTest, { options: fruits, value: null });
		const input = screen.getByRole('combobox');
		await input.click();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		await expect.element(input).toHaveValue('Apple');
		await expect.poll(() => document.querySelector('[role="option"]')).toBeNull();

		await screen.rerender({ value: 'f2' });
		await expect.element(input).toHaveValue('Banana');

		// The blur puts the name of the selection back.
		await input.click();
		await userEvent.keyboard('x');
		await expect.element(input).toHaveValue('Bananax');
		await userEvent.keyboard('{Tab}');
		await expect.element(input).toHaveValue('Banana');
	});

	it('is empty for a value that no option gave a name to', async () => {
		const screen = await render(ComboBoxSingleNameTest, {
			items: fruits,
			options: fruits,
			value: 'f1'
		});
		const input = screen.getByRole('combobox');
		await expect.element(input).toHaveValue('Apple');

		await screen.rerender({ value: 'f3' });
		await expect.element(input).toHaveValue('');

		// Its item comes later.
		await screen.rerender({ items: [...fruits, { id: 'f3', name: 'Cherry' }] });
		await expect.element(input).toHaveValue('Cherry');
	});

	it('stays when the results of a server replace `items`', async () => {
		const screen = await render(ComboBoxSingleNameTest, {
			items: fruits,
			options: fruits,
			value: 'f1'
		});
		const input = screen.getByRole('combobox');
		await expect.element(input).toHaveValue('Apple');

		await screen.rerender({ items: [fruits[1]] });
		await expect.element(input).toHaveValue('Apple');
	});
});
