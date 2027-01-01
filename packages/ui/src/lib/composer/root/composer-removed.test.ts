import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import ComposerRemovedTest from './composer-removed-test.svelte';

const editor = () => document.querySelector<HTMLElement>('[contenteditable="true"]');
const options = () => document.querySelectorAll('[role="option"]').length;

describe('Composer that leaves the page with the focus', () => {
	const errors: string[] = [];
	const onError = (event: ErrorEvent) => {
		errors.push(event.message);
		event.preventDefault();
	};

	beforeEach(() => {
		errors.length = 0;
		window.addEventListener('error', onError);
		// Svelte warns, and does not throw, for a read of what is gone.
		vi.spyOn(console, 'warn').mockImplementation((...args) => {
			if (String(args[0]).includes('derived_inert')) errors.push('derived_inert');
		});
	});
	afterEach(() => {
		window.removeEventListener('error', onError);
		vi.restoreAllMocks();
	});

	it('throws nothing', async () => {
		const screen = await render(ComposerRemovedTest);
		await expect.poll(editor).not.toBeNull();
		await userEvent.click(editor()!);
		expect(document.activeElement).toBe(editor());

		await screen.rerender({ gone: true });

		expect(editor()).toBeNull();
		expect(errors).toEqual([]);
	});

	it('throws nothing while the mention list is open', async () => {
		const screen = await render(ComposerRemovedTest, { props: { mention: true } });
		await expect.poll(editor).not.toBeNull();
		await userEvent.click(editor()!);
		await userEvent.keyboard('@');
		await expect.poll(options).toBeGreaterThan(0);

		await screen.rerender({ gone: true });

		await expect.poll(options).toBe(0);
		expect(errors).toEqual([]);
	});
});
