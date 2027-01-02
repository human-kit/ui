import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { axeViolations } from '../../test-utils/axe.js';
import { expectNoFalseFocusAttributes } from '../../test-utils/focus-contract.js';
import {
	bar,
	focusedText,
	openNames,
	panels,
	restCursor,
	tabStops,
	trigger
} from '../../test-utils/menubar.js';
import type { MenubarChangeDetails, MenubarValue } from '../index.js';
import MenubarSpreadTest from './menubar-spread-test.svelte';
import MenubarTest from './menubar-test.svelte';

restCursor();

describe('Menubar semantics', () => {
	it('is a menubar of menu items that name their panels', async () => {
		await render(MenubarTest);
		expect(bar().getAttribute('aria-orientation')).toBe('horizontal');
		expect(bar().getAttribute('data-state')).toBe('closed');
		const file = trigger('File');
		expect(file.getAttribute('role')).toBe('menuitem');
		expect(file.getAttribute('aria-haspopup')).toBe('menu');
		expect(file.getAttribute('aria-expanded')).toBe('false');
		expect(tabStops()).toEqual(['File']);

		await userEvent.click(file);
		await expect.poll(() => panels().length).toBe(1);
		expect(file.getAttribute('aria-expanded')).toBe('true');
		expect(file.getAttribute('data-state')).toBe('open');
		expect(bar().getAttribute('data-state')).toBe('open');
		expect(panels()[0].getAttribute('aria-labelledby')).toBe(file.id);
		expect(await axeViolations()).toBe('');
		expectNoFalseFocusAttributes();
	});

	it('runs the handlers of the consumer on a trigger', async () => {
		const onTriggerEvent = vi.fn();
		await render(MenubarTest, { onTriggerEvent });
		await userEvent.click(trigger('File'));
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.activeElement).toBe(trigger('File'));
		await userEvent.keyboard('{ArrowDown}');
		const seen = new Set(onTriggerEvent.mock.calls.map(([type]) => type));
		expect(seen).toEqual(new Set(['pointerenter', 'focusin', 'click', 'keydown']));
	});
});

describe('Menubar state', () => {
	it.each([
		['no value', {}],
		['a value with no binding', { value: null }]
	])('keeps the menu open when a spread changes, from %s', async (_name, given) => {
		const { rerender } = await render(MenubarSpreadTest, { ...given, 'data-n': 1 });
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		await rerender({ 'data-n': 2 });
		expect(bar().getAttribute('data-n')).toBe('2');
		expect(bar().getAttribute('data-state')).toBe('open');
		expect(openNames()).toEqual(['File']);
	});

	it('opens the menu of defaultValue', async () => {
		await render(MenubarTest, { defaultValue: 'edit' });
		await expect.poll(() => panels().length).toBe(1);
		expect(openNames()).toEqual(['Edit']);
	});

	it('follows a value from outside', async () => {
		const screen = await render(MenubarTest, { value: null });
		await screen.rerender({ value: 'view' });
		await expect.poll(openNames).toEqual(['View']);
		await screen.rerender({ value: 'file' });
		await expect.poll(openNames).toEqual(['File']);
		await expect.poll(() => panels()[0]?.contains(document.activeElement)).toBe(true);
		await screen.rerender({ value: null });
		await expect.poll(openNames).toEqual([]);
	});

	it('closes when the user goes back, in a bar that stays in the page', async () => {
		const onChange = vi.fn();
		history.pushState({}, '', '#next');
		try {
			await render(MenubarTest, { onChange });
			trigger('File').focus();
			await userEvent.keyboard('{Enter}');
			await expect.poll(focusedText).toBe('New');
			await userEvent.keyboard('{ArrowDown}{ArrowRight}');
			await expect.poll(focusedText).toBe('Email');
			history.back();
			await expect.poll(() => location.hash).toBe('');
			await expect.poll(openNames).toEqual([]);
			await expect.poll(() => document.querySelectorAll('[role="menu"]').length).toBe(0);
			expect(onChange.mock.calls.map(([value, { reason }]) => [value, reason])).toEqual([
				['file', 'trigger-press'],
				[null, 'history']
			]);
			await expect.poll(() => document.activeElement).toBe(trigger('File'));
		} finally {
			if (location.hash) history.back();
		}
	});

	it('stays open when the consumer refuses the close of a move back', async () => {
		history.pushState({}, '', '#next');
		try {
			await render(MenubarTest, {
				onChange: (value: MenubarValue | null, details: MenubarChangeDetails) => {
					if (value === null) details.cancel();
				}
			});
			await userEvent.click(trigger('File'));
			await expect.poll(openNames).toEqual(['File']);
			history.back();
			await expect.poll(() => location.hash).toBe('');
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(openNames()).toEqual(['File']);
		} finally {
			if (location.hash) history.back();
		}
	});

	it('disables all of the menus', async () => {
		await render(MenubarTest, { disabled: true });
		expect(bar().getAttribute('data-disabled')).toBe('true');
		expect(tabStops()).toEqual([]);
		for (const name of ['File', 'Edit', 'View']) {
			expect((trigger(name) as HTMLButtonElement).disabled).toBe(true);
		}
	});

	it('moves the tab stop when its menu becomes disabled or goes away', async () => {
		const screen = await render(MenubarTest, { withLogo: true });
		trigger('Edit').focus();
		await expect.poll(tabStops).toEqual(['Edit']);
		await screen.rerender({ editDisabled: true });
		expect(tabStops()).toEqual(['Logo']);
		trigger('Logo').focus();
		await screen.rerender({ withLogo: false });
		expect(tabStops()).toEqual(['File']);
	});

	it('orders the menus as the page does', async () => {
		const screen = await render(MenubarTest);
		await screen.rerender({ withLogo: true });
		trigger('Logo').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('File');
		await userEvent.keyboard('{Home}');
		expect(focusedText()).toBe('Logo');
	});

	it('keeps the checkbox and radio items of Menu', async () => {
		await render(MenubarTest, { defaultValue: 'view' });
		await expect.poll(() => panels().length).toBe(1);
		const wrap = panels()[0].querySelector('[role="menuitemcheckbox"]')!;
		await userEvent.click(wrap);
		expect(wrap.getAttribute('aria-checked')).toBe('true');
		expect(openNames()).toEqual(['View']);
		await userEvent.click(panels()[0].querySelectorAll('[role="menuitemradio"]')[1]);
		await expect.poll(openNames).toEqual([]);
	});

	it('leaves nothing in the page after it unmounts with a menu open', async () => {
		const screen = await render(MenubarTest, { defaultValue: 'file' });
		await expect.poll(() => panels().length).toBe(1);
		screen.unmount();
		expect(document.querySelectorAll('[role="menu"]').length).toBe(0);
		expect(document.body.style.overflow).toBe('');
	});
});
