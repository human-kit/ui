import { describe, it, expect, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DrawerFocusReturnTest from './drawer-focus-return-test.svelte';

const panel = () => document.querySelector('[data-drawer-content]');

async function openDrawer(screen: ReturnType<typeof render>) {
	const trigger = screen.getByRole('button', { name: 'Open Drawer' });
	// Read now: while the modal is open the page is inert and the locator finds nothing.
	const element = trigger.element() as HTMLElement;
	await trigger.click();
	await expect.poll(panel).toBeTruthy();
	await expect.poll(() => panel()?.contains(document.activeElement)).toBe(true);
	return element;
}

describe('Drawer focus return', () => {
	afterEach(() => {
		document.querySelectorAll('[data-drawer-content]').forEach((node) => node.remove());
		document.querySelectorAll('[data-drawer-overlay]').forEach((node) => node.remove());
	});

	it('returns the focus to the trigger on Escape', async () => {
		const screen = render(DrawerFocusReturnTest);
		const trigger = await openDrawer(screen);

		await userEvent.keyboard('{Escape}');

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger after Drawer.Close', async () => {
		const screen = render(DrawerFocusReturnTest);
		const trigger = await openDrawer(screen);

		await screen.getByRole('button', { name: 'Dismiss' }).click();

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when a button in the panel sets the bound open to false', async () => {
		const screen = render(DrawerFocusReturnTest);
		const trigger = await openDrawer(screen);

		await screen.getByRole('button', { name: 'Set open false' }).click();

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger when the parent sets the bound open to false', async () => {
		const screen = render(DrawerFocusReturnTest);
		const trigger = await openDrawer(screen);

		flushSync(() => screen.component.closeFromOutside());

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});

	it('returns the focus to the trigger after an outside press on nothing focusable', async () => {
		const screen = render(DrawerFocusReturnTest);
		const trigger = await openDrawer(screen);

		// The panel is 200px tall at the bottom: the top of the page is outside it.
		await userEvent.click(document.body, { position: { x: 5, y: 5 } });

		await expect.poll(panel).toBeNull();
		await expect.poll(() => document.activeElement).toBe(trigger);
	});
});
