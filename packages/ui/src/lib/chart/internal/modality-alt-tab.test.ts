import { tick } from 'svelte';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AxisTest from '../axis/axis-test.svelte';
import { isFocusVisible } from './modality.js';

// The library reads the platform when it loads, thus this comes before the imports.
vi.hoisted(() => {
	Object.defineProperty(navigator, 'userAgentData', { value: undefined });
	Object.defineProperty(navigator, 'platform', { value: 'Win32' });
});

// The browser says yes for this element: the answer is then the modality alone.
const focused = { matches: () => true } as unknown as Element;

it('does not show the focus ring of a point when Alt+Tab changes the window', async () => {
	await render(AxisTest);
	const point = document.querySelector<SVGElement>('[data-point]')!;
	point.focus();
	expect(document.activeElement).toBe(point);
	await tick();
	// The attribute is there before the press, thus the checks below can fail.
	expect(point.hasAttribute('data-focus-visible')).toBe(true);
	window.dispatchEvent(new PointerEvent('pointerdown'));
	await tick();
	expect(point.hasAttribute('data-focus-visible')).toBe(false);
	for (const shiftKey of [false, true]) {
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Alt', altKey: true }));
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', altKey: true, shiftKey }));
		expect(isFocusVisible(focused)).toBe(false);
		await tick();
		expect(point.hasAttribute('data-focus-visible')).toBe(false);
		// The window loses the focus and gets it again, with the same active element.
		for (const type of ['blur', 'focusout', 'focus', 'focusin'])
			point.dispatchEvent(new FocusEvent(type, { bubbles: type.length > 5 }));
		await tick();
		expect(point.hasAttribute('data-focus-visible')).toBe(false);
	}
	expect(document.activeElement).toBe(point);
});
