import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import {
	focusedText,
	openNames,
	panels,
	restCursor,
	tabStops,
	tap,
	trigger
} from '../../test-utils/menubar.js';
import type { MenubarChangeDetails, MenubarValue } from '../index.js';
import MenubarTest from '../root/menubar-test.svelte';

const rest = restCursor();

describe('Menubar.Trigger keyboard', () => {
	it('moves the focus with the arrow keys, Home and End, and opens nothing', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('Edit');
		expect(tabStops()).toEqual(['Edit']);
		await userEvent.keyboard('{End}');
		expect(focusedText()).toBe('View');
		await userEvent.keyboard('{ArrowRight}');
		expect(focusedText()).toBe('File');
		await userEvent.keyboard('{ArrowLeft}');
		expect(focusedText()).toBe('View');
		await userEvent.keyboard('{Home}');
		expect(focusedText()).toBe('File');
		expect(openNames()).toEqual([]);
	});

	it('stops at the ends without loop', async () => {
		await render(MenubarTest, { loop: false });
		trigger('File').focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(focusedText()).toBe('File');
		await userEvent.keyboard('{End}{ArrowRight}');
		expect(focusedText()).toBe('View');
	});

	it.each(['{Enter}', ' ', '{ArrowDown}'])('opens with %s on the first item', async (key) => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard(key);
		await expect.poll(focusedText).toBe('New');
		expect(openNames()).toEqual(['File']);
	});

	it('opens with ArrowUp on the last item', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{ArrowUp}');
		await expect.poll(focusedText).toBe('Quit');
	});

	it('finds a menu by the text that the user types', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('e');
		expect(focusedText()).toBe('Edit');
		await new Promise((resolve) => setTimeout(resolve, 550));
		// `textValue` replaces the content.
		await userEvent.keyboard('v');
		expect(focusedText()).toBe('Edit');
		await new Promise((resolve) => setTimeout(resolve, 550));
		await userEvent.keyboard('zo');
		expect(focusedText()).toBe('View');
	});

	it('leaves the keys with a modifier to the browser', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		const event = new KeyboardEvent('keydown', {
			key: 'ArrowRight',
			altKey: true,
			bubbles: true,
			cancelable: true
		});
		trigger('File').dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
		expect(focusedText()).toBe('File');
	});

	it('is one tab stop, and Tab from a panel leaves the bar', async () => {
		await render(MenubarTest);
		trigger('File').focus();
		await userEvent.keyboard('{Tab}');
		expect(focusedText()).toBe('After');
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(focusedText()).toBe('File');
		await userEvent.keyboard('{Enter}');
		await expect.poll(focusedText).toBe('New');
		await userEvent.keyboard('{Tab}');
		await expect.poll(focusedText).toBe('After');
		await expect.poll(openNames).toEqual([]);
	});
});

