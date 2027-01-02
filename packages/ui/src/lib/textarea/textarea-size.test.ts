import { expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import TextAreaSizeTest from './textarea-size-test.svelte';

const getTextArea = () => document.querySelector('textarea')!;

it('keeps the height of the consumer, and the one that the user gave with a drag', async () => {
	const screen = await render(TextAreaSizeTest, { style: 'height: 200px' });
	const textArea = getTextArea();
	expect(textArea.style.height).toBe('200px');

	// The browser writes the size of a drag in the style of the element.
	textArea.style.height = '260px';
	await userEvent.type(textArea, 'Hello');
	expect(textArea.style.height).toBe('260px');

	await screen.rerender({ autoResize: true });
	await expect.poll(() => textArea.style.height).not.toBe('260px');
	await screen.rerender({ autoResize: false });
	expect(textArea.style.height).toBe('260px');
	expect(textArea.style.overflowY).toBe('');
});
