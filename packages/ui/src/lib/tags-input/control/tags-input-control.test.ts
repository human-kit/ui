import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderTagsInput } from '../../test-utils/tags-input.js';

describe('TagsInput.Control', () => {
	it('focuses the text field with a press on its empty space', async () => {
		const { field, getByTestId } = await renderTagsInput();
		const control = getByTestId('control');
		await userEvent.click(control, { position: { x: 3, y: 3 } });
		expect(document.activeElement).toBe(field);
		await expect.poll(() => (control.element() as HTMLElement).dataset.focusWithin).toBe('true');

		// A second press does not take the focus away from the text field.
		await userEvent.click(control, { position: { x: 3, y: 3 } });
		expect(document.activeElement).toBe(field);
	});

	it('does nothing while the field is disabled', async () => {
		const { field, getByTestId } = await renderTagsInput({ root: { disabled: true } });
		await userEvent.click(getByTestId('control'), { position: { x: 3, y: 3 } });
		expect(document.activeElement).not.toBe(field);
	});
});
