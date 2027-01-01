import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import {
	expectFocusVisibleImpliesFocused,
	expectNoFalseFocusAttributes
} from '../test-utils/focus-contract.js';
import Input from './index.js';
import InputTest from './input-test.svelte';

describe('Input', () => {
	it('renders a native text input', async () => {
		const screen = await render(InputTest);
		const input = screen.getByRole('textbox', { name: 'Email' });

		expect(input.element()?.tagName).toBe('INPUT');
		expect(input.element()?.getAttribute('type')).toBe('text');
		expect(input.element()?.getAttribute('data-input-root')).toBe('true');
	});

	it('sets hovered state on mouse enter and clears it on leave', async () => {
		const screen = await render(InputTest);
		const input = screen.getByRole('textbox', { name: 'Email' });

		await userEvent.hover(input.element() as HTMLElement);
		expect(input.element()?.getAttribute('data-hovered')).toBe('true');

		await userEvent.unhover(input.element() as HTMLElement);
		expect(input.element()?.getAttribute('data-hovered')).toBeNull();
		expectNoFalseFocusAttributes(document);
	});

	it('sets focused and focus-visible on keyboard focus', async () => {
		const screen = await render(InputTest);
		const input = screen.getByRole('textbox', { name: 'Email' });

		// Firefox can lose a key while its window takes the focus, thus only one Tab, from a known place.
		const before = screen.getByRole('button', { name: 'Before' }).element() as HTMLElement;
		before.focus();
		await expect.poll(() => document.hasFocus() && document.activeElement).toBe(before);
		await userEvent.tab();

		await expect.poll(() => input.element()?.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => input.element()?.getAttribute('data-focus-visible')).toBe('true');
		expectFocusVisibleImpliesFocused(input.element() as HTMLInputElement | null);
	});

	it('clears focus-visible on pointer click takeover while keeping focus', async () => {
		const screen = await render(InputTest);
		const input = screen.getByRole('textbox', { name: 'Email' });

		await userEvent.tab();
		await userEvent.tab();
		await expect.poll(() => input.element()?.getAttribute('data-focus-visible')).toBe('true');

		await input.click();

		expect(input.element()?.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => input.element()?.getAttribute('data-focus-visible')).toBeNull();
		expectNoFalseFocusAttributes(document);
	});

	it('starts with `defaultValue`, and `value` wins over it', async () => {
		const screen = await render(Input, { defaultValue: 'first', 'aria-label': 'Name' });
		const input = screen.getByRole('textbox').element() as HTMLInputElement;
		expect(input.value).toBe('first');
		expect(input.hasAttribute('defaultvalue')).toBe(false);
		screen.unmount();

		const both = await render(Input, {
			value: 'mine',
			defaultValue: 'first',
			'aria-label': 'Name'
		});
		expect((both.getByRole('textbox').element() as HTMLInputElement).value).toBe('mine');
	});

	it('disables the native input when disabled is true', async () => {
		const screen = await render(InputTest, { disabled: true });
		const input = screen.getByRole('textbox', { name: 'Email' });

		expect(input.element()?.hasAttribute('disabled')).toBe(true);
		expect(input.element()?.getAttribute('data-disabled')).toBe('true');
	});

	it('supports read only inputs without losing focusability', async () => {
		const screen = await render(InputTest, { readonly: true });
		const input = screen.getByRole('textbox', { name: 'Email' });

		expect(input.element()?.hasAttribute('readonly')).toBe(true);
		expect(input.element()?.getAttribute('data-readonly')).toBe('true');

		await input.click();
		await userEvent.type(input.element() as HTMLInputElement, 'abc');

		expect(input.element()).toHaveValue('');
		expect(document.activeElement).toBe(input.element());
	});

	it('focuses the input on mount when autofocus is set', async () => {
		const screen = await render(InputTest, { autofocus: true });
		const input = screen.getByRole('textbox', { name: 'Email' });

		// The input renders after a button, so this proves explicit focus rather than default order.
		await expect.poll(() => document.activeElement).toBe(input.element());
	});

	it('does not steal focus on mount when autofocus is unset', async () => {
		const screen = await render(InputTest);
		const input = screen.getByRole('textbox', { name: 'Email' });

		expect(document.activeElement).not.toBe(input.element());
	});

	it('maps invalid and required state to data and aria attributes', async () => {
		const screen = await render(InputTest, { invalid: true, required: true });
		const input = screen.getByRole('textbox', { name: 'Email' });

		expect(input.element()?.getAttribute('aria-invalid')).toBe('true');
		expect(input.element()?.getAttribute('data-invalid')).toBe('true');
		expect(input.element()?.hasAttribute('required')).toBe(true);
		expect(input.element()?.getAttribute('data-required')).toBe('true');
	});

	it('preserves external hover and focus handlers', async () => {
		let hoverEvents = 0;
		let focusEvents = 0;

		const screen = await render(InputTest, {
			onMouseEnter: () => {
				hoverEvents += 1;
			},
			onFocus: () => {
				focusEvents += 1;
			}
		});
		const input = screen.getByRole('textbox', { name: 'Email' });

		await input.click();
		await userEvent.hover(input.element() as HTMLElement);

		expect(focusEvents).toBe(1);
		expect(hoverEvents).toBe(1);
	});

	it('supports bind:value updates from user input', async () => {
		const screen = await render(InputTest, { value: '' });
		const input = screen.getByRole('textbox', { name: 'Email' });

		await input.click();
		await userEvent.type(input.element() as HTMLInputElement, 'bind me');

		await expect
			.poll(() => document.querySelector('[data-input-value]')?.textContent)
			.toBe('bind me');
	});
});
