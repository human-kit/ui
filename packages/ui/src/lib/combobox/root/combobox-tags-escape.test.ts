import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import Fixture from './combobox-tags-dialog-test.svelte';

// A marked tag takes `Escape`: the dialog around the field must not close with it.

const dialog = () => document.querySelector('[role="dialog"]');
const listbox = () => document.querySelector('[role="listbox"]');
const marked = () => document.querySelector('[data-tag-id][data-focused]');

async function mount() {
	await render(Fixture);
	const input = () => document.querySelector<HTMLInputElement>('[role="combobox"]');
	await expect.poll(input).not.toBeNull();
	input()!.focus();
	await expect.poll(() => document.activeElement).toBe(input());
	return input()!;
}

describe('Escape on a marked tag of a ComboBox in a Dialog', () => {
	it('leaves the tag only, and the next one closes the dialog', async () => {
		const input = await mount();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(marked).not.toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(marked).toBeNull();
		expect(input.hasAttribute('aria-activedescendant')).toBe(false);
		// The dialog needs a moment to go, if this key closed it.
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(dialog()).not.toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
	});

	// `Enter` opens the list and keeps the mark: then one key closes the list and leaves the tag.
	it('closes an open list and leaves the tag, but not the dialog', async () => {
		const input = await mount();
		await userEvent.keyboard('{ArrowLeft}{Enter}');
		await expect.poll(listbox).not.toBeNull();
		expect(marked()).not.toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(listbox).toBeNull();
		expect(marked()).toBeNull();
		expect(input.getAttribute('aria-expanded')).toBe('false');
		await new Promise((resolve) => setTimeout(resolve, 200));
		expect(dialog()).not.toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(dialog).toBeNull();
	});
});
