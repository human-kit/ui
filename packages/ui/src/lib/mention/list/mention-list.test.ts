import { describe, it, expect } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';

function field() {
	return document.querySelector('[data-mention-field]') as HTMLTextAreaElement;
}

describe('Mention.List', () => {
	it('makes a named listbox with one option for each item', async () => {
		await render(MentionTest, { id: 'list' });
		await userEvent.click(field());
		await userEvent.keyboard('@');
		const listbox = () => document.getElementById('mention-listbox-list');
		await expect.poll(listbox).not.toBeNull();
		expect(listbox()!.getAttribute('role')).toBe('listbox');
		expect(listbox()!.getAttribute('aria-label')).toBe('People');
		expect(listbox()!.hasAttribute('data-mention-list')).toBe(true);
		const ids = Array.from(listbox()!.querySelectorAll('[role="option"]')).map(
			(option) => option.id
		);
		expect(ids).toEqual([
			'mention-option-list-0',
			'mention-option-list-1',
			'mention-option-list-2'
		]);
		// No option is selected: a pick inserts a token, it does not select a row.
		expect(listbox()!.querySelector('[aria-selected="true"]')).toBeNull();
	});

	it('is busy while a source has not answered', async () => {
		await render(MentionTest, {
			triggers: [{ char: '@', debounce: 0, items: () => new Promise(() => {}) }]
		});
		await userEvent.click(field());
		await userEvent.keyboard('@');
		await expect
			.poll(() => document.querySelector('[data-mention-list]')?.getAttribute('aria-busy'))
			.toBe('true');
	});
});
