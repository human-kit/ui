import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import FocusTrapLayersTest, { type TrapLayer } from './focus-trap-layers-test.svelte';

const focused = () => document.activeElement?.textContent?.trim();
const layerIsOpen = () =>
	!!document.querySelector('[role="menu"], [aria-label="Panel"], [data-preview-card-content]');

async function setup(layer: TrapLayer, isLast = false) {
	const screen = await render(FocusTrapLayersTest, { layer, isLast });
	await expect.poll(focused).toBe('First');
	return screen;
}

describe('Tab in a layer with no trap above a dialog', () => {
	it.each([
		['the next control', false, 'After'],
		['the first control when the trigger is the last one', true, 'First']
	])('leaves a menu to %s', async (_, isLast, next) => {
		await setup('menu', isLast);
		await userEvent.keyboard('{Tab}{Enter}');
		await expect.poll(focused).toBe('One');
		await userEvent.keyboard('{Tab}');
		await expect.poll(focused).toBe(next);
		await expect.poll(layerIsOpen).toBe(false);
	});

	it('moves through a non-modal popover, and comes back to the dialog after it', async () => {
		const screen = await setup('popover');
		await userEvent.click(screen.getByRole('button', { name: 'Trigger' }));
		await userEvent.click(screen.getByRole('button', { name: 'One' }));
		await userEvent.keyboard('{Tab}');
		await expect.poll(focused).toBe('Two');
		expect(layerIsOpen()).toBe(true);
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		await expect.poll(focused).toBe('One');
		await userEvent.keyboard('{Tab}{Tab}');
		await expect.poll(focused).toBe('First');
		await expect.poll(layerIsOpen).toBe(false);
	});

	it('goes to the first control of a non-modal popover from the panel itself', async () => {
		const screen = await setup('popover');
		await userEvent.click(screen.getByRole('button', { name: 'Trigger' }));
		await userEvent.click(screen.getByText('Text', { exact: true }));
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Panel');
		await userEvent.keyboard('{Tab}');
		await expect.poll(focused).toBe('One');
		expect(layerIsOpen()).toBe(true);
	});

	it.each([
		['the next control', false, 'After'],
		['the first control when the link is the last one', true, 'First']
	])('moves through a preview card, and then to %s', async (_, isLast, next) => {
		await setup('card', isLast);
		await userEvent.keyboard('{Tab}');
		await expect.poll(layerIsOpen).toBe(true);
		await userEvent.keyboard('{Tab}');
		await expect.poll(focused).toBe('One');
		await userEvent.keyboard('{Tab}');
		await expect.poll(focused).toBe('Two');
		await userEvent.keyboard('{Tab}');
		await expect.poll(focused).toBe(next);
	});
});
