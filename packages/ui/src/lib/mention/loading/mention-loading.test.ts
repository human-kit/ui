import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';
import MentionLoadingTest from './mention-loading-test.svelte';

function field() {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

describe('Mention.Loading', () => {
	it('shows while the source has not answered, and goes away after', async () => {
		let resolve: (items: object[]) => void = () => {};
		await render(MentionTest, {
			triggers: [
				{ char: '@', debounce: 0, items: () => new Promise<object[]>((done) => (resolve = done)) }
			]
		});
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect
			.poll(() => document.querySelector('[data-mention-loading]')?.textContent?.trim())
			.toBe('Loading people');
		resolve([{ id: '1', label: 'Ana' }]);
		await expect.poll(() => document.querySelector('[data-mention-loading]')).toBeNull();
	});

	it('shows the error snippet when the source failed', async () => {
		await render(MentionLoadingTest);
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect
			.poll(() => document.querySelector('[data-mention-loading][data-error]')?.textContent?.trim())
			.toBe('Could not load');
	});
});
