import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import TransferListVirtualizedTest from './transfer-list-virtualized-test.svelte';

const list = (name: string) =>
	document.querySelector<HTMLElement>(`[role="listbox"][aria-label="${name}"]`)!;

function option(name: string) {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
		(element) => element.textContent?.trim() === name
	);
}

const focusedText = () => document.activeElement?.textContent?.trim() ?? null;

describe('TransferList (virtualized)', () => {
	// The moved rows leave the list, and the one that takes the place of the first of them
	// was far outside the window: the focus fell to the body.
	it('keeps the focus in the list after moving a long selection with Ctrl+Enter', async () => {
		await render(TransferListVirtualizedTest);
		await expect.poll(() => option('Donor 0001')).toBeTruthy();
		await userEvent.hover(document.querySelector<HTMLElement>('[data-testid="outside"]')!);

		list('Available').focus();
		await userEvent.keyboard('{Home}');
		await expect.poll(focusedText).toBe('Donor 0001');
		await userEvent.keyboard(' ');
		for (let step = 0; step < 40; step += 1) {
			await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
		}
		await expect.poll(focusedText).toBe('Donor 0041');

		await userEvent.keyboard('{Control>}{Enter}{/Control}');

		await expect
			.poll(() => list('Selected').querySelectorAll('[role="option"]').length)
			.toBeGreaterThan(0);
		await expect.poll(focusedText).toBe('Donor 0042');
		expect(document.activeElement).not.toBe(document.body);
		expect(list('Available').contains(document.activeElement)).toBe(true);
	});
});
