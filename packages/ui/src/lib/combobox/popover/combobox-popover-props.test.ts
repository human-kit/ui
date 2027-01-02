import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComboBoxPopoverPropsTest from './combobox-popover-props-test.svelte';

describe('ComboBox.Popover forwarded props', () => {
	it('forwards placement to the underlying popover content', async () => {
		const screen = await render(ComboBoxPopoverPropsTest, {
			placement: 'top-start',
			shouldFlip: false
		});
		const input = screen.getByRole('combobox');

		await input.click();
		await expect.poll(() => document.querySelector('[data-combobox-popover]')).toBeTruthy();

		await expect
			.poll(() => document.querySelector('[data-combobox-popover]')?.getAttribute('data-placement'))
			.toBe('top');
	});

	it('renders the panel as a presentation container, not an unnamed dialog', async () => {
		// axe `aria-dialog-name`: the popup of a combobox is its listbox; a `role="dialog"` with no
		// name around it was a violation.
		const screen = await render(ComboBoxPopoverPropsTest, {});
		await screen.getByRole('combobox').click();
		await expect.element(screen.getByRole('listbox')).toBeVisible();

		const panel = document.querySelector('[data-combobox-popover]');
		expect(panel?.getAttribute('role')).toBe('presentation');
		expect(panel?.hasAttribute('aria-modal')).toBe(false);
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('forwards shouldCloseOnEscape=false to keep the popover open', async () => {
		const screen = await render(ComboBoxPopoverPropsTest, { shouldCloseOnEscape: false });
		const input = screen.getByRole('combobox');

		await input.click();
		await expect.element(screen.getByRole('listbox')).toBeVisible();

		await userEvent.keyboard('{Escape}');

		await expect.element(screen.getByRole('listbox')).toBeVisible();
	});
});
