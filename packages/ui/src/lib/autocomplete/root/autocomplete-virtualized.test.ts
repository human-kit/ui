import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import AutocompleteVirtualizedTest from './autocomplete-virtualized-test.svelte';

const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
const input = () => document.querySelector<HTMLInputElement>('input')!;
const options = () =>
	Array.from(listbox().querySelectorAll<HTMLElement>('[role="option"]:not([data-empty])'));
const optionTexts = () => options().map((option) => option.textContent?.trim());

/** The text of the option the input points at with aria-activedescendant. */
function activeText() {
	const id = input().getAttribute('aria-activedescendant');
	return id ? (document.getElementById(id)?.textContent?.trim() ?? `missing ${id}`) : null;
}

function isInView(text: string) {
	const option = options().find((element) => element.textContent?.trim() === text);
	if (!option) return false;
	const bounds = listbox().getBoundingClientRect();
	const rect = option.getBoundingClientRect();
	return rect.top >= bounds.top - 0.5 && rect.bottom <= bounds.bottom + 0.5;
}

async function setup(props: Record<string, unknown> = {}) {
	await render(AutocompleteVirtualizedTest, props);
	await expect.poll(() => options().length).toBeGreaterThan(0);
	await userEvent.click(input());
}

describe('Autocomplete (virtualized)', () => {
	it('renders a window of the options, sized to the whole list', async () => {
		await setup();

		expect(options().length).toBeLessThan(30);
		expect(options()[0]).toHaveAttribute('aria-setsize', '2000');
		expect(options()[0]).toHaveAttribute('aria-posinset', '1');
		const spacer = listbox().querySelector<HTMLElement>('[data-listbox-spacer]');
		expect(spacer?.getBoundingClientRect().height).toBeCloseTo(2000 * 24, 0);
	});

	it('filters over the whole array and highlights the first result', async () => {
		await setup();

		await userEvent.fill(input(), 'Embryo 19');
		await expect.poll(() => optionTexts()[0]).toBe('Embryo 1900');
		await expect.poll(activeText).toBe('Embryo 1900');
		expect(document.querySelector('[role="status"]')?.textContent?.trim()).toBe(
			'100 results available'
		);
	});

	it('walks past the rendered window with the arrows', async () => {
		await setup();

		for (let step = 0; step < 30; step += 1) {
			await userEvent.keyboard('{ArrowDown}');
		}
		await expect.poll(activeText).toBe('Embryo 0031');
		await expect.poll(() => isInView('Embryo 0031')).toBe(true);
	});

	it('moves a page at a time with PageDown, past the rendered rows', async () => {
		await setup();

		for (let press = 0; press < 20; press += 1) {
			await userEvent.keyboard('{PageDown}');
		}
		await expect.poll(activeText).toMatch(/^Embryo \d{4}$/);
		const reached = Number(activeText()!.slice(-4));
		expect(reached).toBeGreaterThan(100);
		await expect.poll(() => isInView(activeText()!)).toBe(true);
	});

	it('keeps the highlight when its row scrolls out of the window', async () => {
		await setup();
		await userEvent.keyboard('{ArrowDown}{ArrowDown}');
		await expect.poll(activeText).toBe('Embryo 0003');

		listbox().scrollTop = 24 * 1000;
		listbox().dispatchEvent(new Event('scroll'));
		await expect.poll(optionTexts).toContain('Embryo 1001');

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(activeText).toBe('Embryo 0004');
	});

	it('selects an option that was never rendered before the keys reached it', async () => {
		await setup();

		await userEvent.fill(input(), 'Embryo 18');
		await expect.poll(activeText).toBe('Embryo 1800');
		for (let step = 0; step < 40; step += 1) {
			await userEvent.keyboard('{ArrowDown}');
		}
		await expect.poll(activeText).toBe('Embryo 1840');
		await userEvent.keyboard('{Enter}');

		await expect
			.poll(() => document.querySelector('[data-testid="selected"]')?.textContent)
			.toBe('E-1840');
	});

	it('skips the disabled keys', async () => {
		await setup({ disabledKeys: ['E-0002', 'E-0003'] });

		await expect.poll(activeText).toBe('Embryo 0001');
		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(activeText).toBe('Embryo 0004');
	});

	it('does not take with Enter a highlighted row that became disabled', async () => {
		const screen = await render(AutocompleteVirtualizedTest);
		await expect.poll(() => options().length).toBeGreaterThan(0);
		await userEvent.click(input());
		const selected = () => document.querySelector('[data-testid="selected"]')!.textContent;

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(activeText).toBe('Embryo 0002');
		await screen.rerender({ disabledIds: ['E-0002'] });
		await expect.poll(() => options()[1]).toHaveAttribute('aria-disabled', 'true');

		await userEvent.keyboard('{Enter}');
		expect(selected()).toBe('');

		await userEvent.keyboard('{ArrowDown}');
		await expect.poll(activeText).toBe('Embryo 0003');
		await userEvent.keyboard('{Enter}');
		await expect.poll(selected).toBe('E-0003');
	});

	it('shows the empty state and goes back to the top on a new search', async () => {
		await setup();

		listbox().scrollTop = 24 * 500;
		listbox().dispatchEvent(new Event('scroll'));
		await expect.poll(optionTexts).toContain('Embryo 0501');

		await userEvent.fill(input(), 'nothing like this');
		await expect
			.poll(() => listbox().querySelector('[data-empty]')?.textContent?.trim())
			.toBe('No embryos found');

		await userEvent.fill(input(), 'Embryo');
		await expect.poll(() => listbox().scrollTop).toBe(0);
		await expect.poll(() => optionTexts()[0]).toBe('Embryo 0001');
	});
});
