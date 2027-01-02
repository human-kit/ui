import { describe, it, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import MentionTextareaTest from './mention-textarea-test.svelte';
import { LINE_END } from '../../test-utils/keys.js';

function textarea() {
	return document.querySelector('textarea[data-mention-field]') as HTMLTextAreaElement;
}

function valueText() {
	return document.querySelector('[data-testid="value"]')?.textContent ?? '';
}

describe('Mention.Textarea', () => {
	it('makes a textarea with the plain text of the value', async () => {
		await render(MentionTextareaTest, { initial: 'Hi @[Ana](u1)\nbye' });
		expect(textarea().value).toBe('Hi @Ana\nbye');
		expect(textarea().getAttribute('aria-label')).toBe('Note');
		expect(textarea().getAttribute('rows')).toBe('4');
	});

	it('finds a trigger at the start of a new line', async () => {
		await render(MentionTextareaTest);
		await userEvent.click(textarea());
		await userEvent.keyboard('first line{Enter}@b{Enter}');
		expect(textarea().value).toBe('first line\n@Bruno ');
		await expect.poll(valueText).toBe('first line\n@[Bruno](u2) ');
	});

	it('puts the space before a line break, and keeps the caret on the line of the token', async () => {
		await render(MentionTextareaTest, { initial: '\nnext' });
		await userEvent.click(textarea());
		textarea().setSelectionRange(0, 0);
		await userEvent.keyboard('@br{Enter}');
		expect(textarea().value).toBe('@Bruno \nnext');
		expect(textarea().selectionStart).toBe(7);
	});

	it('takes a new value from outside and keeps the caret at the end of the edit', async () => {
		const screen = await render(MentionTextareaTest, { initial: '@[Ana](u1)' });
		await screen.getByRole('button', { name: 'Set value' }).click();
		await expect.poll(() => textarea().value).toBe('#reset @Bruno');
		// The new token is a token: an edit right after it keeps it.
		await userEvent.click(textarea());
		textarea().setSelectionRange(13, 13);
		await userEvent.keyboard('!');
		await expect.poll(valueText).toBe('#reset @[Bruno](u2)!');
	});

	it('closes the suggestions when a value from outside takes the mention away', async () => {
		const screen = await render(MentionTextareaTest, { next: '' });
		await userEvent.click(textarea());
		await userEvent.keyboard('hi @');
		await expect.poll(() => textarea().hasAttribute('data-open')).toBe(true);
		// As a shortcut of the app that sends the text: the focus stays in the field.
		(screen.getByRole('button', { name: 'Set value' }).element() as HTMLButtonElement).click();
		await expect.poll(() => textarea().value).toBe('');
		await expect.poll(() => textarea().hasAttribute('data-open')).toBe(false);
		await userEvent.keyboard('{Enter}');
		expect(textarea().value).toBe('\n');
	});

	it('uses a custom serialize and parse pair, and a custom token text', async () => {
		const serialize = (segments: unknown[]) =>
			segments
				.map((segment) =>
					typeof segment === 'string' ? segment : `<${(segment as { id: string }).id}>`
				)
				.join('');
		const parse = (value: string) =>
			value
				.split(/(<[^>]+>)/)
				.filter(Boolean)
				.map((part) =>
					part.startsWith('<')
						? { trigger: '@', id: part.slice(1, -1), label: part.slice(1, -1).toUpperCase() }
						: part
				);
		await render(MentionTextareaTest, {
			initial: 'to <u1>',
			serialize,
			parse,
			getTokenText: (token: { label: string }) => `[${token.label}]`
		});
		expect(textarea().value).toBe('to [U1]');
		await userEvent.click(textarea());
		await userEvent.keyboard(`${LINE_END} @br{Enter}`);
		await expect.poll(valueText).toBe('to <u1> <u2> ');
	});

	it('calls the oninput handler of the consumer', async () => {
		const oninput = vi.fn();
		await render(MentionTextareaTest, { oninput });
		await userEvent.click(textarea());
		await userEvent.keyboard('a');
		expect(oninput).toHaveBeenCalledTimes(1);
	});
});
