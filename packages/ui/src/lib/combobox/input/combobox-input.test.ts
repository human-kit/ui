import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxTest from '../root/combobox-test.svelte';

describe('ComboBox.Input', () => {
	describe('Accessibility', () => {
		it('has role="combobox"', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await expect.element(input).toBeInTheDocument();
		});

		it('renders through the shared Input primitive', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await expect.element(input).toHaveAttribute('data-input-root', 'true');
		});

		it('has aria-autocomplete="list"', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await expect.element(input).toHaveAttribute('aria-autocomplete', 'list');
		});

		// Not "off": Chrome ignores that on a field it reads as part of an address form, and
		// covered the option list with its saved addresses. "new-password" is the value it
		// honours as never-autofill.
		it('disables browser autofill', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await expect.element(input).toHaveAttribute('autocomplete', 'new-password');
			await expect.element(input).toHaveAttribute('data-form-type', 'other');
		});

		it('has aria-expanded matching open state', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			// Initially closed
			await expect.element(input).toHaveAttribute('aria-expanded', 'false');

			// Open popover
			await input.click();
			await userEvent.keyboard('{ArrowDown}');

			await expect.element(input).toHaveAttribute('aria-expanded', 'true');
		});

		it('has aria-haspopup="listbox"', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await expect.element(input).toHaveAttribute('aria-haspopup', 'listbox');
		});

		it('has aria-controls pointing to listbox only while expanded', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			// Closed: the listbox is not in the DOM, so aria-controls must be absent.
			expect(input.element().hasAttribute('aria-controls')).toBe(false);

			await input.click();
			await userEvent.keyboard('{ArrowDown}');
			await expect.element(input).toHaveAttribute('aria-expanded', 'true');

			const ariaControls = input.element().getAttribute('aria-controls');
			expect(ariaControls).toMatch(/^combobox-listbox-/);
		});

		it('updates aria-activedescendant when navigating', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			// Open and navigate
			await input.click();
			await userEvent.keyboard('{ArrowDown}');
			await userEvent.keyboard('{ArrowDown}');

			const activeDescendant = input.element().getAttribute('aria-activedescendant');
			expect(activeDescendant).toBeTruthy();
			expect(activeDescendant).toMatch(/^combobox-item-/);
		});
	});

	describe('Typing behavior', () => {
		it('opens popover when typing with trigger="focus"', async () => {
			const screen = await render(ComboBoxTest, { trigger: 'focus' });
			const input = screen.getByRole('combobox');

			// Click to focus and trigger open (trigger="focus")
			await input.click();

			await expect.element(input).toHaveAttribute('aria-expanded', 'true');
		});

		it('updates input value when typing', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await input.click();
			await userEvent.type(input.element(), 'Arg');

			await expect.element(input).toHaveValue('Arg');
		});
	});

	describe('Keyboard navigation', () => {
		it('opens on ArrowDown', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await input.click();
			await userEvent.keyboard('{ArrowDown}');

			await expect.element(input).toHaveAttribute('aria-expanded', 'true');
		});

		it('opens on ArrowUp', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			await input.click();
			await userEvent.keyboard('{ArrowUp}');

			await expect.element(input).toHaveAttribute('aria-expanded', 'true');
		});

		it('closes on Escape', async () => {
			const screen = await render(ComboBoxTest);
			const input = screen.getByRole('combobox');

			// Open
			await input.click();
			await userEvent.keyboard('{ArrowDown}');
			await expect.element(input).toHaveAttribute('aria-expanded', 'true');

			// Close
			await userEvent.keyboard('{Escape}');
			await expect.element(input).toHaveAttribute('aria-expanded', 'false');
		});
	});
});
