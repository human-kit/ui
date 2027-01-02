import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxEmptyTest from './combobox-empty-test.svelte';

const options = () =>
	Array.from(document.querySelectorAll('[role="option"]')).map((o) => o.textContent?.trim());
const empty = () => document.querySelector<HTMLElement>('[data-testid="empty"]');

describe('ComboBox.Empty', () => {
	it('is in the list only while no item matches, with the class of the consumer', async () => {
		const screen = await render(ComboBoxEmptyTest);
		(screen.getByRole('combobox').element() as HTMLElement).focus();

		await userEvent.keyboard('ap');
		await expect.poll(options).toEqual(['Apple']);
		expect(empty()).toBeNull();

		await userEvent.keyboard('z');
		await expect.poll(options).toEqual(['No fruits found']);
		expect(empty()).toHaveClass('my-empty');
		expect(empty()).toHaveAttribute('data-empty');
		expect(empty()).toHaveAttribute('aria-disabled', 'true');
		expect(empty()).toHaveAttribute('aria-selected', 'false');
		expect(empty()?.parentElement).toHaveAttribute('role', 'listbox');

		await userEvent.keyboard('{Backspace}');
		await expect.poll(options).toEqual(['Apple']);
	});

	it('is never in the DOM while a list with items opens', async () => {
		const added: string[] = [];
		const observer = new MutationObserver(() => {
			if (empty()) added.push('empty');
		});
		observer.observe(document.body, { childList: true, subtree: true });

		const screen = await render(ComboBoxEmptyTest);
		await screen.getByRole('combobox').click();
		await expect.poll(options).toEqual(['Apple', 'Banana']);
		observer.disconnect();
		expect(added).toEqual([]);
	});

	it('works in the empty snippet of a virtualized list', async () => {
		const screen = await render(ComboBoxEmptyTest, { mode: 'snippet' });
		(screen.getByRole('combobox').element() as HTMLElement).focus();

		await userEvent.keyboard('apz');
		await expect.poll(options).toEqual(['No fruits found']);
		expect(empty()).toHaveClass('my-empty');
		await userEvent.keyboard('{Backspace}');
		await expect.poll(options).toEqual(['Apple']);
	});

	it('leaves `emptyPlaceholder` and its default as they were', async () => {
		const screen = await render(ComboBoxEmptyTest, { mode: 'none', placeholder: 'Nothing here' });
		(screen.getByRole('combobox').element() as HTMLElement).focus();

		await userEvent.keyboard('zz');
		await expect.poll(options).toEqual(['Nothing here']);
		await screen.rerender({ placeholder: undefined });
		await expect.poll(options).toEqual(['No items selected']);
	});
});
