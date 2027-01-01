import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import PopoverInPlaceTest from './popover-in-place-test.svelte';

const sheet = () => document.querySelector<HTMLElement>('[data-drawer-content][data-state="open"]');
const panel = () => sheet()?.querySelector<HTMLElement>('[data-top-layer]') ?? null;
const frames = () =>
	new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

async function openSheet(screen: Awaited<ReturnType<typeof render>>) {
	const trigger = screen.getByRole('button', { name: 'Filters' });
	// Read now: while the sheet is open the page is inert and the locator finds nothing.
	const element = trigger.element() as HTMLElement;
	element.focus();
	await userEvent.keyboard('{Enter}');
	await expect.poll(panel).toBeTruthy();
	await expect.poll(() => sheet()?.contains(document.activeElement)).toBe(true);
	return element;
}

describe('Popover.Content with positioning={false} in a Drawer', () => {
	afterEach(() => {
		document.querySelectorAll('[data-drawer-content], [data-drawer-overlay]').forEach((node) => {
			node.remove();
		});
	});

	it('renders in the drawer, with no position style, and only the drawer is modal', async () => {
		const screen = await render(PopoverInPlaceTest);
		await openSheet(screen);

		const element = panel()!;
		expect(element.style.position).toBe('');
		expect(element.style.top).toBe('');
		expect(element.style.left).toBe('');
		expect(element.hasAttribute('data-placement')).toBe(false);
		expect(element.getAttribute('aria-modal')).not.toBe('true');
		expect(document.querySelectorAll('[aria-modal="true"]')).toHaveLength(1);
		expect(sheet()!.getAttribute('aria-modal')).toBe('true');
	});

	it('keeps Tab in the drawer with one focus trap', async () => {
		const screen = await render(PopoverInPlaceTest);
		await openSheet(screen);

		for (let i = 0; i < 4; i += 1) {
			await userEvent.keyboard('{Tab}');
			expect(sheet()?.contains(document.activeElement)).toBe(true);
		}
		expect(panel()).toBeTruthy();
	});

	it('stays open after a press in the drawer outside the panel', async () => {
		const screen = await render(PopoverInPlaceTest);
		await openSheet(screen);

		await screen.getByRole('heading', { name: 'Filter the list' }).click();
		await frames();

		expect(panel()?.getAttribute('data-state')).toBe('open');
	});

	it('closes the popover and the drawer on Escape, and returns the focus to the trigger', async () => {
		const screen = await render(PopoverInPlaceTest);
		const trigger = await openSheet(screen);

		await userEvent.keyboard('{Escape}');

		await expect.poll(sheet).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});
});
