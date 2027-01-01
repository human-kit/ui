import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DialogFromMenuTest from './dialog-from-menu-test.svelte';

const dialog = () => document.querySelector('[role="dialog"]');

describe('Dialog opened from a menu item', () => {
	afterEach(() => {
		document.querySelectorAll('[role="dialog"]').forEach((d) => d.remove());
		document.querySelectorAll('[data-dialog-overlay]').forEach((o) => o.remove());
	});

	for (const mode of ['bound-open', 'trigger-in-item'] as const) {
		for (const close of ['Escape', 'Dismiss'] as const) {
			it(`keeps the focus on an element that exists after ${close} (${mode})`, async () => {
				const screen = await render(DialogFromMenuTest, { mode });
				const trigger = screen.getByRole('button', { name: 'Actions' }).element() as HTMLElement;

				await userEvent.click(trigger);
				await screen.getByRole('menuitem', { name: 'Edit' }).click();
				await expect.poll(dialog).toBeTruthy();
				await expect.poll(() => dialog()?.contains(document.activeElement)).toBe(true);

				if (close === 'Escape') await userEvent.keyboard('{Escape}');
				else await screen.getByRole('button', { name: 'Dismiss' }).click();
				await expect.poll(dialog).toBeNull();

				// The focus returns to the menu trigger, and never stays on the body.
				await expect.poll(() => document.activeElement).toBe(trigger);
			});
		}
	}

	it('returns the focus to the menu trigger after a selection with the keyboard', async () => {
		const screen = await render(DialogFromMenuTest);
		const trigger = screen.getByRole('button', { name: 'Actions' }).element() as HTMLElement;

		trigger.focus();
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Edit');
		await userEvent.keyboard('{Enter}');
		await expect.poll(dialog).toBeTruthy();
		await expect.poll(() => dialog()?.contains(document.activeElement)).toBe(true);

		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});
});