describe('Menubar.Trigger pointer', () => {
	it('opens on a click, and closes on a second click', async () => {
		await render(MenubarTest);
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		// A pointer open highlights no item, as in Menu.
		await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('menu');
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual([]);
	});

	it('does not open on hover while the bar is closed', async () => {
		await render(MenubarTest);
		await userEvent.hover(trigger('Edit'));
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openNames()).toEqual([]);
	});

	it('switches on hover once a menu is open, and the keyboard continues from there', async () => {
		const onChange = vi.fn();
		await render(MenubarTest, { onChange });
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		await userEvent.hover(trigger('Edit'));
		await expect.poll(openNames).toEqual(['Edit']);
		await expect.poll(() => panels()[0]?.contains(document.activeElement)).toBe(true);
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(openNames()).toEqual(['Edit']);
		expect(onChange.mock.calls.map(([value, { reason }]) => [value, reason])).toEqual([
			['file', 'trigger-press'],
			['edit', 'hover']
		]);
		expect(onChange.mock.calls[1][1].event.type).toBe('pointerenter');
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(openNames).toEqual(['View']);
	});

	it('keeps the menu of the keyboard when a trigger comes under a pointer at rest', async () => {
		await render(MenubarTest);
		const target = trigger('Edit');
		const { x, y } = target.getBoundingClientRect();
		const send = (type: string, clientX: number) =>
			target.dispatchEvent(
				new PointerEvent(type, {
					pointerType: 'mouse',
					bubbles: type === 'pointermove',
					clientX,
					clientY: y + 5
				})
			);
		send('pointermove', x + 5);
		trigger('File').focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(openNames).toEqual(['File']);
		// A panel that covered the trigger goes away: the browser sends this with the old position.
		send('pointerenter', x + 5);
		await new Promise((resolve) => setTimeout(resolve, 50));
		expect(openNames()).toEqual(['File']);
		send('pointermove', x + 8);
		await expect.poll(openNames).toEqual(['Edit']);
	});

	it('goes over a disabled menu', async () => {
		await render(MenubarTest, { editDisabled: true });
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		trigger('Edit').dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
		expect(openNames()).toEqual(['File']);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(openNames).toEqual(['View']);
	});

	it('switches with one tap', async () => {
		const onFileOpenChange = vi.fn();
		await render(MenubarTest, { onFileOpenChange });
		tap(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('menu');
		tap(trigger('View'));
		await expect.poll(openNames).toEqual(['View']);
		await new Promise((resolve) => setTimeout(resolve, 100));
		expect(openNames()).toEqual(['View']);
		expect(panels()[0].contains(document.activeElement)).toBe(true);
		expect(onFileOpenChange).toHaveBeenCalledTimes(2);
		tap(trigger('View'));
		await expect.poll(openNames).toEqual([]);
	});

	it.each(['horizontal', 'vertical'] as const)(
		'stays as it is when the consumer refuses the change, in a %s bar',
		async (orientation) => {
			const seen: [MenubarValue | null, string][] = [];
			let refuse: MenubarValue | null | undefined = 'file';
			await render(MenubarTest, {
				orientation,
				onChange: (value: MenubarValue | null, details: MenubarChangeDetails) => {
					seen.push([value, details.reason]);
					if (value === refuse) details.cancel();
				}
			});
			const settled = async (names: string[]) => {
				await new Promise((resolve) => setTimeout(resolve, 100));
				expect(openNames()).toEqual(names);
				await expect
					.poll(() => document.querySelectorAll('[role="menu"]').length)
					.toBe(names.length);
			};
			await userEvent.click(trigger('File'));
			await settled([]);
			refuse = 'edit';
			await userEvent.click(trigger('File'));
			await settled(['File']);
			await userEvent.hover(trigger('Edit'));
			await settled(['File']);
			await userEvent.click(trigger('Edit'), { force: true });
			await settled(['File']);
			// The menu that is open still has the keys.
			await userEvent.keyboard('{ArrowDown}');
			await expect.poll(focusedText).toBe('New');
			refuse = null;
			await userEvent.click(rest(), { force: true });
			await settled(['File']);
			await userEvent.click(trigger('File'));
			await settled(['File']);
			refuse = undefined;
			await userEvent.hover(trigger('View'));
			await settled(['View']);
			await userEvent.click(rest(), { force: true });
			await settled([]);
			expect(seen).toEqual([
				['file', 'trigger-press'],
				['file', 'trigger-press'],
				['edit', 'hover'],
				['edit', 'trigger-press'],
				[null, 'outside-press'],
				[null, 'trigger-press'],
				['view', 'hover'],
				[null, 'outside-press']
			]);
		}
	);

	it('closes on a press outside', async () => {
		await render(MenubarTest);
		await userEvent.click(trigger('File'));
		await expect.poll(openNames).toEqual(['File']);
		await userEvent.click(rest());
		await expect.poll(openNames).toEqual([]);
		await expect.poll(() => document.querySelectorAll('[role="menu"]').length).toBe(0);
	});
});
