import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import { Button } from '../button/index.js';
import { getInteractionModality } from './input-modality.js';

// The library reads the platform when it loads, thus this comes before the imports.
vi.hoisted(() => {
	Object.defineProperty(navigator, 'userAgentData', { value: undefined });
	Object.defineProperty(navigator, 'platform', { value: 'Win32' });
});

it('does not show a focus ring when Alt+Tab changes the window, or when the user comes back', async () => {
	const { container } = render(Button.Root);
	const button = container.querySelector('button')!;
	button.style.cssText = 'width: 80px; height: 30px';
	await userEvent.click(button);
	button.focus();
	for (const shiftKey of [false, true]) {
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }));
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', altKey: true, shiftKey }));
		expect(getInteractionModality()).toBe('pointer');
		expect(button.hasAttribute('data-focus-visible')).toBe(false);
		// The window loses the focus and gets it again, with the same active element.
		for (const type of ['blur', 'focusout', 'focus', 'focusin'])
			button.dispatchEvent(new FocusEvent(type, { bubbles: type.length > 5 }));
		expect(button.hasAttribute('data-focus-visible')).toBe(false);
	}
	expect(document.activeElement).toBe(button);
});
