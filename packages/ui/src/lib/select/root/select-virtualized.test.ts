import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import SelectVirtualizedTest from './select-virtualized-test.svelte';

const listbox = () =>
	document.querySelector<HTMLElement>('[data-select-popover][data-state="open"] [role="listbox"]');

const options = () => Array.from(document.querySelectorAll<HTMLElement>('[role="option"]'));

function focusedOptionText() {
	const active = document.activeElement as HTMLElement | null;
	if (!active || active.getAttribute('role') !== 'option') return null;
	return active.textContent?.trim() ?? null;
}

/** Whether the option sits fully inside the scroller, not just in the DOM. */
function isInView(text: string) {
	const list = listbox();
	const option = options().find((element) => element.textContent?.trim() === text);
	if (!list || !option) return false;
	const bounds = list.getBoundingClientRect();
	const rect = option.getBoundingClientRect();
	return rect.top >= bounds.top - 0.5 && rect.bottom <= bounds.bottom + 0.5;
}

async function open() {
	const trigger = document.querySelector<HTMLButtonElement>('[data-select-trigger]')!;
	trigger.focus();
	await userEvent.keyboard('{ArrowDown}');
	await expect.poll(() => listbox()).toBeTruthy();
}

describe('Select (virtualized)', () => {
	it('renders a window of the options', async () => {
		await render(SelectVirtualizedTest);
		await open();

		await expect.poll(() => options().length).toBeGreaterThan(0);
		expect(options().length).toBeLessThan(40);
		expect(options()[0]).toHaveAttribute('aria-setsize', '2000');
	});

	it('opens on the selected option when it is far down the list', async () => {
		await render(SelectVirtualizedTest, { defaultValue: 'D-1500' });
		await open();

		await expect.poll(focusedOptionText).toBe('D-1500');
		await expect.poll(() => isInView('D-1500')).toBe(true);
		expect(options().length).toBeLessThan(40);
	});

	it('reaches the real ends with Home and End', async () => {
		await render(SelectVirtualizedTest);
		await open();

		await userEvent.keyboard('{End}');
		await expect.poll(focusedOptionText).toBe('D-2000');
		await expect.poll(() => isInView('D-2000')).toBe(true);

		await userEvent.keyboard('{Home}');
		await expect.poll(focusedOptionText).toBe('D-0001');
	});

	it('finds an option that is not rendered with the typeahead', async () => {
		await render(SelectVirtualizedTest);
		await open();

		await userEvent.keyboard('D-2');
		await expect.poll(focusedOptionText).toBe('D-2000');
	});

	it('moves ten options with PageDown past the rendered window', async () => {
		await render(SelectVirtualizedTest, { defaultValue: 'D-0100' });
		await open();
		await expect.poll(focusedOptionText).toBe('D-0100');

		for (let press = 0; press < 5; press += 1) {
			await userEvent.keyboard('{PageDown}');
		}
		await expect.poll(focusedOptionText).toBe('D-0150');
	});

	it('selects an option reached with End', async () => {
		await render(SelectVirtualizedTest);
		await open();

		await userEvent.keyboard('{End}');
		await expect.poll(focusedOptionText).toBe('D-2000');
		await userEvent.keyboard('{Enter}');

		await expect
			.poll(() => document.querySelector('[data-select-value]')?.textContent?.trim())
			.toBe('D-2000');
	});
});
