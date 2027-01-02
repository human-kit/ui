import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { renderTagsInput } from '../../test-utils/tags-input.js';

describe('TagsInput.Label', () => {
	it('names the text field, and a click on it goes there', async () => {
		const { container, field, getByRole } = await renderTagsInput();
		await expect.element(getByRole('textbox', { name: 'Labels' })).toBeInTheDocument();
		await userEvent.click(container.querySelector('[data-tags-input-label]')!);
		expect(document.activeElement).toBe(field);
	});
});
