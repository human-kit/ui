import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import AxisTest from '../axis/axis-test.svelte';
import { isFocusVisible } from './modality.js';

// The library reads the platform when it loads, thus this comes before the imports.
vi.hoisted(() => {
	Object.defineProperty(navigator, 'userAgentData', { value: undefined });
	Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
});

// The browser says yes for this element: the answer is then the modality alone.
const focused = { matches: () => true } as unknown as Element;
const press = (key: string, modifiers: KeyboardEventInit) =>
	window.dispatchEvent(new KeyboardEvent('keydown', { key, ...modifiers }));

describe('Chart: Option+Tab on an Apple platform, after a pointer press', () => {
	beforeEach(() => {
		isFocusVisible(focused);
		window.dispatchEvent(new PointerEvent('pointerdown'));
		expect(isFocusVisible(focused)).toBe(false);
	});

	it.each([
		['Option+Tab', { altKey: true }],
		['Option+Shift+Tab', { altKey: true, shiftKey: true }]
	])('%s moves the focus as the keyboard does', (_, modifiers) => {
		press('Alt', { altKey: true });
		expect(isFocusVisible(focused)).toBe(false);
		press('Tab', modifiers);
		expect(isFocusVisible(focused)).toBe(true);
	});

	it.each([
		['a', { altKey: true }],
		['ArrowDown', { altKey: true }],
		['Enter', { altKey: true }],
		['Tab', { metaKey: true }],
		['Tab', { ctrlKey: true }],
		['Tab', { altKey: true, ctrlKey: true }],
		['Tab', { altKey: true, metaKey: true }]
	])('%s with %o stays a shortcut', (key, modifiers) => {
		press(key, modifiers);
		expect(isFocusVisible(focused)).toBe(false);
	});

	// The other engines do not move the focus with these keys on the systems that run the tests.
	it.runIf(server.browser === 'webkit')('shows the focus ring of a point', async () => {
		const field = document.createElement('input');
		document.body.prepend(field);
		await render(AxisTest);
		await userEvent.click(field);
		await userEvent.keyboard('{Alt>}{Tab}{/Alt}');
		const point = document.querySelector('[data-point]')!;
		expect(document.activeElement).toBe(point);
		expect(point.getAttribute('data-focus-visible')).toBe('true');
		field.remove();
	});
});
