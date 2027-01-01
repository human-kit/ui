import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import {
	expectFocusVisibleImpliesFocused,
	expectNoFalseFocusAttributes
} from '../test-utils/focus-contract.js';
import TextAreaTest from './textarea-test.svelte';

const originalScrollHeightDescriptor = Object.getOwnPropertyDescriptor(
	HTMLTextAreaElement.prototype,
	'scrollHeight'
);

function mockScrollHeight(getScrollHeight: () => number) {
	Object.defineProperty(HTMLTextAreaElement.prototype, 'scrollHeight', {
		configurable: true,
		get: getScrollHeight
	});
}

function restoreScrollHeight() {
	if (originalScrollHeightDescriptor) {
		Object.defineProperty(
			HTMLTextAreaElement.prototype,
			'scrollHeight',
			originalScrollHeightDescriptor
		);
		return;
	}

	delete (HTMLTextAreaElement.prototype as { scrollHeight?: number }).scrollHeight;
}

function mockTextAreaMeasurements() {
	const originalGetComputedStyle = window.getComputedStyle.bind(window);

	vi.spyOn(window, 'getComputedStyle').mockImplementation(
		(element: Element, pseudoElt?: string | null) => {
			if (!(element instanceof HTMLTextAreaElement)) {
				return originalGetComputedStyle(element, pseudoElt);
			}

			return {
				...originalGetComputedStyle(element, pseudoElt),
				boxSizing: 'border-box',
				borderTopWidth: '1px',
				borderBottomWidth: '1px',
				paddingTop: '4px',
				paddingBottom: '4px',
				lineHeight: '20px',
				fontSize: '16px'
			} as CSSStyleDeclaration;
		}
	);
}

afterEach(() => {
	vi.restoreAllMocks();
	restoreScrollHeight();
});

/** Not by role: Firefox and WebKit compute the name with the `getComputedStyle` that a test mocks. */
const getTextArea = () => document.querySelector('textarea')!;

