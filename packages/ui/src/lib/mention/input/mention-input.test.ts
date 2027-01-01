import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTest from '../root/mention-test.svelte';

function input() {
	return document.querySelector('input[data-mention-field]') as HTMLInputElement;
}

describe('Mention.Input', () => {
	it('makes a text input with the plain text of the value', async () => {
		await render(MentionTest, { field: 'input', defaultValue: 'Hi @[Ana Gómez](user:1)' });
		expect(input().type).toBe('text');
		expect(input().value).toBe('Hi @Ana Gómez');
		expect(input().getAttribute('autocomplete')).toBe('off');
	});

	it('takes the combobox role while the suggestions show', async () => {
		await render(MentionTest, { field: 'input', id: 'one' });
		await userEvent.click(input());
		await userEvent.keyboard('@b');
		await expect.poll(() => input().getAttribute('role')).toBe('combobox');
		expect(input().getAttribute('aria-expanded')).toBe('true');
		expect(input().hasAttribute('data-open')).toBe(true);
		expect(input().getAttribute('data-trigger')).toBe('@');
		await userEvent.keyboard('{Enter}');
		expect(input().value).toBe('@Bruno Díaz ');
		expect(input().getAttribute('role')).toBeNull();
	});

	it('writes the value with the markup to a hidden input', async () => {
		await render(MentionTest, { field: 'input', name: 'body' });
		await userEvent.click(input());
		await userEvent.keyboard('@c{Enter}');
		const hidden = document.querySelector('input[name="body"]') as HTMLInputElement;
		await expect.poll(() => hidden.value).toBe('@[Carla Ruiz](user:3) ');
	});

	it('reports the value and the ranges in onValueChange', async () => {
		const onValueChange = vi.fn();
		await render(MentionTest, { field: 'input', onValueChange });
		await userEvent.click(input());
		await userEvent.keyboard('@a{Enter}');
		expect(onValueChange).toHaveBeenLastCalledWith('@[Ana Gómez](user:1) ', {
			text: '@Ana Gómez ',
			ranges: [{ start: 0, end: 10, token: { trigger: '@', id: 'user:1', label: 'Ana Gómez' } }],
			segments: [{ trigger: '@', id: 'user:1', label: 'Ana Gómez' }, ' ']
		});
	});

	it('keeps the token text when the user types an undo', async () => {
		await render(MentionTest, { field: 'input' });
		await userEvent.click(input());
		await userEvent.keyboard('@a{Enter}');
		expect(input().value).toBe('@Ana Gómez ');
		// The insertion went through the native edit commands, thus undo takes it back.
		document.execCommand('undo');
		await expect.poll(() => input().value).toBe('@a');
	});
});
