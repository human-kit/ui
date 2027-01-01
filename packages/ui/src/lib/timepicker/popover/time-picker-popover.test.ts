import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import TimePickerTest from '../root/time-picker-test.svelte';
import TimePickerPopoverUnsafePropsTest from './time-picker-popover-unsafe-props-test.svelte';

describe('TimePicker.Popover', () => {
	afterEach(() => {
		const dialogs = document.querySelectorAll('[role="dialog"]');
		dialogs.forEach((dialog) => dialog.remove());
	});

	it('is hidden by default', async () => {
		await render(TimePickerTest);
		expect(document.querySelector('[role="dialog"]')).toBeNull();
	});

	it('respects defaultOpen from root', async () => {
		await render(TimePickerTest, { defaultOpen: true });
		await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
	});

	it('supports dialog accessible name', async () => {
		const screen = await render(TimePickerTest, {
			defaultOpen: true,
			popoverAriaLabel: 'Time picker panel'
		});
		await expect.poll(() => document.querySelector<HTMLElement>('[role="dialog"]')).toBeTruthy();
		const dialog = screen.getByRole('dialog', { name: 'Time picker panel' });
		expect(dialog.element()).toBeTruthy();
	});

	it('follows the props that change while it is open', async () => {
		const { rerender } = await render(TimePickerTest, {
			defaultOpen: true,
			popoverPlacement: 'bottom-start'
		});
		const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
		await expect.poll(() => panel()?.dataset.placement).toBe('bottom');

		await rerender({ popoverPlacement: 'right' });
		await expect.poll(() => panel()?.dataset.wanted).toBe('right');
		await expect.poll(() => panel()?.dataset.placement).toBe('right');
	});

	it('ignores unsafe forbidden Popover props and preserves internal dialog id', async () => {
		await render(TimePickerPopoverUnsafePropsTest);
		await expect.poll(() => document.querySelector<HTMLElement>('[role="dialog"]')).toBeTruthy();
		const dialog = document.querySelector<HTMLElement>('[role="dialog"]');

		expect(dialog?.id).not.toBe('unsafe-popover-id');
		expect(dialog?.id).toContain('-popover');
	});
});
