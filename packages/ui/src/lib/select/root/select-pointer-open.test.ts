import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SelectTest from './select-test.svelte';

const queryTrigger = () => document.querySelector<HTMLButtonElement>('[data-select-trigger]')!;
const queryListbox = () =>
	document.querySelector<HTMLElement>('[data-select-popover][data-state="open"] [role="listbox"]');
const focusedOption = () =>
	(document.activeElement as HTMLElement | null)?.getAttribute('role') === 'option'
		? (document.activeElement as HTMLElement).textContent?.trim()
		: null;

describe('Select opened by a pointer', () => {
	it('highlights no option when there is no value, as the menu does', async () => {
		await render(SelectTest);
		await userEvent.click(queryTrigger());

		await expect.poll(queryListbox).toBeTruthy();
		// The list itself holds the focus, and no option shows a focus state.
		await expect.poll(() => document.activeElement).toBe(queryListbox());
		expect(queryListbox()!.querySelector('[data-focused]')).toBeNull();
	});

	it('starts the arrow keys at the first or the last option', async () => {
		await render(SelectTest);
		await userEvent.click(queryTrigger());
		await expect.poll(() => document.activeElement).toBe(queryListbox());

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(focusedOption).toBe('Apple');

		await userEvent.keyboard('{Escape}');
		await expect.poll(queryListbox).toBeNull();
		await userEvent.click(queryTrigger());
		await expect.poll(() => document.activeElement).toBe(queryListbox());

		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(focusedOption).toBe('Plum');
	});

	it('still focuses the selected option', async () => {
		await render(SelectTest, { defaultValue: 'kiwi' });
		await userEvent.click(queryTrigger());

		await expect.poll(focusedOption).toBe('Kiwi');
	});

	it('still focuses the first option when the keyboard opens the list', async () => {
		await render(SelectTest);
		queryTrigger().focus();
		await userEvent.keyboard('{ArrowDown}');

		await expect.poll(focusedOption).toBe('Apple');
	});
});