describe('TextArea', () => {
	it('renders a native textarea', async () => {
		const screen = await render(TextAreaTest);
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		expect(textArea.element()?.tagName).toBe('TEXTAREA');
		expect(textArea.element()?.getAttribute('data-textarea-root')).toBe('true');
	});

	it('sets hovered state on mouse enter and clears it on leave', async () => {
		const screen = await render(TextAreaTest);
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		await userEvent.hover(textArea.element() as HTMLElement);
		expect(textArea.element()?.getAttribute('data-hovered')).toBe('true');

		await userEvent.unhover(textArea.element() as HTMLElement);
		expect(textArea.element()?.getAttribute('data-hovered')).toBeNull();
		expectNoFalseFocusAttributes(document);
	});

	it('sets focused and focus-visible on keyboard focus', async () => {
		const screen = await render(TextAreaTest);
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		// Firefox can lose a key while its window takes the focus, thus only one Tab, from a known place.
		const before = screen.getByRole('button', { name: 'Before' }).element() as HTMLElement;
		before.focus();
		await expect.poll(() => document.hasFocus() && document.activeElement).toBe(before);
		await userEvent.tab();

		await expect.poll(() => textArea.element()?.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => textArea.element()?.getAttribute('data-focus-visible')).toBe('true');
		expectFocusVisibleImpliesFocused(textArea.element() as HTMLTextAreaElement | null);
	});

	it('clears focus-visible on pointer click takeover while keeping focus', async () => {
		const screen = await render(TextAreaTest);
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		await userEvent.tab();
		await userEvent.tab();
		await expect.poll(() => textArea.element()?.getAttribute('data-focus-visible')).toBe('true');

		await textArea.click();

		expect(textArea.element()?.getAttribute('data-focused')).toBe('true');
		await expect.poll(() => textArea.element()?.getAttribute('data-focus-visible')).toBeNull();
		expectNoFalseFocusAttributes(document);
	});

	it('disables the native textarea when disabled is true', async () => {
		const screen = await render(TextAreaTest, { disabled: true });
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		expect(textArea.element()?.hasAttribute('disabled')).toBe(true);
		expect(textArea.element()?.getAttribute('data-disabled')).toBe('true');
	});

	it('supports read only textareas without losing focusability', async () => {
		const screen = await render(TextAreaTest, { readonly: true });
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		expect(textArea.element()?.hasAttribute('readonly')).toBe(true);
		expect(textArea.element()?.getAttribute('data-readonly')).toBe('true');

		await textArea.click();
		await userEvent.type(textArea.element() as HTMLTextAreaElement, 'abc');

		expect(textArea.element()).toHaveValue('');
		expect(document.activeElement).toBe(textArea.element());
	});

	it('focuses the textarea on mount when autofocus is set', async () => {
		const screen = await render(TextAreaTest, { autofocus: true });
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		// The textarea renders after a button, so this proves explicit focus rather than default order.
		await expect.poll(() => document.activeElement).toBe(textArea.element());
	});

	it('does not steal focus on mount when autofocus is unset', async () => {
		const screen = await render(TextAreaTest);
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		expect(document.activeElement).not.toBe(textArea.element());
	});

	it('maps invalid and required state to data and aria attributes', async () => {
		const screen = await render(TextAreaTest, { invalid: true, required: true });
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		expect(textArea.element()?.getAttribute('aria-invalid')).toBe('true');
		expect(textArea.element()?.getAttribute('data-invalid')).toBe('true');
		expect(textArea.element()?.hasAttribute('required')).toBe(true);
		expect(textArea.element()?.getAttribute('data-required')).toBe('true');
	});

	it('preserves external hover and focus handlers', async () => {
		let hoverEvents = 0;
		let focusEvents = 0;

		const screen = await render(TextAreaTest, {
			onMouseEnter: () => {
				hoverEvents += 1;
			},
			onFocus: () => {
				focusEvents += 1;
			}
		});
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		await textArea.click();
		await userEvent.hover(textArea.element() as HTMLElement);

		expect(focusEvents).toBe(1);
		expect(hoverEvents).toBe(1);
	});

	it('supports bind:value updates from user input', async () => {
		const screen = await render(TextAreaTest, { value: '' });
		const textArea = screen.getByRole('textbox', { name: 'Message' });

		await textArea.click();
		await userEvent.type(textArea.element() as HTMLTextAreaElement, 'bind me');

		await expect
			.poll(() => document.querySelector('[data-textarea-value]')?.textContent)
			.toBe('bind me');
	});

	it('does not control height when autoResize is false', async () => {
		mockTextAreaMeasurements();
		mockScrollHeight(() => 200);

		await render(TextAreaTest, { autoResize: false, value: 'Fixed height' });
		const textArea = getTextArea();

		expect(textArea.style.height).toBe('');
		expect(textArea.style.overflowY).toBe('');
	});

	it('auto-resizes when enabled', async () => {
		let scrollHeight = 28;
		mockTextAreaMeasurements();
		mockScrollHeight(() => scrollHeight);

		await render(TextAreaTest, { autoResize: true, minRows: 2, value: 'Short' });
		const textArea = getTextArea();

		await expect.poll(() => textArea.style.height).toBe('50px');
		expect(textArea.style.overflowY).toBe('hidden');

		scrollHeight = 88;
		await userEvent.type(textArea, ' and a longer message');

		await expect.poll(() => textArea.style.height).toBe('90px');
	});

	it('caps auto-resize height at maxRows and enables vertical overflow', async () => {
		mockTextAreaMeasurements();
		mockScrollHeight(() => 200);

		await render(TextAreaTest, {
			autoResize: true,
			minRows: 2,
			maxRows: 3,
			value: 'Long'
		});
		const textArea = getTextArea();

		await expect.poll(() => textArea.style.height).toBe('70px');
		expect(textArea.style.overflowY).toBe('auto');
	});

	it('grows and shrinks with the real size of the text', async () => {
		await render(TextAreaTest, { autoResize: true, value: 'One' });
		const textArea = getTextArea();
		await expect.poll(() => textArea.style.height).not.toBe('');
		const oneLine = textArea.clientHeight;

		await userEvent.fill(textArea, 'One\nTwo\nThree\nFour\nFive\nSix');
		await expect.poll(() => textArea.clientHeight).toBeGreaterThan(oneLine * 2);
		expect(textArea.scrollHeight).toBeLessThanOrEqual(textArea.clientHeight + 1);

		await userEvent.fill(textArea, 'One');
		await expect.poll(() => textArea.clientHeight).toBe(oneLine);
	});
});
