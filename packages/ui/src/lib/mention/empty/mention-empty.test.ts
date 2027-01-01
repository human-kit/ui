import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';

function field() {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

function empty() {
	return document.querySelector('[data-mention-empty]');
}

describe('Mention.Empty', () => {
	it('shows only when the source gave no item, with the reason', async () => {
		await render(MentionTest, {
			triggers: [
				{ char: '@', items: [] },
				{ char: '#', items: [{ id: 'a', label: 'alpha' }] }
			]
		});
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect.poll(empty).not.toBeNull();
		expect(empty()!.getAttribute('data-reason')).toBe('empty');
		expect(empty()!.textContent?.trim()).toBe('Nothing to show');

		await userEvent.keyboard(' #zz');
		await expect.poll(() => empty()?.getAttribute('data-reason')).toBe('no-results');
		expect(empty()!.textContent?.trim()).toBe('No match for zz');

		await userEvent.keyboard('{Backspace}{Backspace}');
		await expect.poll(empty).toBeNull();
	});
});
