import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	bar,
	focusedText,
	openNames,
	panels,
	restCursor,
	tabStops,
	trigger
} from '../../test-utils/menubar.js';
import MenubarTest from '../root/menubar-test.svelte';

restCursor();

describe('Menubar.Content keyboard', () => {
	it('goes to the next and the previous menu and keeps one open', async () => {
		const onChange = vi.fn();
		render(MenubarTest, { onChange });
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Undo');
		expect(openNames()).toEqual(['Edit']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('Wrap');
		expect(openNames()).toEqual(['View']);
		// One report for each move, with no `null` between two menus.
		expect(onChange.mock.calls.map(([value]) => value)).toEqual(['file', 'edit', 'file', 'view']);
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(focusedText()).toBe('Wrap');
	});

	it('keeps the menu open at the ends without loop', async () => {
		render(MenubarTest, { loop: false });
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowLeft}');
		expect(openNames()).toEqual(['File']);
		expect(focusedText()).toBe('New');
	});

	it('opens and closes a submenu, and goes to the next menu from it', async () => {
		render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowDown}{ArrowRight}');
		await expect.poll(focusedText).toBe('Email');
		expect(openNames()).toEqual(['File', 'Share']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('Share');
		expect(openNames()).toEqual(['File']);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Email');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Undo');
		await expect.poll(openNames).toEqual(['Edit']);
		await expect.poll(() => document.querySelectorAll('[role="menu"]').length).toBe(1);
	});

	it('leaves the arrow keys to a field in the panel', async () => {
		render(MenubarTest, { defaultValue: 'edit' });
		await expect.poll(() => panels().length).toBe(1);
		const input = document.querySelector<HTMLInputElement>('input[aria-label="Find"]')!;
		input.closest('[role="menuitem"]')!.removeAttribute('role');
		input.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual(['Edit']);
		expect(document.activeElement).toBe(input);
	});

	it('returns the focus to the trigger with Escape', async () => {
		render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Undo');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.activeElement).toBe(trigger('Edit'));
		expect(trigger('Edit').getAttribute('data-focus-visible')).toBe('true');
		expect(tabStops()).toEqual(['Edit']);
		// The bar is closed: the arrow keys only move the focus.
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual([]);
		expect(focusedText()).toBe('View');
	});

	it('follows fast presses through the menus', async () => {
		render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		for (let i = 0; i < 4; i++) {
			document.activeElement!.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
			);
		}
		await expect.poll(openNames).toEqual(['Edit']);
		await expect.poll(focusedText).toBe('Undo');
	});

	it('runs an item and closes', async () => {
		const onAction = vi.fn();
		render(MenubarTest, { onAction });
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{Enter}');
		expect(onAction).toHaveBeenCalledExactlyOnceWith('new');
		await expect.poll(() => document.activeElement).toBe(trigger('File'));
		expect(openNames()).toEqual([]);
	});
});

describe('Menubar right to left', () => {
	it('swaps the arrow keys of the bar and of the submenus', async () => {
		render(MenubarTest, { dir: 'rtl' });
		trigger('File').focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(focusedText()).toBe('Edit');
		await userEvent.keyboard('{ArrowRight}{Enter}');
		await expect.poll(focusedText).toBe('New');
		expect(panels()[0].getAttribute('dir')).toBe('rtl');

		await userEvent.keyboard('{ArrowDown}{ArrowLeft}');
		await expect.poll(focusedText).toBe('Email');
		await expect
			.poll(() => document.querySelectorAll('[role="menu"]')[1]?.getAttribute('data-placement'))
			.toBe('left');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(focusedText).toBe('Share');
		expect(openNames()).toEqual(['File']);
		// The key that goes back does not open the submenu again: it goes to the menu before.
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(openNames).toEqual(['View']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(openNames).toEqual(['File']);
	});
});

describe('Menubar vertical', () => {
	it('moves with the up and down keys, and opens at the side', async () => {
		render(MenubarTest, { orientation: 'vertical' });
		expect(bar().getAttribute('aria-orientation')).toBe('vertical');
		trigger('File').focus();
		await userEvent.keyboard('{ArrowDown}');
		expect(focusedText()).toBe('Edit');
		await userEvent.keyboard('{ArrowUp}{ArrowRight}');
		await expect.poll(focusedText).toBe('New');
		await expect.poll(() => panels()[0].getAttribute('data-placement')).toBe('right');
		await userEvent.keyboard('{ArrowRight}');
		expect(openNames()).toEqual(['File']);
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => document.activeElement).toBe(trigger('File'));
		expect(openNames()).toEqual([]);
	});

	it('opens with ArrowLeft in a right-to-left page', async () => {
		render(MenubarTest, { orientation: 'vertical', dir: 'rtl' });
		trigger('File').focus();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(focusedText).toBe('New');
		await expect.poll(() => panels()[0].getAttribute('data-placement')).toBe('left');
	});
});
