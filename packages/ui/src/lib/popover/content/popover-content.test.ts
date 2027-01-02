import { describe, it, expect, afterEach } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import PopoverContentTest from './popover-content-test.svelte';
import PopoverContentControlledCloseTest from './popover-content-controlled-close-test.svelte';
import PopoverContentNestedTest from './popover-content-nested-test.svelte';
import PopoverContentStandaloneTest from './popover-content-standalone-test.svelte';
import { expectNoFalseFocusAttributes } from '../../test-utils/focus-contract.js';

describe('Popover.Content', () => {
	// Clean up any portaled content after each test
	afterEach(() => {
		const dialogs = document.querySelectorAll('[role="dialog"]');
		dialogs.forEach((d) => d.remove());
	});

	describe('Visibility', () => {
		it('is hidden by default', async () => {
			await render(PopoverContentTest);

			// Popover should not be visible initially
			const dialog = document.querySelector('[role="dialog"]');
			expect(dialog).toBeNull();
		});

		it('opens when trigger is clicked', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
		});

		it('exposes RAC-style presence data attributes while entering', async () => {
			const screen = await render(PopoverContentTest, { class: 'presence-animation' });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
			expect(dialog.getAttribute('data-state')).toBe('open');
			expect(dialog.getAttribute('data-entering')).toBe('true');
			expect(dialog.getAttribute('data-placement')).toMatch(/^(top|right|bottom|left)$/);

			dialog.dispatchEvent(new AnimationEvent('animationend', { bubbles: true }));
			await expect.poll(() => dialog.getAttribute('data-entering')).toBeNull();
		});

		it('closes when pressing Escape', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			await userEvent.keyboard('{Escape}');

			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			await expect.poll(() => trigger.element()?.getAttribute('data-focused')).toBe('true');
			await expect.poll(() => trigger.element()?.getAttribute('data-focus-visible')).toBe('true');
			await expect.poll(() => document.activeElement).toBe(trigger.element());
		});

		it('closes on an outside click of a focusable element and leaves the focus there', async () => {
			const screen = await render(PopoverContentTest, { nonModal: true });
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
				await expect.poll(() => document.activeElement).toBe(outside);
				expect(trigger.element()?.getAttribute('data-focused')).toBeNull();
				expect(trigger.element()?.getAttribute('data-focus-visible')).toBeNull();
			} finally {
				outside.remove();
			}
		});

		it('returns the focus to the trigger after an outside press on nothing focusable', async () => {
			const screen = await render(PopoverContentTest);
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
			const screen = await render(PopoverContentTest, { shouldCloseOnEscape: false });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			await userEvent.keyboard('{Escape}');

			// Small delay then check it's still there
			await new Promise((r) => setTimeout(r, 100));
			const dialog = document.querySelector('[role="dialog"]');
			expect(dialog).toBeTruthy();
		});

		it('allows cancel() to prevent close in standalone mode', async () => {
			await render(PopoverContentStandaloneTest);
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			// Focus a descendant first: a canceled close must not blur it — focus is
			// only released once the close is allowed to proceed.
			const innerButton = document.querySelector('.inner-btn') as HTMLElement;
			innerButton.focus();
			await expect.poll(() => document.activeElement).toBe(innerButton);

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
			expect(document.activeElement).toBe(innerButton);
		});

		/** Opens the popover in a scroller of its own, or in a page that scrolls. */
		async function openInScroller(
			scrolled: 'page' | 'holder',
			scrollTop = 0,
			position = '',
			pressed = ''
		) {
			const { vi } = await import('vitest');
			const onOpenChange = vi.fn();
			const screen = await render(PopoverContentTest, { nonModal: true, onOpenChange });
			const trigger = screen.getByRole('button', { name: 'Open Popover' }).element() as HTMLElement;
			const holder = trigger.parentElement!;
			trigger.style.position = position;
			trigger.style.top = '10px';
			const above = document.createElement('div');
			above.style.height = '100px';
			holder.prepend(above);
			const below = document.createElement('div');
			below.style.height = '3000px';
			holder.append(below);
			if (scrolled === 'holder') holder.style.cssText = 'height: 300px; overflow: auto;';
			const scroller = scrolled === 'page' ? document.scrollingElement! : holder;
			scroller.scrollTop = scrollTop;
			await new Promise((resolve) => setTimeout(resolve, 100));
			// The scale that a press gives the trigger while it opens the popover.
			trigger.style.scale = pressed;
			trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
			trigger.style.scale = '';
			await new Promise((resolve) => setTimeout(resolve, 100));
			return { screen, onOpenChange, trigger, above, scroller };
		}

		it.each(['page', 'holder'] as const)(
			'closes on the scroll of the %s, with the dedicated "scroll" reason',
			async (scrolled) => {
				const { screen, onOpenChange, scroller } = await openInScroller(scrolled);
				scroller.scrollTop = 40;
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				// Consumers can distinguish a scroll-away dismissal from a real outside press.
				expect(onOpenChange).toHaveBeenLastCalledWith(
					false,
					expect.objectContaining({ reason: 'scroll' })
				);
				scroller.scrollTop = 0;
				screen.unmount();
			}
		);

		// The browser scrolls to keep the content in place when something above it changes its height.
		it.each([
			['', ''],
			[', opened while a press had the trigger scaled', '0.8']
		])('stays open for a scroll that keeps the trigger in its place%s', async (_name, pressed) => {
			const { screen, onOpenChange, trigger, above, scroller } = await openInScroller(
				'holder',
				60,
				'',
				pressed
			);
			const { top } = trigger.getBoundingClientRect();
			let scrolls = 0;
			scroller.addEventListener('scroll', () => scrolls++);
			above.style.height = '130px';
			// Not every engine does it by itself.
			const moved = trigger.getBoundingClientRect().top - top;
			if (moved) scroller.scrollTop += moved;

			await expect.poll(() => scrolls).toBeGreaterThan(0);
			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(trigger.getBoundingClientRect().top).toBeCloseTo(top, 0);
			expect(document.querySelector('[role="dialog"]')).toBeTruthy();
			expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything());

			scroller.scrollTop += 40;
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			screen.unmount();
		});

		it('closes on a slow scroll, one pixel at a time', async () => {
			const { screen, scroller } = await openInScroller('holder');
			for (let top = 1; top <= 3; top++) {
				scroller.scrollTop = top;
				await new Promise((resolve) => setTimeout(resolve, 60));
			}
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			screen.unmount();
		});

		it.each(['fixed', 'sticky'])(
			'closes on the scroll of the page under a %s trigger',
			async (p) => {
				const { screen, trigger, scroller } = await openInScroller('page', 200, p);
				const { top } = trigger.getBoundingClientRect();
				scroller.scrollTop = 240;
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				expect(trigger.getBoundingClientRect().top).toBeCloseTo(top, 0);
				scroller.scrollTop = 0;
				screen.unmount();
			}
		);

		it('closes on a scroll that moves only the visual viewport of a page with a zoom', async () => {
			const { screen } = await openInScroller('holder');
			const viewport = window.visualViewport!;
			Object.defineProperty(viewport, 'offsetTop', { value: 40, configurable: true });
			document.dispatchEvent(new Event('scroll'));
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			delete (viewport as { offsetTop?: number }).offsetTop;
			screen.unmount();
		});

		it('stays open for the scroll of a scroller that does not hold the trigger', async () => {
			const { vi } = await import('vitest');
			const onOpenChange = vi.fn();
			const screen = await render(PopoverContentTest, { nonModal: true, onOpenChange });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });
			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const elsewhere = document.createElement('div');
			document.body.append(elsewhere);
			elsewhere.dispatchEvent(new Event('scroll', { bubbles: true }));
			elsewhere.remove();

			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(document.querySelector('[role="dialog"]')).toBeTruthy();
			expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything());
		});

		it('stays open for the scroll that follows the on-screen keyboard', async () => {
			const { screen, onOpenChange, scroller } = await openInScroller('holder');

			// The keyboard resizes the visual viewport, and then the browser scrolls the focused
			// field into view. The user did not scroll.
			window.visualViewport?.dispatchEvent(new Event('resize'));
			scroller.scrollTop = 40;
			expect(scroller.scrollTop).toBeCloseTo(40, 0);

			await new Promise((resolve) => setTimeout(resolve, 100));
			expect(document.querySelector('[role="dialog"]')).toBeTruthy();
			expect(onOpenChange).not.toHaveBeenCalledWith(false, expect.anything());
			screen.unmount();
		});

		it('restores standalone trigger focus attrs by close reason and clears on blur', async () => {
			await render(PopoverContentStandaloneTest, { preventClose: false });
			const trigger = document.querySelector('button[type="button"]') as HTMLElement | null;
			expect(trigger).toBeTruthy();

			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const outside = document.createElement('button');
			document.body.appendChild(outside);
			try {
				await userEvent.keyboard('{Escape}');
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				await expect.poll(() => trigger?.getAttribute('data-focused')).toBe('true');
				await expect.poll(() => trigger?.getAttribute('data-focus-visible')).toBe('true');

				outside.focus();
				await expect.poll(() => trigger?.getAttribute('data-focused')).toBeNull();
				await expect.poll(() => trigger?.getAttribute('data-focus-visible')).toBeNull();
			} finally {
				outside.remove();
			}
		});

		it('never serializes false focus-state attributes', async () => {
			await render(PopoverContentStandaloneTest, { preventClose: false });
			expectNoFalseFocusAttributes();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();
			expectNoFalseFocusAttributes();

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
			expectNoFalseFocusAttributes();
		});

		it('keeps the popover mounted while exiting and unmounts after motion ends', async () => {
			const screen = await render(PopoverContentTest, { class: 'presence-animation' });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
			dialog.dispatchEvent(new AnimationEvent('animationend', { bubbles: true }));

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const exitingDialog = document.querySelector('[role="dialog"]') as HTMLElement;
			expect(exitingDialog.getAttribute('data-state')).toBe('closed');
			expect(exitingDialog.getAttribute('data-exiting')).toBe('true');
			// A modal popover gives the page back, and hides itself, after the first frame of the exit.
			await expect.poll(() => exitingDialog.getAttribute('aria-hidden')).toBe('true');

			exitingDialog.dispatchEvent(new TransitionEvent('transitionend', { bubbles: true }));
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		});

		it('moves focus back to the trigger before an internally closed popover becomes aria-hidden', async () => {
			const screen = await render(PopoverContentControlledCloseTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const applyButton = screen.getByRole('button', { name: 'Apply' });
			applyButton.element().focus();
			await expect.poll(() => document.activeElement).toBe(applyButton.element());

			await applyButton.click();

			const exitingDialog = document.querySelector('[role="dialog"]') as HTMLElement;
			await expect.poll(() => exitingDialog?.getAttribute('data-exiting')).toBe('true');
			await expect.poll(() => exitingDialog.getAttribute('aria-hidden')).toBe('true');
			expect(exitingDialog.contains(document.activeElement)).toBe(false);

			exitingDialog.dispatchEvent(new TransitionEvent('transitionend', { bubbles: true }));
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
		});
	});

	describe('Nested popovers', () => {
		async function openNestedPopovers(screen: Awaited<ReturnType<typeof render>>) {
			const outerTrigger = screen.getByRole('button', { name: 'Open Outer' });
			await outerTrigger.click();
			await expect.poll(() => document.querySelector('.outer-popover')).toBeTruthy();

			const innerTrigger = screen.getByRole('button', { name: 'Open Inner' });
			await innerTrigger.click();
			await expect.poll(() => document.querySelector('.inner-popover')).toBeTruthy();
		}

		it('outside click closes only the topmost popover', async () => {
			const screen = await render(PopoverContentNestedTest);
			const outside = document.createElement('button');
			document.body.appendChild(outside);

			try {
				await openNestedPopovers(screen);

				outside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));

				await expect.poll(() => document.querySelector('.inner-popover')).toBeNull();
				// The outer popover must stay open after the nested one is dismissed.
				await new Promise((r) => setTimeout(r, 100));
				expect(document.querySelector('.outer-popover')).toBeTruthy();

				outside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
				await expect.poll(() => document.querySelector('.outer-popover')).toBeNull();
			} finally {
				outside.remove();
			}
		});

		it('Escape closes only the topmost popover', async () => {
			const screen = await render(PopoverContentNestedTest);

			await openNestedPopovers(screen);

			await userEvent.keyboard('{Escape}');

			await expect.poll(() => document.querySelector('.inner-popover')).toBeNull();
			await new Promise((r) => setTimeout(r, 100));
			expect(document.querySelector('.outer-popover')).toBeTruthy();

			await userEvent.keyboard('{Escape}');
			await expect.poll(() => document.querySelector('.outer-popover')).toBeNull();
		});
	});

	describe('Modal vs Non-Modal', () => {
		it('has aria-modal="true" for modal popovers', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect
				.poll(() => document.querySelector('[role="dialog"]')?.getAttribute('aria-modal'))
				.toBe('true');
		});

		it('has aria-modal="false" for non-modal popovers', async () => {
			const screen = await render(PopoverContentTest, { nonModal: true });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect
				.poll(() => document.querySelector('[role="dialog"]')?.getAttribute('aria-modal'))
				.toBe('false');
		});
	});

	describe('Close on Blur', () => {
		it('shouldCloseOnBlur defaults to false for modal popovers', async () => {
			const screen = await render(PopoverContentTest, { nonModal: false });
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			// Tab to an element outside - should NOT close for modal
			await userEvent.keyboard('{Tab}');
			await new Promise((r) => setTimeout(r, 100));

			// Modal popover traps focus, so it should still be open
			const dialog = document.querySelector('[role="dialog"]');
			expect(dialog).toBeTruthy();
		});

		it('shouldCloseOnBlur defaults to true for non-modal popovers', async () => {
			// Create an external button to focus on
			const externalButton = document.createElement('button');
			externalButton.textContent = 'External Button';
			document.body.appendChild(externalButton);

			try {
				const screen = await render(PopoverContentTest, { nonModal: true });
				const trigger = screen.getByRole('button', { name: 'Open Popover' });

				await trigger.click();
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

				// Focus the external button to trigger blur
				externalButton.focus();

				// Non-modal with shouldCloseOnBlur should close
				await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
				// INVERTED (previously asserted focus returned to the trigger): a
				// 'focus-out' close must not yank focus back — the element the user
				// just focused keeps it (APG/React Aria/Radix behavior).
				await expect.poll(() => document.activeElement).toBe(externalButton);
			} finally {
				externalButton.remove();
			}
		});
	});

	describe('Positioning', () => {
		it('is positioned with fixed positioning', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
			const style = window.getComputedStyle(dialog);

			expect(style.position).toBe('fixed');
		});

		it('has z-index for stacking', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();
			await expect.poll(() => document.querySelector('[role="dialog"]')).toBeTruthy();

			const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
			const style = window.getComputedStyle(dialog);

			expect(parseInt(style.zIndex)).toBeGreaterThan(0);
		});
	});

	describe('CSS Custom Properties', () => {
		it('exposes --trigger-width matching the trigger width', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			// Get trigger width before clicking
			const triggerElement = trigger.element() as HTMLElement;
			const triggerWidth = triggerElement.offsetWidth;

			await trigger.click();

			// Wait for the popover to appear and CSS vars to be applied
			// Use approximate matching due to floating point precision
			await expect
				.poll(
					() => {
						const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
						if (!dialog) return false;
						const triggerWidthValue = dialog.style.getPropertyValue('--trigger-width');
						if (!triggerWidthValue) return false;
						const value = parseFloat(triggerWidthValue);
						return Math.abs(value - triggerWidth) < 1; // Within 1px tolerance
					},
					{ timeout: 2000 }
				)
				.toBe(true);
		});

		it('exposes --trigger-height matching the trigger height', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			const triggerElement = trigger.element() as HTMLElement;
			const triggerHeight = triggerElement.offsetHeight;

			await trigger.click();

			await expect
				.poll(
					() => {
						const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
						if (!dialog) return null;
						return dialog.style.getPropertyValue('--trigger-height');
					},
					{ timeout: 2000 }
				)
				.toBe(`${triggerHeight}px`);
		});

		it('exposes --available-width as a positive pixel value', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			await expect
				.poll(
					() => {
						const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
						if (!dialog) return null;
						const value = dialog.style.getPropertyValue('--available-width');
						return value && value.match(/^\d+(\.\d+)?px$/) && parseFloat(value) > 0;
					},
					{ timeout: 2000 }
				)
				.toBe(true);
		});

		it('exposes --available-height as a positive pixel value', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			await expect
				.poll(
					() => {
						const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
						if (!dialog) return null;
						const value = dialog.style.getPropertyValue('--available-height');
						return value && value.match(/^\d+(\.\d+)?px$/) && parseFloat(value) > 0;
					},
					{ timeout: 2000 }
				)
				.toBe(true);
		});

		it('applies max-height based on the available viewport space', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			await expect
				.poll(
					() => {
						const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
						if (!dialog) return null;

						const availableHeight = dialog.style.getPropertyValue('--available-height');
						return dialog.style.maxHeight && dialog.style.maxHeight === availableHeight
							? dialog.style.maxHeight
							: null;
					},
					{ timeout: 2000 }
				)
				.toMatch(/^\d+(\.\d+)?px$/);
		});

		it('exposes --transform-origin for animations', async () => {
			const screen = await render(PopoverContentTest);
			const trigger = screen.getByRole('button', { name: 'Open Popover' });

			await trigger.click();

			await expect
				.poll(
					() => {
						const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
						if (!dialog) return null;
						const value = dialog.style.getPropertyValue('--transform-origin');
						return (
							value &&
							value.match(/^(center|left|right|top|bottom)\s+(center|top|bottom|left|right)$/)
						);
					},
					{ timeout: 2000 }
				)
				.toBeTruthy();
		});
	});
});
