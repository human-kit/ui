import { beforeEach, describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ListBoxTest from '../root/listbox-test.svelte';

describe('ListBox.Item', () => {
	// A pointer at rest starts no hover, and a test leaves the pointer where the rows of the next
	// one render.
	beforeEach(() => userEvent.hover(document.body, { position: { x: 0, y: 0 } }));

	describe('Accessibility', () => {
		it('has role="option"', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			expect(options.length).toBe(5);
		});

		it('has unique id for each item', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			const ids = Array.from(options).map((el) => el.id);
			const uniqueIds = new Set(ids);
			expect(ids.length).toBe(uniqueIds.size);
		});

		it('has data-item-id attribute', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			expect(options[0].getAttribute('data-item-id')).toBe('apple');
			expect(options[1].getAttribute('data-item-id')).toBe('banana');
		});
	});

	describe('Selection State', () => {
		it('has aria-selected="false" by default', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			expect(options[0].getAttribute('aria-selected')).toBe('false');
		});

		it('has aria-selected="true" when selected', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			// Click to select first item
			const options = listbox.element().querySelectorAll('[role="option"]');
			await (options[0] as HTMLElement).click();

			expect(options[0].getAttribute('aria-selected')).toBe('true');
		});

		it('has data-selected attribute when selected', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await (options[0] as HTMLElement).click();

			const selectedOption = listbox.element().querySelector('[data-selected]');
			expect(selectedOption).toBeTruthy();
		});
	});

	describe('Focus State', () => {
		it('has data-focused when virtually focused', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const focusedOption = listbox.element().querySelector('[data-focused]');
			expect(focusedOption).toBeTruthy();
			expect(focusedOption?.textContent).toContain('Apple');
		});

		it('moves focus when navigating', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			let focusedOption = listbox.element().querySelector('[data-focused]');
			expect(focusedOption?.textContent).toContain('Apple');

			await userEvent.keyboard('{ArrowDown}');

			focusedOption = listbox.element().querySelector('[data-focused]');
			expect(focusedOption?.textContent).toContain('Banana');
		});

		it('has tabindex based on focus state', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const options = listbox.element().querySelectorAll('[role="option"]');
			// Focused item should have tabindex=0
			expect(options[0].getAttribute('tabindex')).toBe('0');
			// Others should have tabindex=-1
			expect(options[1].getAttribute('tabindex')).toBe('-1');
		});

		it('has data-focus-visible when focused via keyboard navigation', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const focusedOption = listbox.element().querySelector('[data-focused]');
			expect(focusedOption?.getAttribute('data-focus-visible')).toBe('true');
		});

		it('clears data-focus-visible after pointer interaction takes over', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const focusedOption = listbox.element().querySelector('[data-focused]') as HTMLElement | null;
			expect(focusedOption?.getAttribute('data-focus-visible')).toBe('true');

			await userEvent.click(focusedOption as HTMLElement);
			expect(focusedOption?.getAttribute('data-focus-visible')).toBeNull();
		});

		it('replaces focus-visible with hovered on pointer hover', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const focusedOption = listbox.element().querySelector('[data-focused]') as HTMLElement | null;
			expect(focusedOption?.getAttribute('data-focus-visible')).toBe('true');

			await userEvent.hover(focusedOption as HTMLElement);

			expect(focusedOption?.getAttribute('data-focus-visible')).toBeNull();
			expect(focusedOption?.getAttribute('data-hovered')).toBe('true');
		});

		it('clears hovered when keyboard focus-visible takes over again', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.hover(options[0] as HTMLElement);
			expect(options[0].getAttribute('data-hovered')).toBe('true');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			expect(options[0].getAttribute('data-hovered')).toBeNull();
			expect(options[0].getAttribute('data-focus-visible')).toBe('true');
		});

		it('restores data-focus-visible when keyboard navigation returns to a pointer-selected item', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.click(options[0] as HTMLElement);

			expect(options[0].getAttribute('data-focus-visible')).toBeNull();

			await userEvent.keyboard('{ArrowDown}');
			await userEvent.keyboard('{ArrowUp}');

			await expect.poll(() => options[0].getAttribute('data-focus-visible')).toBe('true');
			expect((options[0] as HTMLElement).matches(':focus-visible')).toBe(true);
		});
	});

	describe('Hover State', () => {
		it('has data-hovered on mouse enter', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.hover(options[0] as HTMLElement);

			expect(options[0].hasAttribute('data-hovered')).toBe(true);
		});

		it('removes data-hovered on mouse leave', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.hover(options[0] as HTMLElement);
			await userEvent.unhover(options[0] as HTMLElement);

			expect(options[0].hasAttribute('data-hovered')).toBe(false);
		});

		it('does not steal DOM focus on hover while focus is outside the listbox', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');
			const outside = screen.getByTestId('outside-input');

			await outside.click();
			const outsideEl = outside.element() as HTMLElement;
			expect(document.activeElement).toBe(outsideEl);

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.hover(options[1] as HTMLElement);

			// Hover highlight still applies, but DOM focus stays on the outside input.
			await expect.poll(() => options[1].getAttribute('data-hovered')).toBe('true');
			// Wait a frame for the deferred hover focus re-apply before asserting.
			await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
			expect(document.activeElement).toBe(outsideEl);
		});

		it('moves DOM focus on hover when focus is already inside the listbox', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.click(options[0] as HTMLElement);
			await expect.poll(() => document.activeElement === options[0]).toBe(true);

			await userEvent.hover(options[1] as HTMLElement);

			await expect.poll(() => document.activeElement === options[1]).toBe(true);
		});
	});

	describe('Pressed State', () => {
		it('has data-pressed while the pointer is held', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			(options[0] as HTMLElement).dispatchEvent(
				new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })
			);

			await expect.poll(() => options[0].getAttribute('data-pressed')).toBe('true');

			(options[0] as HTMLElement).dispatchEvent(
				new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 })
			);

			await expect.poll(() => options[0].getAttribute('data-pressed')).toBeNull();
		});

		it('keeps pointer press state tied to the item that started the press', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			const firstOption = options[0] as HTMLElement;
			const secondOption = options[1] as HTMLElement;
			const pointerId = 1;

			firstOption.dispatchEvent(
				new PointerEvent('pointerdown', {
					bubbles: true,
					cancelable: true,
					button: 0,
					buttons: 1,
					pointerId
				})
			);
			await expect.poll(() => firstOption.getAttribute('data-pressed')).toBe('true');

			firstOption.dispatchEvent(
				new PointerEvent('pointerout', {
					bubbles: true,
					cancelable: true,
					button: 0,
					buttons: 1,
					pointerId
				})
			);
			await expect.poll(() => firstOption.getAttribute('data-pressed')).toBeNull();

			secondOption.dispatchEvent(
				new PointerEvent('pointerover', {
					bubbles: true,
					cancelable: true,
					button: 0,
					buttons: 1,
					pointerId
				})
			);
			expect(secondOption.getAttribute('data-pressed')).toBeNull();

			firstOption.dispatchEvent(
				new PointerEvent('pointerover', {
					bubbles: true,
					cancelable: true,
					button: 0,
					buttons: 1,
					pointerId
				})
			);
			await expect.poll(() => firstOption.getAttribute('data-pressed')).toBe('true');

			window.dispatchEvent(
				new PointerEvent('pointerup', {
					button: 0,
					buttons: 0,
					pointerId
				})
			);
			await expect.poll(() => firstOption.getAttribute('data-pressed')).toBeNull();
		});

		it('has data-pressed while Enter is held on the focused item', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.keyboard('{Enter>}');

			await expect.poll(() => options[0].getAttribute('data-pressed')).toBe('true');

			await userEvent.keyboard('{/Enter}');
			await expect.poll(() => options[0].getAttribute('data-pressed')).toBeNull();
		});

		it('supports controlled pressed override and clears it when disabled', async () => {
			const screen = await render(ListBoxTest, {
				pressedIds: ['banana', 'cherry'],
				disabledKeys: ['cherry']
			});
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			expect(options[1].getAttribute('data-pressed')).toBe('true');
			expect(options[2].getAttribute('data-pressed')).toBeNull();
		});

		it('clears pressed state when focus moves while Space is still held', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			await listbox.click();
			await userEvent.keyboard('{Home}');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.keyboard('{Space>}');
			await expect.poll(() => options[0].getAttribute('data-pressed')).toBe('true');

			await userEvent.keyboard('{ArrowDown}');

			await expect.poll(() => options[0].getAttribute('data-pressed')).toBeNull();
			expect(options[1].getAttribute('data-pressed')).toBeNull();

			await userEvent.keyboard('{/Space}');
			for (const option of options) {
				expect(option.getAttribute('data-pressed')).toBeNull();
			}
		});
	});

	describe('Disabled State', () => {
		it('has aria-disabled when disabled', async () => {
			const screen = await render(ListBoxTest, { disabledKeys: ['cherry'] });
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			expect(options[2].getAttribute('aria-disabled')).toBe('true');
		});

		it('has data-disabled attribute when disabled', async () => {
			const screen = await render(ListBoxTest, { disabledKeys: ['cherry'] });
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			expect(options[2].hasAttribute('data-disabled')).toBe(true);
		});

		it('does not get hovered when disabled', async () => {
			const screen = await render(ListBoxTest, { disabledKeys: ['cherry'] });
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await userEvent.hover(options[2] as HTMLElement);

			expect(options[2].hasAttribute('data-hovered')).toBe(false);
		});
	});

	describe('Click Interaction', () => {
		it('selects on click', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await (options[1] as HTMLElement).click();

			expect(options[1].getAttribute('aria-selected')).toBe('true');
			expect(options[1].hasAttribute('data-selected')).toBe(true);
		});

		it('sets focus on click', async () => {
			const screen = await render(ListBoxTest);
			const listbox = screen.getByRole('listbox');

			const options = listbox.element().querySelectorAll('[role="option"]');
			await (options[3] as HTMLElement).click();

			expect(options[3].hasAttribute('data-focused')).toBe(true);
		});
	});

	// The modality can change while the element already holds focus, and no focus event fires
	// to report it. A key that the component ignores must bring the ring back, the same as in
	// React Aria and Base UI.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		await render(ListBoxTest);
		const option = document.querySelector<HTMLElement>('[role="option"]')!;

		await userEvent.click(option);
		await expect.poll(() => option.getAttribute('data-focused')).toBe('true');
		expect(option.getAttribute('data-focus-visible')).toBeNull();

		await userEvent.keyboard('{F9}');
		await expect.poll(() => option.getAttribute('data-focus-visible')).toBe('true');
	});

	describe('Pointer press', () => {
		it('adds one set of window listeners for all the items, and not one set for each item', async () => {
			const added: string[] = [];
			const original = window.addEventListener;
			window.addEventListener = function (
				this: Window,
				...args: Parameters<typeof original>
			): void {
				added.push(String(args[0]));
				return original.apply(this, args);
			} as typeof original;

			try {
				await render(ListBoxTest);
				await expect.poll(() => document.querySelectorAll('[role="option"]').length).toBe(5);
			} finally {
				window.addEventListener = original;
			}

			expect(added.filter((type) => type === 'pointerup').length).toBeLessThanOrEqual(1);
			expect(added.filter((type) => type === 'mouseup').length).toBeLessThanOrEqual(1);
		});

		it('clears the pressed state when the pointer ends outside the item', async () => {
			await render(ListBoxTest);
			const option = document.querySelector<HTMLElement>('[role="option"]')!;

			option.dispatchEvent(
				new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, button: 0, buttons: 1 })
			);
			await expect.poll(() => option.getAttribute('data-pressed')).toBe('true');

			window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
			await expect.poll(() => option.getAttribute('data-pressed')).toBeNull();
		});

		it('keeps the pressed state when another pointer ends', async () => {
			await render(ListBoxTest);
			const option = document.querySelector<HTMLElement>('[role="option"]')!;

			option.dispatchEvent(
				new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, button: 0, buttons: 1 })
			);
			await expect.poll(() => option.getAttribute('data-pressed')).toBe('true');

			window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 9 }));
			expect(option.getAttribute('data-pressed')).toBe('true');
		});
	});
});
