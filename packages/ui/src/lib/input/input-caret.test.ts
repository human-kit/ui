import { expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import InputCaretTest from './input-caret-test.svelte';

it.each([false, true])(
	'keeps the caret when the owner changes the text, multiline: %s',
	async (multiline) => {
		const texts: string[] = [];
		await render(InputCaretTest, { multiline, onCode: (text) => texts.push(text) });
		const field = page.getByRole('textbox', { name: 'Code' }).element() as HTMLInputElement;
		field.focus();
		field.setSelectionRange(2, 2);
		await userEvent.keyboard('xyz');
		expect(field.value).toBe('ABXYZCD');
		expect(field.selectionStart).toBe(5);
		// The owner gets each key one time.
		expect(texts).toEqual(['abxcd', 'ABXyCD', 'ABXYzCD']);
		await userEvent.keyboard('{Backspace}');
		expect(field.value).toBe('ABXYCD');
		expect(field.selectionStart).toBe(4);
	}
);

it('keeps the caret at the end when the owner makes the text longer', async () => {
	await render(InputCaretTest);
	const field = page.getByRole('textbox', { name: 'Card' }).element() as HTMLInputElement;
	field.focus();
	field.setSelectionRange(3, 3);
	await userEvent.keyboard('45678');
	expect(field.value).toBe('1234 5678');
	expect(field.selectionStart).toBe(9);
});
