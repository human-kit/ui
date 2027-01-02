import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import PickerLockedOpenTest from './picker-locked-open-test.svelte';

const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
const hasFocusInPanel = () => !!panel()?.contains(document.activeElement);
const frames = () => new Promise((resolve) => setTimeout(resolve, 100));

// As `Popover`, `Menu` and `Select` do: the panel that is open stays open.
describe.each(['date', 'range', 'time'] as const)(
	'the open panel of a %s picker that the page locks',
	(picker) => {
		async function open(nonModal = false) {
			const screen = await render(PickerLockedOpenTest, { picker, nonModal });
			screen.getByRole('button', { name: 'Open' }).element().focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(panel).not.toBeNull();
			return screen;
		}

		it.each([
			['modal', false],
			['non-modal', true]
		])('keeps the focus when the picker becomes disabled: %s', async (_, nonModal) => {
			const screen = await open(nonModal);
			if (nonModal) panel()!.querySelector<HTMLElement>('[tabindex="0"]')!.focus();
			await expect.poll(hasFocusInPanel).toBe(true);
			await screen.rerender({ picker, nonModal, disabled: true });
			await frames();
			expect(hasFocusInPanel()).toBe(true);
			await userEvent.keyboard('{Escape}');
			await expect.poll(panel).toBeNull();
		});

		it('keeps the focus when it was on a button of the calendar', async (ctx) => {
			if (picker === 'time') ctx.skip();
			const screen = await open();
			await expect.poll(hasFocusInPanel).toBe(true);
			panel()!.querySelector('button')!.focus();
			await screen.rerender({ picker, disabled: true });
			await frames();
			expect(hasFocusInPanel()).toBe(true);
		});

		it('gives the focus to the input at the close when the picker becomes read-only', async () => {
			const screen = await open();
			await expect.poll(hasFocusInPanel).toBe(true);
			await screen.rerender({ picker, readonly: true });
			await frames();
			expect(hasFocusInPanel()).toBe(true);
			await userEvent.keyboard('{Escape}');
			await expect.poll(panel).toBeNull();
			// A read-only picker has no trigger.
			await expect
				.poll(() => document.activeElement)
				.toBe(document.querySelector('[role="group"] [role="spinbutton"]'));
		});
	}
);
