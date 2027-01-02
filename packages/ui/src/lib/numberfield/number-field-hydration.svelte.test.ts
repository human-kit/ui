import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import FieldControlsTest from '../field/root/field-controls-test.svelte';
import NumberFieldTest from './number-field-test.svelte';

const FIXTURE = 'src/lib/numberfield/number-field-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

describe('NumberField, hydrated', () => {
	it('keeps the server elements, and steps the value', async () => {
		const props = { defaultValue: 4, name: 'amount', min: 0, max: 10 };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		const input = page.querySelector('[data-number-field-input]') as HTMLInputElement;
		const hidden = page.querySelector('[data-number-field-hidden-input]') as HTMLInputElement;
		const increment = page.querySelector('[data-number-field-increment]') as HTMLButtonElement;
		expect(input.value).toBe('4');
		expect(input.getAttribute('aria-valuenow')).toBe('4');
		expect(hidden.value).toBe('4');
		expect(increment.getAttribute('aria-label')).toBe('Increment');

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(NumberFieldTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-number-field-input]')).toBe(input);
		expect(page.querySelector('[data-number-field-hidden-input]')).toBe(hidden);
		expect(page.querySelector('[data-number-field-increment]')).toBe(increment);
		expect(increment.textContent?.trim()).toBe('Increase');

		increment.click();
		flushSync();
		expect(input.value).toBe('5');
		expect(input.getAttribute('aria-valuenow')).toBe('5');
		expect(hidden.value).toBe('5');
	});

	it('submits with the name of the field around it before hydration', async () => {
		const props = { control: 'NumberField', name: 'amount' } as const;
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(
			'src/lib/field/root/field-controls-test.svelte',
			props
		);
		document.body.append(target);
		const page = target;
		const hidden = page.querySelector<HTMLInputElement>('[data-number-field-hidden-input]');
		expect(hidden?.name).toBe('amount');

		app = hydrate(FieldControlsTest, { target: page, props });
		flushSync();
		expect(page.querySelectorAll('[data-number-field-hidden-input]')).toHaveLength(1);
		expect(page.querySelector('[data-number-field-hidden-input]')).toBe(hidden);
	});

	it('has no hidden input without a name, on the server and after hydration', async () => {
		const props = { defaultValue: 4 };
		target = document.createElement('div');
		target.innerHTML = await commands.renderOnServer(FIXTURE, props);
		document.body.append(target);
		const page = target;
		expect(page.querySelector('[data-number-field-hidden-input]')).toBeNull();

		const warn = vi.spyOn(console, 'warn');
		try {
			app = hydrate(NumberFieldTest, { target: page, props });
			flushSync();
			expect(warn).not.toHaveBeenCalled();
		} finally {
			warn.mockRestore();
		}

		expect(page.querySelector('[data-number-field-hidden-input]')).toBeNull();
	});
});
