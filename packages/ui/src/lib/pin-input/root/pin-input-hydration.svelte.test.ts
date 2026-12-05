import { flushSync, hydrate, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { commands } from 'vitest/browser';

import PinInputFormTest from './pin-input-form-test.svelte';

const FIXTURE = 'src/lib/pin-input/root/pin-input-form-test.svelte';

let target: HTMLElement | null = null;
let app: ReturnType<typeof hydrate> | null = null;

afterEach(() => {
	if (app) unmount(app);
	target?.remove();
	app = null;
	target = null;
});

async function hydrated(props: Record<string, unknown>) {
	target = document.createElement('div');
	target.innerHTML = await commands.renderOnServer(FIXTURE, props);
	document.body.append(target);
	const page = target;
	const before = page.querySelector('[data-pin-input-value]');
	const warn = vi.spyOn(console, 'warn');
	try {
		app = hydrate(PinInputFormTest, { target: page, props });
		flushSync();
		expect(warn).not.toHaveBeenCalled();
	} finally {
		warn.mockRestore();
	}
	return { page, before };
}

describe('PinInput, hydrated', () => {
	it('keeps the hidden input of the server after the cells, and follows the value', async () => {
		const { page, before } = await hydrated({ defaultValue: '12' });
		const root = page.querySelector('[data-testid="root"]') as HTMLElement;
		const hidden = page.querySelector('[data-pin-input-value]') as HTMLInputElement;

		expect(hidden).toBe(before);
		expect(root.lastElementChild).toBe(hidden);
		expect(hidden.name).toBe('code');
		expect(hidden.value).toBe('12');

		const cell = page.querySelector('[data-testid="cell-2"]') as HTMLInputElement;
		cell.value = '3';
		cell.dispatchEvent(new Event('input', { bubbles: true }));
		flushSync();

		expect(hidden.value).toBe('123');
	});

	it('drops the hidden input without a name', async () => {
		const { page } = await hydrated({ defaultValue: '12', name: '' });

		expect(page.querySelector('[data-pin-input-value]')).toBeNull();
	});
});
