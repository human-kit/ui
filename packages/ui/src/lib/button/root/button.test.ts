import { describe, expect, it } from 'vitest';

import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	expectFocusVisibleImpliesFocused,
	expectNoFalseFocusAttributes
} from '../../test-utils/focus-contract.js';
import { pressFocusesButtons } from '../../test-utils/press-focus.js';
import ButtonRoot from './button-root.svelte';
import ButtonTest from './button-test.svelte';
import ButtonExpandedTest from './button-expanded-test.svelte';
import ButtonCopiesTest from './button-copies-test.svelte';
import ButtonRestTest from './button-rest-test.svelte';
import ButtonBindTest from './button-bind-test.svelte';

describe('Button.Root', () => {
	it('renders a native button with default type button', async () => {
		const screen = await render(ButtonTest);
		const button = screen.getByRole('button', { name: 'Save' });

		expect(button.element()?.tagName).toBe('BUTTON');
		expect(button.element()?.getAttribute('type')).toBe('button');
		expect(button.element()?.getAttribute('data-button-root')).toBe('true');
		expect(button.element()?.getAttribute('data-disabled')).toBeNull();
		expect(button.element()?.getAttribute('data-pending')).toBeNull();
	});

	it('sets hovered state on mouse enter and clears it on leave', async () => {
		const screen = await render(ButtonTest);
		const button = screen.getByRole('button', { name: 'Save' });

		await userEvent.hover(button.element() as HTMLElement);
		expect(button.element()?.getAttribute('data-hovered')).toBe('true');
		expect(document.querySelector('[data-render-state]')?.getAttribute('data-render-hovered')).toBe(
			'true'
		);

		await userEvent.unhover(button.element() as HTMLElement);
		expect(button.element()?.getAttribute('data-hovered')).toBeNull();
		expectNoFalseFocusAttributes(document);
	});

	it('sets data-pressed while the pointer is held', async () => {
		const screen = await render(ButtonTest);
		const button = screen.getByRole('button', { name: 'Save' });

		button
			.element()
			?.dispatchEvent(
				new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })
			);
		await expect.poll(() => button.element()?.getAttribute('data-pressed')).toBe('true');
		expect(document.querySelector('[data-render-state]')?.textContent).toBe('pressed');

		button
			.element()
			?.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
		await expect.poll(() => button.element()?.getAttribute('data-pressed')).toBeNull();
	});

	it('sets data-pressed and focus-visible while Space is held', async () => {
		const screen = await render(ButtonTest);
		const button = screen.getByRole('button', { name: 'Save' });
		const buttonElement = button.element() as HTMLButtonElement | null;

		buttonElement?.focus();
		await userEvent.keyboard('{Space>}');

		expect(buttonElement?.getAttribute('data-pressed')).toBe('true');
		await expect.poll(() => buttonElement?.getAttribute('data-focus-visible')).toBe('true');
		expectFocusVisibleImpliesFocused(buttonElement);

		await userEvent.keyboard('{/Space}');
		expect(buttonElement?.getAttribute('data-pressed')).toBeNull();
		expect(document.querySelector('[data-click-count]')?.textContent).toBe('1');
	});

	it('clears focus-visible on pointer takeover while keeping data-focused', async () => {
		const focusesButtons = await pressFocusesButtons();
		const screen = await render(ButtonTest);
		const button = screen.getByRole('button', { name: 'Save' });

		button.element()?.focus();
		await userEvent.keyboard('{Enter>}');
		await expect.poll(() => button.element()?.getAttribute('data-focus-visible')).toBe('true');
		await userEvent.keyboard('{/Enter}');

		await userEvent.click(button);

		// Safari takes the focus away from a button at its press.
		expect(button.element()?.getAttribute('data-focused')).toBe(focusesButtons ? 'true' : null);
		expect(document.activeElement === button.element()).toBe(focusesButtons);
		expect(button.element()?.getAttribute('data-focus-visible')).toBeNull();
		expectNoFalseFocusAttributes(document);
	});

	it('treats the pressed prop as an override: pressed={false} suppresses data-pressed while the pointer is held', async () => {
		const screen = await render(ButtonTest, { pressed: false });
		const button = screen.getByRole('button', { name: 'Save' });
		const buttonElement = button.element() as HTMLButtonElement;

		buttonElement.dispatchEvent(
			new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 })
		);

		// Let any (incorrect) state update settle before asserting.
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(buttonElement.getAttribute('data-pressed')).toBeNull();
		expect(
			document.querySelector('[data-render-state]')?.getAttribute('data-render-pressed')
		).toBeNull();

		buttonElement.dispatchEvent(
			new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 })
		);
	});

	it('forces data-pressed when the pressed prop is true without interaction', async () => {
		const screen = await render(ButtonTest, { pressed: true });
		const button = screen.getByRole('button', { name: 'Save' });

		await expect.poll(() => button.element()?.getAttribute('data-pressed')).toBe('true');
	});

	it('disables the native button when disabled is true', async () => {
		const screen = await render(ButtonTest, { disabled: true });
		const button = screen.getByRole('button', { name: 'Save' });
		const buttonElement = button.element() as HTMLButtonElement | null;

		expect(buttonElement?.hasAttribute('disabled')).toBe(true);
		expect(buttonElement?.getAttribute('data-disabled')).toBe('true');

		buttonElement?.click();
		expect(document.querySelector('[data-click-count]')?.textContent).toBe('0');
	});

	it('keeps the button focusable but blocks press, hover, and submit while pending', async () => {
		await render(ButtonTest, { pending: true, type: 'submit' });
		const button = document.querySelector<HTMLButtonElement>('[data-button-root="true"]');

		expect(button?.hasAttribute('disabled')).toBe(false);
		expect(button?.getAttribute('aria-disabled')).toBe('true');
		expect(button?.getAttribute('aria-busy')).toBe('true');
		expect(button?.getAttribute('data-pending')).toBe('true');
		expect(button?.getAttribute('type')).toBe('button');

		button?.focus();
		expect(document.activeElement).toBe(button);

		await userEvent.hover(button as HTMLElement);
		expect(button?.getAttribute('data-hovered')).toBeNull();

		button?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		expect(document.querySelector('[data-click-count]')?.textContent).toBe('0');
		expect(document.querySelector('[data-submit-count]')?.textContent).toBe('0');
	});

	it('renders no live region of its own, so a button is valid inside a tablist or a menu', async () => {
		// A `role="status"` next to every button broke the required children of composite roles
		// (axe `aria-required-children` on a tablist) and cost an element per button.
		await render(ButtonTest, { pending: true });
		expect(document.querySelector('[data-button-live-region]')).toBeNull();
		const form = document.querySelector('form') as HTMLFormElement;
		expect(form.querySelector('[role="status"]')).toBeNull();
	});

	it('announces the change to pending through the shared live region, out of the name', async () => {
		// ariaLabel: '' removes aria-label so the accessible name comes from the contents.
		const screen = await render(ButtonTest, { ariaLabel: '' });
		const button = screen.getByRole('button', { name: 'Save idle', exact: true });
		await expect.element(button).toBeInTheDocument();
		// The locator queries by name again on each call; keep the element itself.
		const buttonElement = button.element() as HTMLElement;

		(document.querySelector('[data-set-pending]') as HTMLButtonElement).click();

		await expect
			.poll(() => document.querySelector('[data-live-announcer]')?.textContent)
			.toBe('Saving pending, pending');
		const region = document.querySelector<HTMLElement>('[data-live-announcer]') as HTMLElement;
		expect(region.getAttribute('role')).toBe('status');
		expect(region.getAttribute('aria-live')).toBe('polite');
		// Fixed, so that it never escapes a scroll container (an absolute one made Chrome promote
		// the sticky content around it to its own layer, which blurred its text).
		expect(getComputedStyle(region).position).toBe('fixed');
		expect(buttonElement.contains(region)).toBe(false);
		await expect
			.element(screen.getByRole('button', { name: 'Saving pending', exact: true }))
			.toBeInTheDocument();

		// The status goes away with the pending state.
		(document.querySelector('[data-clear-pending]') as HTMLButtonElement).click();
		await expect.poll(() => document.querySelector('[data-live-announcer]')?.textContent).toBe('');
	});

	it('updates to pending dynamically and suppresses later activation', async () => {
		await render(ButtonTest, { type: 'submit' });
		const button = document.querySelector<HTMLButtonElement>('[data-button-root="true"]');
		const setPendingButton = document.querySelector<HTMLButtonElement>('[data-set-pending]');

		await userEvent.click(button as HTMLButtonElement);
		expect(document.querySelector('[data-click-count]')?.textContent).toBe('1');
		expect(document.querySelector('[data-submit-count]')?.textContent).toBe('1');

		await userEvent.click(setPendingButton as HTMLButtonElement);
		expect(document.querySelector('[data-pending-state]')?.textContent).toBe('true');
		expect(button?.getAttribute('type')).toBe('button');

		button?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
		expect(document.querySelector('[data-click-count]')?.textContent).toBe('1');
		expect(document.querySelector('[data-submit-count]')?.textContent).toBe('1');
	});

	it('preserves external hover and focus handlers while pending without setting internal hover state', async () => {
		let hoverEvents = 0;
		let focusEvents = 0;

		await render(ButtonTest, {
			pending: true,
			onMouseEnter: () => {
				hoverEvents += 1;
			},
			onFocus: () => {
				focusEvents += 1;
			}
		});

		const button = document.querySelector<HTMLButtonElement>('[data-button-root="true"]');

		button?.focus();
		expect(focusEvents).toBe(1);

		await userEvent.hover(button as HTMLElement);

		expect(hoverEvents).toBe(1);
		expect(button?.getAttribute('data-hovered')).toBeNull();
		expect(button?.getAttribute('data-focused')).toBe('true');
	});
	// The modality can change while the element already holds focus, and no focus event fires
	// there. React Aria and Base UI both bring the ring back on that key press.
	it('shows the focus ring when a key press follows a pointer press', async () => {
		const screen = await render(ButtonTest);
		const element = screen.getByRole('button', { name: 'Save' }).element() as HTMLElement;
		element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		element.focus();
		await expect.poll(() => element.getAttribute('data-focused')).toBe('true');
		expect(element.hasAttribute('data-focus-visible')).toBe(false);
		await userEvent.keyboard('a');
		await expect.poll(() => element.getAttribute('data-focus-visible')).toBe('true');
	});

	it.each([true, false])(
		'keeps the focus ring when it becomes disabled only if it keeps the focus: %s',
		async (focusableWhenDisabled) => {
			const props = { 'aria-label': 'Next', focusableWhenDisabled };
			const screen = await render(ButtonRoot, props);
			const element = screen.getByRole('button').element() as HTMLElement;
			await userEvent.tab();
			await expect.poll(() => element.getAttribute('data-focus-visible')).toBe('true');
			await screen.rerender({ ...props, disabled: true });
			expect(element.hasAttribute('data-focus-visible')).toBe(focusableWhenDisabled);
		}
	);

	it('shows the focus ring when Tab reaches a disabled button that is focusable', async () => {
		const screen = await render(ButtonRoot, {
			'aria-label': 'Next',
			disabled: true,
			focusableWhenDisabled: true
		});
		const element = screen.getByRole('button').element();
		await userEvent.tab();
		expect(document.activeElement).toBe(element);
		await expect.poll(() => element.getAttribute('data-focus-visible')).toBe('true');
	});

	describe('the copies of the button', () => {
		it('renders the same attributes of its own, and works, without attributes to spread', async () => {
			const screen = await render(ButtonCopiesTest);
			const plain = screen.getByRole('button', { name: 'Plain' });
			const trigger = screen.getByRole('button', { name: 'Trigger' }).element();
			const spread = screen.getByRole('button', { name: 'Spread' }).element();

			for (const button of [plain.element(), trigger, spread]) {
				expect(button.getAttribute('type')).toBe('button');
				expect(button.getAttribute('data-button-root')).toBe('true');
				expect(button.id).not.toBe('');
			}

			await userEvent.hover(plain.element());
			expect(plain.element().getAttribute('data-hovered')).toBe('true');
			await plain.click();
			await expect
				.poll(() => document.querySelector('[data-testid="clicks"]')?.textContent)
				.toBe('1');
		});

		it('renders a trigger attribute that had no value at first, once it has one', async () => {
			const screen = await render(ButtonCopiesTest);
			const locator = screen.getByRole('button', { name: 'Trigger' });
			const button = locator.element();

			expect(button.hasAttribute('aria-expanded')).toBe(false);
			expect(button.hasAttribute('aria-controls')).toBe(false);
			expect(button.hasAttribute('data-state')).toBe(false);

			await locator.click();
			await expect.poll(() => button.getAttribute('aria-expanded')).toBe('true');
			expect(button.getAttribute('aria-controls')).toBe('panel');
			expect(button.getAttribute('data-state')).toBe('open');

			await locator.click();
			await expect.poll(() => button.hasAttribute('aria-expanded')).toBe(false);
			expect(button.hasAttribute('data-state')).toBe(false);
		});

		it('spreads an attribute that it does not name, and follows its value', async () => {
			const screen = await render(ButtonCopiesTest);
			const spread = screen.getByRole('button', { name: 'Spread' }).element();

			expect(spread.hasAttribute('title')).toBe(false);
			await screen.getByRole('button', { name: 'Trigger' }).click();
			await expect.poll(() => spread.getAttribute('title')).toBe('Close');
		});
	});

	describe('the props that it passes on to the element', () => {
		it('adds and removes handlers, properties and attachments that a parent spread changes', async () => {
			const screen = await render(ButtonRestTest);
			const locator = screen.getByRole('button', { name: 'Rest' });
			const button = locator.element() as HTMLButtonElement;
			const log = () => document.querySelector('[data-testid="log"]')?.textContent;

			expect(button.hasAttribute('tabindex')).toBe(false);
			expect(button.hasAttribute('data-attached')).toBe(false);

			await screen.rerender({ on: true });
			await expect.poll(() => button.getAttribute('data-attached')).toBe('true');
			expect(button.tabIndex).toBe(3);
			expect(button.hidden).toBe(false);
			await locator.click();
			await expect.poll(log).toBe('attach,capture,click on');

			await screen.rerender({ on: false });
			await expect.poll(() => button.hasAttribute('data-attached')).toBe(false);
			expect(button.hasAttribute('tabindex')).toBe(false);
			await locator.click();
			await expect.poll(log).toBe('attach,capture,click on,detach,click off');
		});
	});

	describe('data-pressed-when-expanded', () => {
		it('shows the pressed state while aria-expanded is true', async () => {
			const screen = await render(ButtonExpandedTest);
			const locator = screen.getByRole('button', { name: 'Toggle' });
			const button = locator.element();

			expect(button.getAttribute('data-pressed')).toBeNull();
			await locator.click();
			await expect.poll(() => button.getAttribute('data-pressed')).toBe('true');
			await locator.click();
			await expect.poll(() => button.getAttribute('data-pressed')).toBeNull();
		});

		it('does not show the pressed state for a button that did not opt in', async () => {
			const screen = await render(ButtonExpandedTest, { opt: false });
			const locator = screen.getByRole('button', { name: 'Toggle' });
			const button = locator.element();

			await locator.click();
			await expect.poll(() => button.getAttribute('aria-expanded')).toBe('true');
			expect(button.getAttribute('data-pressed')).toBeNull();
		});

		it('makes no MutationObserver for a button that did not opt in', async () => {
			const Original = window.MutationObserver;
			let made = 0;
			window.MutationObserver = class extends Original {
				constructor(callback: MutationCallback) {
					super(callback);
					made++;
				}
			};

			try {
				await render(ButtonExpandedTest, { opt: false });
				await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
			} finally {
				window.MutationObserver = Original;
			}

			expect(made).toBe(0);
		});
	});

	it('binds its element, and unbinds it when it goes away', async () => {
		await render(ButtonBindTest);
		const bound = () => document.querySelector('[data-testid="bound"]')?.textContent;
		expect(bound()).toBe('Bound');

		await userEvent.click(document.querySelector<HTMLButtonElement>('[data-hide]')!);
		expect(bound()).toBe('null');
	});
});
