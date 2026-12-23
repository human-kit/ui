import { describe, it, expect, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import PopoverTest from './popover-test.svelte';
import PopoverBindTest from './popover-bind-test.svelte';
import PopoverTwoPopoversTest from './popover-two-popovers-test.svelte';
import { expectNoFalseFocusAttributes } from '../../test-utils/focus-contract.js';

describe('Popover', () => {
	// Clean up any portaled content after each test
	afterEach(() => {
		const dialogs = document.querySelectorAll('[role="dialog"]');
		dialogs.forEach((d) => d.remove());
	});

	describe('Visibility', () => {
		it('is hidden by default', async () => {
			render(PopoverTest);

			// Popover should not be visible initially
			const dialog = document.querySelector('[role="dialog"]');
			expect(dialog).toBeNull();
		});

		it('opens when clicking the trigger', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			// Use expect.poll for Portal content
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		});

		it('closes when pressing Escape', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			// Open popover
			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			// Press Escape
			await userEvent.keyboard('{Escape}');

			// Wait for popover to close
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			await expect.poll(() => trigger.element()?.getAttribute('data-focused')).toBe('true');
			await expect.poll(() => trigger.element()?.getAttribute('data-focus-visible')).toBe('true');
			await expect.poll(() => document.activeElement).toBe(trigger.element());
		});

		it('closes on an outside click of a focusable element and leaves the focus there', async () => {
			const screen = render(PopoverTest, { nonModal: true });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });
			// A field, and not a button: Safari does not give the focus to a button that is pressed.
			const outside = document.createElement('input');
			outside.setAttribute('aria-label', 'Outside field');
			// Away from the popover, which floats under the trigger.
			outside.style.cssText = 'position: fixed; right: 0; bottom: 0;';
			document.body.appendChild(outside);

			try {
				await trigger.click();
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

				// Non-modal: a modal popover makes the page inert, thus nothing outside it can take
				// the focus, and every outside press is a press on nothing focusable.
				await userEvent.click(outside);

				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				// The pressed element keeps its native focus, and the trigger shows no focus
				// state it does not have.
				// Safari gives the focus to no button on a press: it stays on the page there.
				const holder = server.browser === 'webkit' ? document.body : outside;
				await expect.poll(() => document.activeElement).toBe(holder);
				expect(trigger.element()?.getAttribute('data-focused')).toBeNull();
				expect(trigger.element()?.getAttribute('data-focus-visible')).toBeNull();
			} finally {
				outside.remove();
			}
		});

		it('returns the focus to the trigger after an outside press on nothing focusable', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });
			const outside = document.createElement('p');
			outside.textContent = 'Outside text';
			document.body.appendChild(outside);

			try {
				await trigger.click();
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

				// Dispatched by hand: a modal popover is inert to the pointer of the test runner. A
				// paragraph takes no focus, so nothing moves it here.
				outside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				// A press on the background leaves the focus on the body, and a keyboard user
				// would have nowhere to continue from.
				await expect.poll(() => document.activeElement).toBe(trigger.element());
				expect(trigger.element()?.getAttribute('data-focused')).toBe('true');
				expect(trigger.element()?.getAttribute('data-focus-visible')).toBeNull();
			} finally {
				outside.remove();
			}
		});

		it('respects shouldCloseOnEscape=false', async () => {
			const screen = render(PopoverTest, { shouldCloseOnEscape: false });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			// Open popover
			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			// Press Escape - should NOT close
			await userEvent.keyboard('{Escape}');

			// Small delay then check it's still there
			await new Promise((r) => setTimeout(r, 100));
			const dialog = document.querySelector('[role="dialog"]');
			expect(dialog).toBeTruthy();
		});

		it('closes on blur in non-modal mode and leaves focus where the user moved it', async () => {
			const externalButton = document.createElement('button');
			externalButton.textContent = 'External Button';
			document.body.appendChild(externalButton);

			try {
				const screen = render(PopoverTest, { nonModal: true });
				const trigger = screen.getByRole('button', { name: 'Open Popover' });

				await trigger.click();
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

				externalButton.focus();

				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				// INVERTED (previously asserted focus returned to the trigger): a
				// 'focus-out' close must not yank focus back — the element the user
				// just focused keeps it (APG/React Aria/Radix behavior).
				await expect.poll(() => document.activeElement).toBe(externalButton);
			} finally {
				externalButton.remove();
			}
		});

		it('cleans transient trigger focus attrs on blur after restore', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });
			const outside = document.createElement('button');
			document.body.appendChild(outside);

			try {
				await trigger.click();
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

				await userEvent.keyboard('{Escape}');
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				await expect.poll(() => trigger.element()?.getAttribute('data-focused')).toBe('true');
				await expect.poll(() => trigger.element()?.getAttribute('data-focus-visible')).toBe('true');

				outside.focus();

				await expect.poll(() => trigger.element()?.getAttribute('data-focused')).toBeNull();
				await expect.poll(() => trigger.element()?.getAttribute('data-focus-visible')).toBeNull();
			} finally {
				outside.remove();
			}
		});

		it('never serializes false focus-state attributes', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			expectNoFalseFocusAttributes();

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
			expectNoFalseFocusAttributes();

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			expectNoFalseFocusAttributes();
		});
	});

	describe('Two popovers', () => {
		it('opens a second popover pressed before the first one returns the focus', async () => {
			const screen = render(PopoverTwoPopoversTest);
			const first = screen.getByRole('button', { name: 'First' }).element() as HTMLElement;
			const second = screen.getByRole('button', { name: 'Second' }).element() as HTMLElement;
			first.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			// The first popover gives the focus back to its trigger one frame after Escape. A frame
			// can last long (a tab in the background), so the press on the second trigger comes in
			// the same task here, before any frame.
			document.activeElement?.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
			);
			flushSync();
			second.focus();
			second.click();
			flushSync();

			// Wait past the frame of the first popover: the second popover, which closes on blur,
			// stays open, and the focus stays where the press put it.
			await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
			await new Promise((resolve) => setTimeout(resolve, 100));
			const open = document.querySelector('[role="dialog"][data-state="open"]');
			expect(open?.textContent).toContain('Beta');
			expect(document.activeElement).not.toBe(first);
		});
	});

	describe('Accessibility', () => {
		it('has role="dialog"', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		});

		it('has aria-modal="true" for modal popovers', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect
				.poll(() => document.querySelector('[role="dialog"]')?.getAttribute('aria-modal'))
				.toBe('true');
		});

		it('has aria-modal="false" for non-modal popovers', async () => {
			const screen = render(PopoverTest, { nonModal: true });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect
				.poll(() => document.querySelector('[role="dialog"]')?.getAttribute('aria-modal'))
				.toBe('false');
		});

		it('returns focus to trigger when closed', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			// Open popover
			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			// Press Escape to close
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();

			// Focus should return to trigger - use document.activeElement since trigger may be the same element
			await expect.poll(() => document.activeElement?.textContent).toContain('Open Popover');
		});
	});

	describe('Two-way binding (default)', () => {
		// Regression: controlled-ness used to be inferred from `open !== undefined`, so a
		// `bind:open` seeded with `false` was misread as controlled. The component then
		// refused to write back and the popover never opened at all.
		it('opens from the trigger when bound with bind:open', async () => {
			const screen = render(PopoverBindTest);

			await screen.getByRole('button', { name: 'Open Popover' }).click();

			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		});

		it('writes the new state back to the bound variable', async () => {
			const screen = render(PopoverBindTest);
			const bound = () => document.querySelector('[data-testid="bound-state"]')?.textContent;

			await screen.getByRole('button', { name: 'Open Popover' }).click();
			await expect.poll(bound).toBe('open');

			await userEvent.keyboard('{Escape}');

			await expect.poll(bound).toBe('closed');
		});
	});

	describe('Controlled Mode', () => {
		it('respects controlled open prop', async () => {
			render(PopoverTest, { open: true });

			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		});

		it('calls onOpenChange callback', async () => {
			const { vi } = await import('vitest');
			const onOpenChangeMock = vi.fn();

			const screen = render(PopoverTest, { onOpenChange: onOpenChangeMock });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			expect(onOpenChangeMock).toHaveBeenCalledWith(
				true,
				expect.objectContaining({ reason: 'trigger-press' })
			);

			await userEvent.keyboard('{Escape}');
			expect(onOpenChangeMock).toHaveBeenLastCalledWith(
				false,
				expect.objectContaining({ reason: 'escape-key' })
			);
		});

		it('stays open after Escape when a controlled parent ignores onOpenChange', async () => {
			// A controlled parent owns the state: if it does not flow `false` back
			// down, the popover must remain open (the child must not overwrite the prop).
			// This requires opting in — passing `open` alone no longer implies it, because
			// `bind:open={value}` looks identical from here and must keep working.
			render(PopoverTest, { open: true, controlledOpen: true, onOpenChange: () => {} });
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			await userEvent.keyboard('{Escape}');

			await new Promise((r) => setTimeout(r, 100));
			expect(document.querySelector('[role="dialog"]')).toBeTruthy();
		});

		it('allows cancel() to prevent opening while uncontrolled', async () => {
			const screen = render(PopoverTest, {
				onOpenChange: (nextOpen, details) => {
					if (nextOpen) details.cancel();
				}
			});
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		});
	});

	describe('Positioning', () => {
		it('is positioned near the trigger', async () => {
			const screen = render(PopoverTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
			const dialogRect = dialog.getBoundingClientRect();

			// Dialog should be positioned (has some position)
			expect(dialogRect.top).toBeGreaterThan(0);
		});
	});
});
