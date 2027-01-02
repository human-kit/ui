import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderTagsInput } from '../../test-utils/tags-input.js';

describe('TagsInput.Input', () => {
	it('gives the other keys and the text to the handlers of the consumer', async () => {
		const onkeydown = vi.fn();
		const oninput = vi.fn((event: Event) => (event.target as HTMLInputElement).value);
		const { field } = await renderTagsInput({ onkeydown, oninput });
		await userEvent.click(field);
		await userEvent.keyboard('a{Enter}');
		expect(onkeydown.mock.calls.map(([event]) => event.key)).toEqual(['a']);
		// The field also tells that it is empty after the tag.
		expect(oninput.mock.results.map((result) => result.value)).toEqual(['a', '']);
	});

	it('shows the focus of the keyboard, and not the one of a press', async () => {
		const { field, root } = await renderTagsInput();
		await userEvent.click(field);
		expect(field.dataset.focused).toBe('true');
		await userEvent.keyboard('a');
		await expect.poll(() => field.dataset.focusVisible).toBe('true');
		expect(root.dataset.focusVisible).toBe('true');
		(document.activeElement as HTMLElement).blur();
		await expect.poll(() => field.dataset.focused).toBeUndefined();
	});
});
