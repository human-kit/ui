import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ListBoxVirtualRangeTest from './listbox-virtual-range-test.svelte';

const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]')!;

function option(name: string) {
	return Array.from(document.querySelectorAll<HTMLElement>('[role="option"]')).find(
		(element) => element.textContent?.trim() === name
	);
}

const focusedText = () => document.activeElement?.textContent?.trim();

/** Keeps the real pointer off the rows: hovering a row hands it the focus. */
async function parkPointer() {
	await userEvent.hover(document.querySelector<HTMLElement>('[data-testid="outside-input"]')!);
}

async function setup(
	props: { count?: number; typeahead?: boolean; searchByNumber?: boolean } = {}
) {
	await render(ListBoxVirtualRangeTest, { count: 2000, ...props });
	await expect.poll(() => option('Row 0')).toBeTruthy();
	await parkPointer();
	listbox().focus();
	await userEvent.keyboard('{Home}');
	await expect.poll(focusedText).toBe('Row 0');
}

// The rendered window is a few dozen rows; every key below has to reach past it.
describe('ListBox keyboard over a virtualized list', () => {
	it('jumps past the window without reading a destroyed row', async () => {
		await setup();
		const warn = vi.spyOn(console, 'warn');

		await userEvent.keyboard('{End}');
		await expect.poll(focusedText).toBe('Row 1999');
		await userEvent.keyboard('{Home}');
		await expect.poll(focusedText).toBe('Row 0');

		const inert = warn.mock.calls.filter((call) => String(call[0]).includes('derived_inert'));
		warn.mockRestore();
		expect(inert).toHaveLength(0);
	});

	it('reaches the real ends with Home and End', async () => {
		await setup();

		await userEvent.keyboard('{End}');
		await expect.poll(focusedText).toBe('Row 1999');
		expect(option('Row 1999')).toHaveAttribute('aria-posinset', '2000');

		await userEvent.keyboard('{Home}');
		await expect.poll(focusedText).toBe('Row 0');
	});

	it('extends a range to the real end with Shift+End', async () => {
		await setup();

		await userEvent.keyboard('{Shift>}{End}{/Shift}');
		await expect.poll(focusedText).toBe('Row 1999');
		await expect.poll(() => option('Row 1999')?.getAttribute('aria-selected')).toBe('true');

		// A row in the middle, never rendered while the range was made, is inside it.
		listbox().scrollTop = 1000 * 24;
		await expect.poll(() => option('Row 1000')?.getAttribute('aria-selected')).toBe('true');
	});

	it('finds a row that is not rendered with the typeahead', async () => {
		await setup({ typeahead: true, searchByNumber: true });

		expect(option('Row 1500')).toBeUndefined();
		await userEvent.keyboard('1500');

		await expect.poll(focusedText).toBe('Row 1500');
	});

	it('selects the whole collection with Ctrl+A', async () => {
		await setup();

		await userEvent.keyboard('{Control>}a{/Control}');
		listbox().scrollTop = 1500 * 24;
		await expect.poll(() => option('Row 1500')?.getAttribute('aria-selected')).toBe('true');
	});

	it('steps past the rendered window with the arrows', async () => {
		await setup();

		for (let step = 0; step < 40; step += 1) {
			await userEvent.keyboard('{ArrowDown}');
		}
		await expect.poll(focusedText).toBe('Row 40');

		for (let step = 0; step < 40; step += 1) {
			await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
		}
		await expect.poll(focusedText).toBe('Row 80');
	});
});
