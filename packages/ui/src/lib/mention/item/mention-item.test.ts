import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';

function field() {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

function option(label: string) {
	return Array.from(document.querySelectorAll('[role="option"]')).find(
		(element) => element.textContent?.trim() === label
	) as HTMLElement;
}

describe('Mention.Item', () => {
	it('shows the active option with data-focused, and the pointer moves it', async () => {
		await render(MentionTest);
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect.poll(() => option('Ana Gómez')?.getAttribute('data-focused')).toBe('true');
		await userEvent.hover(option('Carla Ruiz'));
		await expect.poll(() => option('Carla Ruiz').getAttribute('data-focused')).toBe('true');
		expect(option('Ana Gómez').hasAttribute('data-focused')).toBe(false);
		expect(field().getAttribute('aria-activedescendant')).toBe(option('Carla Ruiz').id);
	});

	it('marks a disabled option, and a press on it inserts nothing', async () => {
		await render(MentionTest, { disabledId: 'user:2' });
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect.poll(() => option('Bruno Díaz')?.getAttribute('aria-disabled')).toBe('true');
		await userEvent.click(option('Bruno Díaz'), { force: true });
		expect(field().value).toBe('@');
	});
});
