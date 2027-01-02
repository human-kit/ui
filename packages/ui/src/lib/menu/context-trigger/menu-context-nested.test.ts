import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MenuContextNestedTest from './menu-context-nested-test.svelte';

async function setup() {
	const onOpenChange = vi.fn();
	const screen = await render(MenuContextNestedTest, { onOpenChange });
	return { screen, onOpenChange };
}

describe('A Menu.ContextTrigger in a different one', () => {
	it('opens only the menu of the inner surface on a right click', async () => {
		const { screen, onOpenChange } = await setup();
		await userEvent.click(screen.getByText('notes.txt'), { button: 'right' });
		await expect.element(screen.getByRole('menu', { name: 'File' })).toBeVisible();
		expect(onOpenChange.mock.calls).toEqual([['file', true]]);
	});

	it('opens only the menu of the inner surface with the keyboard', async () => {
		const { screen, onOpenChange } = await setup();
		(screen.getByTestId('file').element() as HTMLElement).focus();
		await userEvent.keyboard('{Shift>}{F10}{/Shift}');
		await expect.element(screen.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
		expect(onOpenChange.mock.calls).toEqual([['file', true]]);
	});

	it('opens the menu of the outer surface from the area around the inner one', async () => {
		const { screen, onOpenChange } = await setup();
		await userEvent.click(screen.getByTestId('folder'), {
			button: 'right',
			position: { x: 10, y: 10 }
		});
		await expect.element(screen.getByRole('menu', { name: 'Folder' })).toBeVisible();
		expect(onOpenChange.mock.calls).toEqual([['folder', true]]);
	});

	it('closes the menu of the outer surface when the inner one opens', async () => {
		const { screen } = await setup();
		await userEvent.click(screen.getByTestId('folder'), {
			button: 'right',
			position: { x: 10, y: 10 }
		});
		await expect.element(screen.getByRole('menuitem', { name: 'New file' })).toBeVisible();

		await userEvent.click(screen.getByText('notes.txt'), { button: 'right' });
		await expect.element(screen.getByRole('menuitem', { name: 'Rename' })).toBeVisible();
		await expect
			.element(screen.getByRole('menuitem', { name: 'New file' }))
			.not.toBeInTheDocument();
		await expect.element(screen.getByRole('menu', { name: 'File' })).toHaveFocus();
	});

	it('opens only the menu of the inner surface after a long press', async () => {
		const { screen, onOpenChange } = await setup();
		const file = screen.getByTestId('file').element();
		const { left, top } = file.getBoundingClientRect();
		const touch = {
			pointerType: 'touch',
			pointerId: 7,
			isPrimary: true,
			clientX: left + 8,
			clientY: top + 8,
			bubbles: true
		};
		file.dispatchEvent(new PointerEvent('pointerdown', touch));
		await expect.element(screen.getByRole('menu', { name: 'File' })).toBeVisible();
		// The outer surface has the default time of a long press.
		await new Promise((resolve) => setTimeout(resolve, 700));
		file.dispatchEvent(new PointerEvent('pointerup', touch));
		expect(onOpenChange.mock.calls).toEqual([['file', true]]);
	});
});
