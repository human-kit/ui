import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import SliderHydrationTest from './slider-hydration-test.svelte';

const FIXTURE = 'src/lib/slider/root/slider-hydration-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('Slider, hydrated', () => {
	it('keeps the server elements, and follows the keyboard', async () => {
		const props = { defaultValue: 30 };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const input = page.querySelector('[data-slider-input]') as HTMLInputElement;
		const thumbText = page.querySelector('[data-testid="thumb-text"]') as HTMLElement;
		expect(input.value).toBe('30');
		expect(thumbText.textContent).toBe('30');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(SliderHydrationTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-slider-input]')).toBe(input);
		expect(page.querySelector('[data-testid="thumb-text"]')).toBe(thumbText);
		expect(page.querySelector('[data-testid="output"]')?.textContent?.trim()).toBe('30');
		expect(page.querySelector('[data-testid="custom-output"]')?.textContent?.trim()).toBe('30 %');

		input.focus();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
		flushSync();
		expect(input.value).toBe('31');
		expect(input.getAttribute('aria-valuenow')).toBe('31');
		expect(thumbText.textContent).toBe('31');
		expect(page.querySelector('[data-testid="output"]')?.textContent?.trim()).toBe('31');
		expect(page.querySelector('[data-testid="custom-output"]')?.textContent?.trim()).toBe('31 %');
	});
});
