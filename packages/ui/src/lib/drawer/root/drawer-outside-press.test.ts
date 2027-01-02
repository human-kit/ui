import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import DrawerOutsidePressTest from './drawer-outside-press-test.svelte';

async function open(props: Record<string, unknown>) {
	const onPagePress = vi.fn();
	const screen = await render(DrawerOutsidePressTest, { ...props, onPagePress });
	await userEvent.click(screen.getByRole('button', { name: 'Open' }));
	await expect.element(screen.getByRole('textbox')).toHaveFocus();
	return { screen, onPagePress };
}

const pressOutside = () =>
	userEvent.click(document.body, { position: { x: 300, y: 300 }, force: true });

describe('A press outside a drawer that stays open', () => {
	it.each([
		['does not close on it', false],
		['refuses the close', true]
	])('keeps the focus in a modal drawer that %s', async (_, refuses) => {
		const { screen } = await open({ refuses });
		// The page is hidden one frame after the focus moved.
		await expect.poll(() => document.querySelector('[inert]')).not.toBeNull();
		await pressOutside();
		await expect.element(screen.getByRole('textbox')).toHaveFocus();
		await userEvent.keyboard('hi');
		await expect.element(screen.getByRole('textbox')).toHaveValue('hi');
	});

	it.each([
		['does not close on it', false],
		['refuses the close', true]
	])('gives the press to the page when the page works and the drawer %s', async (_, refuses) => {
		const { screen, onPagePress } = await open({ refuses, modal: 'trap-focus' });
		await userEvent.click(screen.getByRole('button', { name: 'Page' }));
		expect(onPagePress).toHaveBeenCalledTimes(1);
		await expect.element(screen.getByRole('dialog')).toBeVisible();
	});
});
