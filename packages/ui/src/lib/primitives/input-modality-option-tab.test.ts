import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { server, userEvent } from 'vitest/browser';
import { Button } from '../button/index.js';
import {
	getInteractionModality,
	initInputModality,
	trackInteractionModality
} from './input-modality.js';

// The library reads the platform when it loads, thus this comes before the imports.
vi.hoisted(() => {
	Object.defineProperty(navigator, 'userAgentData', { value: undefined });
	Object.defineProperty(navigator, 'platform', { value: 'MacIntel' });
});

const press = (key: string, modifiers: KeyboardEventInit) =>
	window.dispatchEvent(new KeyboardEvent('keydown', { key, ...modifiers }));

describe('Option+Tab on an Apple platform, after a pointer press', () => {
	beforeEach(() => {
		initInputModality();
		window.dispatchEvent(new PointerEvent('pointerdown'));
		expect(getInteractionModality()).toBe('pointer');
	});

	it.each([
		['Option+Tab', { altKey: true }],
		['Option+Shift+Tab', { altKey: true, shiftKey: true }]
	])('%s moves the focus as the keyboard does', (_, modifiers) => {
		const button = document.body.appendChild(document.createElement('button'));
		press('Alt', { altKey: true });
		expect(getInteractionModality()).toBe('pointer');
		press('Tab', modifiers);
		button.focus();
		expect(getInteractionModality()).toBe('keyboard');
		button.remove();
	});

	it('counts for an event that a component gives', () => {
		trackInteractionModality(new KeyboardEvent('keydown', { key: 'Tab', altKey: true }));
		expect(getInteractionModality()).toBe('keyboard');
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
		expect(getInteractionModality()).toBe('pointer');
	});

	// The other engines do not move the focus with these keys on the systems that run the tests.
	it.runIf(server.browser === 'webkit')('shows the focus ring of a button', async () => {
		const field = document.body.appendChild(document.createElement('input'));
		const { container } = await render(Button.Root);
		const button = container.querySelector('button')!;
		await userEvent.click(field);
		await userEvent.keyboard('{Alt>}{Tab}{/Alt}');
		expect(document.activeElement).toBe(button);
		expect(button.matches(':focus-visible')).toBe(true);
		expect(button.getAttribute('data-focus-visible')).toBe('true');
		field.remove();
	});
});
