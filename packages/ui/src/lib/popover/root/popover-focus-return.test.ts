import { describe, it, expect, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import PopoverFocusReturnTest from './popover-focus-return-test.svelte';

const panel = () => document.querySelector('[role="dialog"][data-state="open"]');

async function openPopover(screen: Awaited<ReturnType<typeof render>>, focusInPanel = true) {
	const trigger = screen.getByRole('button', { name: 'Open Popover' });
	// Read now: while the modal is open the page is inert and the locator finds nothing.
	const element = trigger.element() as HTMLElement;
	element.focus();
	await userEvent.keyboard('{Enter}');
	await expect.poll(panel).toBeTruthy();
	if (focusInPanel) {
		await expect.poll(() => panel()?.contains(document.activeElement)).toBe(true);
	}
	return element;
}

describe('Popover focus return', () => {
	afterEach(() => {
		document.querySelectorAll('[role="dialog"]').forEach((node) => node.remove());
	});

	it('returns the focus to the trigger on Escape', async () => {
		const screen = await render(PopoverFocusReturnTest);
		const trigger = await openPopover(screen);

		await userEvent.keyboard('{Escape}');

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when a button in the panel sets the bound open to false', async () => {
		const screen = await render(PopoverFocusReturnTest);
		const trigger = await openPopover(screen);

		await screen.getByRole('button', { name: 'Set open false' }).click();

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
		// A press closed it: the trigger takes the focus without a focus ring.
		expect(trigger.getAttribute('data-focus-visible')).toBeNull();
	});

	it('returns the focus to the trigger when the parent sets the bound open to false', async () => {
		const screen = await render(PopoverFocusReturnTest);
		const trigger = await openPopover(screen);

		flushSync(() => screen.component.closeFromOutside());

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('keeps the focus where the user put it when a non-modal popover closes from outside', async () => {
		const screen = await render(PopoverFocusReturnTest, { nonModal: true });
		const trigger = await openPopover(screen, false);
		const field = screen.getByRole('textbox', { name: 'Outside field' });
		// A non-modal popover lets the user work on the page while it stays open.
		(field.element() as HTMLElement).focus();
		await expect.poll(() => document.activeElement).toBe(field.element());

		flushSync(() => screen.component.closeFromOutside());

		await expect.poll(panel).toBeNull();
		await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
		expect(document.activeElement).toBe(field.element());
		expect(document.activeElement).not.toBe(trigger);
	});
});
