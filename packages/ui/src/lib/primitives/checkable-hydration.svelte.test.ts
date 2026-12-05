import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import Controls from './checkable-hydration-test.svelte';

const FIXTURE = 'src/lib/primitives/checkable-hydration-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('checkbox and radio parts, hydrated', () => {
	it('keep the server elements, and follow the state', async () => {
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE);
		document.body.append(target);
		const page = target;
		const all = () => [...page.querySelectorAll('[role], input, [data-checkbox-indicator]')];
		const servers = all();
		const checkbox = page.querySelector('#checkbox [role="checkbox"]') as HTMLElement;
		expect(checkbox.getAttribute('data-extra')).toBe('yes');
		expect(checkbox.getAttribute('aria-checked')).toBe('true');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(Controls, { target: page });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}
		expect(all()).toEqual(servers);

		checkbox.click();
		flushSync();
		expect(checkbox.getAttribute('aria-checked')).toBe('false');
		expect(page.querySelector('#checkbox [data-checkbox-indicator]')).toBeNull();

		const blue = page.querySelector('#group [aria-label="Blue"]') as HTMLElement;
		blue.click();
		flushSync();
		expect(blue.getAttribute('aria-checked')).toBe('true');
		expect(page.querySelector('[data-testid="colors"]')?.textContent).toBe('red,blue');

		const radiogroup = page.querySelector('[role="radiogroup"]') as HTMLElement;
		const label = page.querySelector('[data-radio-group-label]') as HTMLElement;
		expect(radiogroup.getAttribute('aria-labelledby')).toBe(label.id);
		const [small, medium] = [...page.querySelectorAll<HTMLElement>('[role="radio"]')];
		expect(medium.getAttribute('aria-checked')).toBe('true');
		expect(medium.tabIndex).toBe(0);
		expect(small.tabIndex).toBe(-1);
		small.click();
		flushSync();
		expect(small.getAttribute('aria-checked')).toBe('true');
		expect(medium.getAttribute('aria-checked')).toBe('false');
		expect(small.tabIndex).toBe(0);
		expect(page.querySelector('[data-testid="size"]')?.textContent).toBe('small');
	});
});
