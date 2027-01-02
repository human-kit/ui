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

it('keeps the scroll position of the page while it measures a tall text', async () => {
	const lines = (count: number) => Array.from({ length: count }, (_, index) => index).join('\n');
	const props = { autoResize: true, spaceAbove: 1500, value: lines(120) };
	const screen = await render(TextAreaSizeTest, props);
	const textArea = getTextArea();
	await expect.poll(() => textArea.clientHeight).toBeGreaterThan(1500);
	window.scrollTo(0, document.documentElement.scrollHeight);
	const before = window.scrollY;
	expect(before).toBeGreaterThan(2000);

	await screen.rerender({ value: lines(121) });
	await expect.poll(() => textArea.value).toContain('120');
	expect(window.scrollY).toBeGreaterThanOrEqual(before);

	textArea.focus();
	textArea.setSelectionRange(textArea.value.length, textArea.value.length);
	await userEvent.keyboard('a');
	expect(window.scrollY).toBeGreaterThanOrEqual(before);
	expect(textArea.style.marginBottom).toBe('');
});
